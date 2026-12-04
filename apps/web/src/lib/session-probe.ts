/**
 * One `GET /api/v1/me` for the whole page.
 *
 * `chrome.js` starts it, and the page script awaits the same promise. A
 * watchlist read is skipped when that answer is `UNAUTHENTICATED`, instead of
 * firing after the 401. A custom `fetchImpl` does not join the shared promise,
 * so a test stays isolated.
 */

export type SessionSnapshot =
  | { readonly state: 'in'; readonly status: number; readonly csrfToken: string }
  | { readonly state: 'out'; readonly status: number }
  | { readonly state: 'other'; readonly status: number };

type ProbeFetch = (input: string, init?: RequestInit) => Promise<Response>;

const KEY = '__evergreenSessionProbe';

interface ProbeGlobal {
  readonly [KEY]?: Promise<SessionSnapshot>;
}

export function sessionProbe(fetchImpl?: ProbeFetch): Promise<SessionSnapshot> {
  if (fetchImpl !== undefined) return readProbe(fetchImpl);
  const g = globalThis as typeof globalThis & ProbeGlobal;
  const existing = g[KEY];
  if (existing !== undefined) return existing;
  const started = readProbe((input, init) => fetch(input, init));
  (g as ProbeGlobal & { [KEY]?: Promise<SessionSnapshot> })[KEY] = started;
  return started;
}

/** Dependent reads (the watchlist) wait, and do not run once the session is refused. */
export function watchlistAllowed(session: SessionSnapshot): boolean {
  return session.state !== 'out';
}

async function readProbe(fetchImpl: ProbeFetch): Promise<SessionSnapshot> {
  let res: Response;
  try {
    res = await fetchImpl('/api/v1/me', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    });
  } catch {
    return { state: 'other', status: 0 };
  }

  const type = res.headers.get('content-type') ?? '';
  let body: unknown;
  if (type.includes('application/json')) {
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
  }

  const code =
    typeof body === 'object' && body !== null && 'error' in body
      ? (body as { error?: { code?: unknown } }).error?.code
      : undefined;
  if (code === 'UNAUTHENTICATED') return { state: 'out', status: res.status };

  if (res.status === 200 && typeof body === 'object' && body !== null) {
    const csrf = (body as { csrfToken?: unknown }).csrfToken;
    if (typeof csrf === 'string' && csrf !== '') {
      return { state: 'in', status: 200, csrfToken: csrf };
    }
  }
  return { state: 'other', status: res.status };
}
