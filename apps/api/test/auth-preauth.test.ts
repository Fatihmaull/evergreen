/**
 * Pre-auth CSRF and per-client limits (QA F-01..F-04).
 *
 * The CLI and the MCP server do not call these routes: the CLI talks to
 * Soroban RPC, and the MCP server's tools are scan and cost. The dashboard
 * sends `Content-Type: application/json` (`apps/web/src/lib/login.ts`); the
 * browser adds `Origin`. Wallet challenge and link stay behind a session, so
 * they are not on this path.
 */
import { Keypair } from '@stellar/stellar-sdk';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  AUTH_DEFAULTS,
  handleAuth,
  loadAuthConfig,
  MemoryAuthStore,
  type AuthDeps,
  type Mailer,
} from '../src/index.js';

const ORIGIN = 'https://dashboard.example.test';
const EXTRA = 'https://preview.example.test';
const PEPPER = 'test-pepper-not-a-secret';
const START = 1_800_000_000;
const VICTIM_IP = '203.0.113.10';
const ATTACKER_IP = '203.0.113.66';

class RecordingMailer implements Mailer {
  readonly sent: { email: string; code: string }[] = [];
  sendSigninCode(email: string, code: string): Promise<void> {
    this.sent.push({ email, code });
    return Promise.resolve();
  }
}

let store: MemoryAuthStore;
let mailer: RecordingMailer;
let deps: AuthDeps;
let clock = START;

beforeEach(() => {
  clock = START;
  store = new MemoryAuthStore(() => clock);
  mailer = new RecordingMailer();
  deps = {
    store,
    mailer,
    config: loadAuthConfig({}),
    pepper: PEPPER,
    challengeKeypair: Keypair.random(),
    domains: { homeDomain: 'dashboard.example.test', webAuthDomain: 'dashboard.example.test' },
    challengeTimeoutSeconds: 300,
    allowedOrigin: ORIGIN,
    extraOrigins: [EXTRA],
    now: () => clock,
  };
});

function post(path: string, body: string, headers: Record<string, string>): Promise<Response> {
  return handleAuth(
    new Request(`${ORIGIN}/api/v1${path}`, { method: 'POST', headers, body }),
    path,
    deps,
  ).then((res) => {
    if (res === undefined) throw new Error(`no route POST ${path}`);
    return res;
  });
}

const json = (path: string, value: unknown, ip: string, origin = ORIGIN) =>
  post(path, JSON.stringify(value), {
    'content-type': 'application/json',
    origin,
    'cf-connecting-ip': ip,
  });

describe('pre-auth origin and content type', () => {
  it('refuses a cross-site text/plain login and does not set a session', async () => {
    const started = await json('/auth/email/start', { email: 'attacker@x.test' }, ATTACKER_IP);
    expect(started.status).toBe(202);
    const code = mailer.sent[0]!.code;
    const form = `{"email":"attacker@x.test","code":"${code}","ignore":"="}`;
    const res = await post('/auth/email/verify', form, {
      'content-type': 'text/plain',
      origin: 'https://evil.test',
      'cf-connecting-ip': VICTIM_IP,
    });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('CSRF_FAILED');
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(store.sessions.size).toBe(0);
  });

  it('refuses a missing Origin and a foreign Origin before any mail is sent', async () => {
    const missing = await post('/auth/email/start', JSON.stringify({ email: 'a@x.test' }), {
      'content-type': 'application/json',
      'cf-connecting-ip': ATTACKER_IP,
    });
    const foreign = await json(
      '/auth/email/start',
      { email: 'a@x.test' },
      ATTACKER_IP,
      'https://evil.test',
    );
    const plain = await post('/auth/email/start', JSON.stringify({ email: 'a@x.test' }), {
      'content-type': 'text/plain',
      origin: ORIGIN,
      'cf-connecting-ip': ATTACKER_IP,
    });
    expect(missing.status).toBe(403);
    expect(foreign.status).toBe(403);
    expect(plain.status).toBe(403);
    expect(mailer.sent).toHaveLength(0);
  });

  it('accepts the dashboard origin and an allowlisted extra origin, including a json charset', async () => {
    expect((await json('/auth/email/start', { email: 'a@x.test' }, VICTIM_IP)).status).toBe(202);
    const extra = await post('/auth/email/start', JSON.stringify({ email: 'b@x.test' }), {
      'content-type': 'application/json; charset=utf-8',
      origin: EXTRA,
      'cf-connecting-ip': VICTIM_IP,
    });
    expect(extra.status).toBe(202);
    expect(mailer.sent).toHaveLength(2);
  });

  it('wallet challenge without a session is 401, not an open SEP-10 route', async () => {
    const res = await json('/wallets/challenge', { account: 'G' + 'A'.repeat(55) }, VICTIM_IP);
    expect(res.status).toBe(401);
  });
});

