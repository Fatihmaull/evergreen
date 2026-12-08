import { describe, expect, test } from 'vitest';
import { sessionProbe, watchlistAllowed, type SessionSnapshot } from '../src/lib/session-probe';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('session probe', () => {
  test('a 401 UNAUTHENTICATED answer is signed out, and the watchlist must not be read', async () => {
    const urls: string[] = [];
    const session = await sessionProbe(async (input) => {
      urls.push(input);
      return json(401, { error: { code: 'UNAUTHENTICATED' } });
    });
    expect(session).toEqual({ state: 'out', status: 401 });
    expect(watchlistAllowed(session)).toBe(false);
    expect(urls).toEqual(['/api/v1/me']);
  });

  test('a session with a csrf token is signed in', async () => {
    const session = await sessionProbe(async () =>
      json(200, { csrfToken: 'tok', user: {}, wallets: [] }),
    );
    expect(session.state).toBe('in');
    expect(watchlistAllowed(session)).toBe(true);
  });

  test('a network failure is not treated as signed out', async () => {
    const session = await sessionProbe(async () => {
      throw new Error('offline');
    });
    expect(session).toEqual({ state: 'other', status: 0 } satisfies SessionSnapshot);
    expect(watchlistAllowed(session)).toBe(true);
  });

  test('two callers with the default fetch share one request', async () => {
    const previous = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return json(401, { error: { code: 'UNAUTHENTICATED' } });
    }) as typeof fetch;
    try {
      const [a, b] = await Promise.all([sessionProbe(), sessionProbe()]);
      expect(a.state).toBe('out');
      expect(b.state).toBe('out');
      expect(calls).toBe(1);
    } finally {
      globalThis.fetch = previous;
      // The shared promise stays on globalThis. A later test that calls the
      // default fetch would see this answer, so drop it.
      delete (globalThis as { __evergreenSessionProbe?: unknown }).__evergreenSessionProbe;
    }
  });
});