describe('per-client limits', () => {
  it('three starts from one IP do not lock the address for another IP', async () => {
    for (let i = 0; i < AUTH_DEFAULTS.EMAIL_SENDS_PER_ADDRESS; i++) {
      expect(
        (await json('/auth/email/start', { email: 'victim@x.test' }, ATTACKER_IP)).status,
      ).toBe(202);
    }
    expect((await json('/auth/email/start', { email: 'victim@x.test' }, ATTACKER_IP)).status).toBe(
      429,
    );
    expect((await json('/auth/email/start', { email: 'victim@x.test' }, VICTIM_IP)).status).toBe(
      202,
    );
  });

  it('five wrong guesses from one IP do not burn the code for another IP', async () => {
    expect((await json('/auth/email/start', { email: 'victim@x.test' }, VICTIM_IP)).status).toBe(
      202,
    );
    const code = mailer.sent.at(-1)!.code;
    const wrongCode = code === '00000000' ? '00000001' : '00000000';
    for (let i = 0; i < AUTH_DEFAULTS.SIGNIN_CODE_MAX_FAILURES; i++) {
      const wrong = await json(
        '/auth/email/verify',
        { email: 'victim@x.test', code: wrongCode },
        ATTACKER_IP,
      );
      expect(wrong.status).toBe(401);
    }
    const again = await json(
      '/auth/email/verify',
      { email: 'victim@x.test', code: wrongCode },
      ATTACKER_IP,
    );
    expect(again.status).toBe(401);
    const victim = await json('/auth/email/verify', { email: 'victim@x.test', code }, VICTIM_IP);
    expect(victim.status).toBe(200);
    expect(victim.headers.get('set-cookie')).toContain('__Host-evergreen_session=');
  });

  it('the same IP cannot keep guessing after the cap, until a new code', async () => {
    expect((await json('/auth/email/start', { email: 'a@x.test' }, VICTIM_IP)).status).toBe(202);
    const code = mailer.sent[0]!.code;
    const wrongCode = code === '00000000' ? '00000001' : '00000000';
    for (let i = 0; i < AUTH_DEFAULTS.SIGNIN_CODE_MAX_FAILURES; i++) {
      expect(
        (await json('/auth/email/verify', { email: 'a@x.test', code: wrongCode }, VICTIM_IP))
          .status,
      ).toBe(401);
    }
    expect((await json('/auth/email/verify', { email: 'a@x.test', code }, VICTIM_IP)).status).toBe(
      401,
    );
    expect((await json('/auth/email/start', { email: 'a@x.test' }, VICTIM_IP)).status).toBe(202);
    expect(mailer.sent).toHaveLength(1);
    clock += AUTH_DEFAULTS.SIGNIN_CODE_TTL;
    expect((await json('/auth/email/start', { email: 'a@x.test' }, VICTIM_IP)).status).toBe(202);
    expect(
      (
        await json(
          '/auth/email/verify',
          { email: 'a@x.test', code: mailer.sent.at(-1)!.code },
          VICTIM_IP,
        )
      ).status,
    ).toBe(200);
  });

  it('a start from another IP does not replace a live code', async () => {
    expect((await json('/auth/email/start', { email: 'victim@x.test' }, VICTIM_IP)).status).toBe(
      202,
    );
    const code = mailer.sent[0]!.code;
    expect((await json('/auth/email/start', { email: 'victim@x.test' }, ATTACKER_IP)).status).toBe(
      202,
    );
    expect(mailer.sent).toHaveLength(1);
    const victim = await json('/auth/email/verify', { email: 'victim@x.test', code }, VICTIM_IP);
    expect(victim.status).toBe(200);
  });
});

describe('missing client address', () => {
  it('limits by address, logs the route, and does not share a bucket', async () => {
    const logs: Record<string, unknown>[] = [];
    deps = {
      ...deps,
      config: loadAuthConfig({ EMAIL_SENDS_PER_ADDRESS: '1' }),
      log: (entry) => logs.push(entry),
    };
    const bare = await post('/auth/email/start', JSON.stringify({ email: 'a@x.test' }), {
      'content-type': 'application/json',
      origin: ORIGIN,
    });
    expect(bare.status).toBe(202);
    expect(logs).toEqual([{ event: 'auth.client_ip_missing', route: 'email-start' }]);
    expect(JSON.stringify(logs)).not.toContain('a@x.test');
    const again = await post('/auth/email/start', JSON.stringify({ email: 'a@x.test' }), {
      'content-type': 'application/json',
      origin: ORIGIN,
    });
    expect(again.status).toBe(429);
    const other = await post('/auth/email/start', JSON.stringify({ email: 'b@x.test' }), {
      'content-type': 'application/json',
      origin: ORIGIN,
      'cf-connecting-ip': 'unknown',
    });
    expect(other.status).toBe(202);
    expect((await json('/auth/email/start', { email: 'c@x.test' }, VICTIM_IP)).status).toBe(202);
    expect(mailer.sent.map((sent) => sent.email)).toEqual(['a@x.test', 'b@x.test', 'c@x.test']);
  });

  it('wrong guesses with no address do not use up a client that has one', async () => {
    deps = { ...deps, log: () => undefined };
    expect((await json('/auth/email/start', { email: 'victim@x.test' }, VICTIM_IP)).status).toBe(
      202,
    );
    const code = mailer.sent[0]!.code;
    const wrongCode = code === '00000000' ? '00000001' : '00000000';
    for (let i = 0; i < AUTH_DEFAULTS.SIGNIN_CODE_MAX_FAILURES; i++) {
      const res = await post(
        '/auth/email/verify',
        JSON.stringify({ email: 'victim@x.test', code: wrongCode }),
        { 'content-type': 'application/json', origin: ORIGIN },
      );
      expect(res.status).toBe(401);
    }
    const victim = await json('/auth/email/verify', { email: 'victim@x.test', code }, VICTIM_IP);
    expect(victim.status).toBe(200);
  });
});

describe('total caps across clients (QA Q-01)', () => {
  const ip = (n: number) => `198.51.100.${n}`;

  it('rotating IPs cannot keep guessing one code: it is void after the total', async () => {
    expect((await json('/auth/email/start', { email: 'v@x.test' }, VICTIM_IP)).status).toBe(202);
    const code = mailer.sent.at(-1)!.code;
    const wrongCode = code === '00000000' ? '00000001' : '00000000';
    for (let i = 0; i < AUTH_DEFAULTS.SIGNIN_CODE_MAX_FAILURES_TOTAL; i++) {
      const r = await json('/auth/email/verify', { email: 'v@x.test', code: wrongCode }, ip(i));
      expect(r.status).toBe(401);
    }
    // The right code from a fresh IP no longer works: the code is void.
    const late = await json('/auth/email/verify', { email: 'v@x.test', code }, ip(200));
    expect(late.status).toBe(401);
    // The owner can ask for a new one at once, and it works.
    expect((await json('/auth/email/start', { email: 'v@x.test' }, VICTIM_IP)).status).toBe(202);
    expect(mailer.sent).toHaveLength(2);
    const fresh = mailer.sent.at(-1)!.code;
    expect(
      (await json('/auth/email/verify', { email: 'v@x.test', code: fresh }, VICTIM_IP)).status,
    ).toBe(200);
  });

  it('fewer wrong guesses than the total still leave the code usable', async () => {
    expect((await json('/auth/email/start', { email: 'w@x.test' }, VICTIM_IP)).status).toBe(202);
    const code = mailer.sent.at(-1)!.code;
    const wrongCode = code === '00000000' ? '00000001' : '00000000';
    for (let i = 0; i < AUTH_DEFAULTS.SIGNIN_CODE_MAX_FAILURES_TOTAL - 1; i++) {
      await json('/auth/email/verify', { email: 'w@x.test', code: wrongCode }, ip(i));
    }
    expect((await json('/auth/email/verify', { email: 'w@x.test', code }, VICTIM_IP)).status).toBe(
      200,
    );
  });

  it('rotating IPs cannot buy more than the total starts per address per window', async () => {
    let accepted = 0;
    for (let i = 0; i < 30; i++) {
      const r = await json('/auth/email/start', { email: 'x@x.test' }, ip(i));
      if (r.status === 202) accepted++;
      else expect(r.status).toBe(429);
    }
    expect(accepted).toBe(AUTH_DEFAULTS.EMAIL_SENDS_PER_ADDRESS_TOTAL);
  });
});
