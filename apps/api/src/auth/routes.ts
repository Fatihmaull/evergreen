/**
 * The auth routes of docs/API.md §4, over `AuthStore`. Every state-changing
 * route needs a valid session and passes CSRF (§3), except the two sign-in
 * routes. Those have no session yet: they require the same origin allowlist
 * and a JSON body (`preAuthAllows`), then a per-client rate limit.
 *
 * **Email never authorises anything that moves XLM.** No route here moves
 * XLM, signs or submits a transaction. A wallet link is proven by the wallet's
 * own signature on a SEP-10 challenge, never by the email session alone, and
 * the link itself grants no spending: an allowance is a separate on-chain
 * signature by the wallet (ADR-007).
 */
import type { Keypair } from '@stellar/stellar-sdk';
import { StrKey } from '@stellar/stellar-sdk';
import type { AuthConfig } from './config.js';
import { apiError } from '../router.js';
import { CSRF_HEADER, csrfAllows, preAuthAllows } from './csrf.js';
import { hitLimit } from './rate-limit.js';
import {
  clearedSessionCookie,
  createSession,
  hashSessionToken,
  readSessionToken,
  rotateSession,
  rotationDue,
  sessionCookie,
  sessionState,
  touchSession,
  type SessionRow,
} from './sessions.js';
import { codeUsable, issueSigninCode, normalizeEmail, verifySigninCode } from './signin-codes.js';
import type { AuthStore, Mailer, User, WalletLink } from './store.js';
import {
  issueWalletChallenge,
  verifyWalletChallenge,
  type ChallengeDomains,
} from './wallet-challenge.js';

export interface AuthDeps {
  readonly store: AuthStore;
  readonly mailer: Mailer;
  readonly config: AuthConfig;
  readonly pepper: string;
  readonly challengeKeypair: Keypair;
  readonly domains: ChallengeDomains;
  readonly challengeTimeoutSeconds: number;
  /** The dashboard's origin; CSRF's `Origin` check compares against it. */
  readonly allowedOrigin: string;
  /**
   * Further exact origins the origin check accepts (`DASHBOARD_EXTRA_ORIGINS`).
   * Empty when the environment does not set the var.
   */
  readonly extraOrigins?: readonly string[];
  /** Unix seconds. */
  readonly now: () => number;
  /**
   * Optional sink for `auth.client_ip_missing`. Defaults to one JSON line on
   * stderr. The line names the route only: no address, no code, no IP.
   */
  readonly log?: (entry: Readonly<Record<string, unknown>>) => void;
}

/**
 * Auth's error helper: argument order kept for the call sites below, but the
 * envelope (and `retryable`, derived from the code) comes from the Worker's one
 * `apiError` in router.ts, so docs/API.md §9 has a single implementation.
 */
function authError(
  status: number,
  code: string,
  message: string,
  headers: Record<string, string> = {},
): Response {
  return apiError(code, message, status, { headers });
}

function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: {
      ...(body === null ? {} : { 'content-type': 'application/json; charset=utf-8' }),
      'cache-control': 'no-store',
      ...headers,
    },
  });
}

async function readJson(request: Request): Promise<Record<string, unknown> | undefined> {
  try {
    const body: unknown = await request.json();
    return typeof body === 'object' && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

const iso = (seconds: number): string => new Date(seconds * 1000).toISOString();
const userJson = (u: User) => ({ id: u.id, email: u.email, createdAt: iso(u.createdAt) });
const walletJson = (w: WalletLink) => ({
  account: w.account,
  network: w.network,
  linkedAt: iso(w.linkedAt),
});

export interface Authed {
  readonly row: SessionRow;
  readonly user: User;
}

/**
 * The rotated cookie a request earned, if any. `handleAuth` adds it to
 * whatever the handler answers, success or refusal, so no path drops it.
 */
const rotatedCookies = new WeakMap<Request, string>();

/** Session, then CSRF for unsafe methods. Returns a refusal Response or the session. */
export async function requireSession(request: Request, deps: AuthDeps): Promise<Authed | Response> {
  const token = readSessionToken(request.headers.get('cookie'));
  const unauth = () => authError(401, 'UNAUTHENTICATED', 'Sign in first.');
  if (token === undefined) return unauth();
  const tokenHash = await hashSessionToken(token);
  const row = await deps.store.getSession(tokenHash);
  const now = deps.now();
  const state = sessionState(row, now);
  if (row === undefined || state !== 'valid') {
    if (row !== undefined) await deps.store.deleteSession(tokenHash);
    return unauth();
  }
  const allowed = csrfAllows({
    method: request.method,
    origin: request.headers.get('origin'),
    allowedOrigin: deps.allowedOrigin,
    ...(deps.extraOrigins === undefined ? {} : { extraOrigins: deps.extraOrigins }),
    headerToken: request.headers.get(CSRF_HEADER),
    sessionCsrfToken: row.csrfToken,
  });
  if (!allowed) return authError(403, 'CSRF_FAILED', 'Request refused.');
  const user = await deps.store.getUser(row.userId);
  if (user === undefined) return unauth();
  // Rotation (option 2): an old enough token is replaced, once. A token that
  // was already rotated is inside its grace window: served, never rotated or
  // extended again.
  if (rotationDue(row, now)) {
    if (await deps.store.hasSuccessor(tokenHash)) return { row, user };
    const rotated = await rotateSession(row, now, deps.config);
    await deps.store.rotateSession(rotated.retired, rotated.row);
    rotatedCookies.set(request, sessionCookie(rotated.token, rotated.row, now));
    return { row: rotated.row, user };
  }
  const touched = touchSession(row, now, deps.config);
  await deps.store.putSession(touched);
  return { row: touched, user };
}

/**
 * The client address Cloudflare sets on a request that reached the edge.
 * Absent, blank, `unknown`, or a list is not an address. Callers must not
 * share one bucket: the pre-auth routes then limit by address only.
 */
export function clientIp(request: Request): string | undefined {
  const raw = request.headers.get('cf-connecting-ip');
  if (raw === null) return undefined;
  const ip = raw.trim();
  if (ip === '' || ip.length > 64 || ip.toLowerCase() === 'unknown') return undefined;
  if (/[\s,]/.test(ip)) return undefined;
  return ip;
}

/** Origin allowlist plus JSON. A missing client address is not a refusal. */
function guardPreAuth(
  request: Request,
  deps: AuthDeps,
): { readonly ip: string | undefined } | Response {
  const allowed = preAuthAllows({
    method: request.method,
    origin: request.headers.get('origin'),
    allowedOrigin: deps.allowedOrigin,
    ...(deps.extraOrigins === undefined ? {} : { extraOrigins: deps.extraOrigins }),
    contentType: request.headers.get('content-type'),
  });
  if (!allowed) return authError(403, 'CSRF_FAILED', 'Request refused.');
  return { ip: clientIp(request) };
}

function noteMissingIp(deps: AuthDeps, route: 'email-start' | 'email-verify'): void {
  const entry = { event: 'auth.client_ip_missing', route };
  if (deps.log !== undefined) deps.log(entry);
  else console.error(JSON.stringify(entry));
}

/** One client and one address. The newline cannot appear in either part. */
const clientAndEmail = (ip: string, email: string): string => `${ip}\n${email}`;

async function emailStart(request: Request, deps: AuthDeps): Promise<Response> {
  const guarded = guardPreAuth(request, deps);
  if (guarded instanceof Response) return guarded;
  const body = await readJson(request);
  const now = deps.now();
  if (guarded.ip === undefined) noteMissingIp(deps, 'email-start');
  else {
    const ipDecision = await hitLimit(deps.store.counters, {
      scope: 'email-start-ip',
      subject: guarded.ip,
      limit: deps.config.emailSendsPerIp,
      now,
    });
    if (!ipDecision.allowed) return rateLimited(ipDecision.retryAfterSeconds);
  }
  const email = typeof body?.['email'] === 'string' ? normalizeEmail(body['email']) : null;
  // Always 202 for a malformed or unknown address: the route cannot enumerate users.
  if (email === null) return jsonResponse(202, null);
  // With an address, the cap is per client and address. Without one, it is per
  // address only: there is no shared `unknown` bucket, and the request is not refused.
  const addrDecision = await hitLimit(deps.store.counters, {
    scope: guarded.ip === undefined ? 'email-start-address' : 'email-start-ip-email',
    subject: guarded.ip === undefined ? email : clientAndEmail(guarded.ip, email),
    limit: deps.config.emailSendsPerAddress,
    now,
  });
  if (!addrDecision.allowed) return rateLimited(addrDecision.retryAfterSeconds);
  if (guarded.ip !== undefined) {
    // Across every client: rotating IPs must not buy unlimited fresh codes.
    const totalDecision = await hitLimit(deps.store.counters, {
      scope: 'email-start-address-total',
      subject: email,
      limit: deps.config.emailSendsPerAddressTotal,
      now,
    });
    if (!totalDecision.allowed) return rateLimited(totalDecision.retryAfterSeconds);
  }
  const existing = await deps.store.getSigninCode(email);
  // A live code stays. Another caller cannot replace it, and this request
  // still counted above, so it does not buy extra guesses after the TTL. A
  // code voided by too many wrong guesses in total is not live.
  if (codeUsable(existing, now, deps.config.signinCodeMaxFailuresTotal))
    return jsonResponse(202, null);
  const { code, record } = await issueSigninCode({
    email,
    now,
    config: deps.config,
    pepper: deps.pepper,
  });
  await deps.store.putSigninCode(record);
  try {
    await deps.mailer.sendSigninCode(email, code);
  } catch (error) {
    // The mail did not go out. Drop the code so a retry can issue another,
    // instead of holding a code the person never received.
    await deps.store.putSigninCode({ ...record, used: true });
    throw error;
  }
  return jsonResponse(202, null);
}

function rateLimited(retryAfterSeconds: number): Response {
  return authError(429, 'RATE_LIMITED', 'Too many requests.', {
    'retry-after': String(retryAfterSeconds),
  });
}

async function emailVerify(request: Request, deps: AuthDeps): Promise<Response> {
  const guarded = guardPreAuth(request, deps);
  if (guarded instanceof Response) return guarded;
  const body = await readJson(request);
  const invalid = () => authError(401, 'CODE_INVALID', 'That code is not valid.');
  const email = typeof body?.['email'] === 'string' ? normalizeEmail(body['email']) : null;
  const code = body?.['code'];
  if (email === null || typeof code !== 'string') return invalid();
  const now = deps.now();
  if (guarded.ip === undefined) noteMissingIp(deps, 'email-verify');
  const stored = await deps.store.getSigninCode(email);
  // Attempts are per client and per code. Five wrong guesses from one IP do
  // not burn the code for the person who asked for it. A new code (a new MAC)
  // starts a fresh count. With no client address the cap is per address and
  // code, not one bucket shared by every such caller. The answer stays
  // CODE_INVALID, same as a wrong code.
  const generation = stored === undefined ? 'none' : stored.codeMac.slice(0, 16);
  const attempts = await hitLimit(deps.store.counters, {
    scope: guarded.ip === undefined ? 'email-verify-address' : 'email-verify-ip-email',
    subject:
      guarded.ip === undefined
        ? `${email}\n${generation}`
        : `${clientAndEmail(guarded.ip, email)}\n${generation}`,
    limit: { limit: deps.config.signinCodeMaxFailures, window: deps.config.signinCodeTtl },
    now,
  });
  if (!attempts.allowed) return invalid();
  // Attempts on this code from every client together, counted atomically.
  // Past the total the code is void: it is stored as such, so the next start
  // issues a fresh one instead of keeping a code nobody can use.
  if (stored !== undefined) {
    const total = await hitLimit(deps.store.counters, {
      scope: 'email-verify-code-total',
      subject: `${email}\n${generation}`,
      limit: { limit: deps.config.signinCodeMaxFailuresTotal, window: deps.config.signinCodeTtl },
      now,
    });
    if (!total.allowed) {
      if (stored.failures < deps.config.signinCodeMaxFailuresTotal)
        await deps.store.putSigninCode({
          ...stored,
          failures: deps.config.signinCodeMaxFailuresTotal,
        });
      return invalid();
    }
  }
  const { result, record } = await verifySigninCode({
    record: stored,
    email,
    code,
    now,
    pepper: deps.pepper,
    maxFailuresTotal: deps.config.signinCodeMaxFailuresTotal,
  });
  if (record !== undefined) await deps.store.putSigninCode(record);
  if (result !== 'ok') return invalid();
  const user = await deps.store.upsertUserByEmail(email, now);
  // Always rotate on login: a session cookie the browser already had (anyone's)
  // is revoked, never upgraded, so a planted cookie cannot be fixated.
  const previous = readSessionToken(request.headers.get('cookie'));
  if (previous !== undefined) {
    await deps.store.deleteSessionChain(await hashSessionToken(previous));
  }
  const session = await createSession(user.id, now, deps.config);
  await deps.store.putSession(session.row);
  return jsonResponse(
    200,
    { user: userJson(user) },
    { 'set-cookie': sessionCookie(session.token, session.row, now) },
  );
}

async function logout(request: Request, deps: AuthDeps): Promise<Response> {
  const authed = await requireSession(request, deps);
  if (authed instanceof Response) return authed;
  rotatedCookies.delete(request); // a logout never hands back a fresh cookie
  // Revoke: the row and every token in its rotation chain, grace token included.
  await deps.store.deleteSessionChain(authed.row.tokenHash);
  return jsonResponse(204, null, { 'set-cookie': clearedSessionCookie() });
}

async function me(request: Request, deps: AuthDeps): Promise<Response> {
  const authed = await requireSession(request, deps);
  if (authed instanceof Response) return authed;
  const wallets = await deps.store.listWallets(authed.user.id);
  return jsonResponse(200, {
    user: userJson(authed.user),
    wallets: wallets.map(walletJson),
    csrfToken: authed.row.csrfToken,
  });
}

/**
 * SEP-10 domains for this request: the extra origin's host when the request
 * came from one of `extraOrigins` (CSRF has already accepted that Origin),
 * else the dashboard's. Challenge and link come from the same page, so both
 * use the same host.
 */
function domainsFor(request: Request, deps: AuthDeps): ChallengeDomains {
  const origin = request.headers.get('origin');
  if (origin === null || !(deps.extraOrigins ?? []).includes(origin)) return deps.domains;
  const host = new URL(origin).host;
  return { homeDomain: host, webAuthDomain: host };
}

async function walletChallenge(request: Request, deps: AuthDeps): Promise<Response> {
  const authed = await requireSession(request, deps);
  if (authed instanceof Response) return authed;
  const body = await readJson(request);
  const account = body?.['account'];
  if (typeof account !== 'string' || !StrKey.isValidEd25519PublicKey(account)) {
    return authError(400, 'CHALLENGE_INVALID', 'account must be a G… address.');
  }
  // The network the wallet is on. Absent means testnet, as before.
  const network = body?.['network'] ?? 'testnet';
  if (network !== 'testnet' && network !== 'mainnet') {
    return authError(400, 'CHALLENGE_INVALID', 'network must be testnet or mainnet.');
  }
  const now = deps.now();
  const issued = await issueWalletChallenge({
    serverKeypair: deps.challengeKeypair,
    account,
    domains: domainsFor(request, deps),
    timeoutSeconds: deps.challengeTimeoutSeconds,
    sessionTokenHash: authed.row.tokenHash,
    now,
    store: deps.store.challenges,
    network,
  });
  return jsonResponse(200, {
    challengeXdr: issued.challengeXdr,
    networkPassphrase: issued.networkPassphrase,
    expiresAt: iso(issued.expiresAt),
  });
}

async function walletLink(request: Request, deps: AuthDeps): Promise<Response> {
  const authed = await requireSession(request, deps);
  if (authed instanceof Response) return authed;
  const body = await readJson(request);
  const signedXdr = body?.['challengeXdr'];
  const refuse = () => authError(400, 'CHALLENGE_INVALID', 'The signed challenge is not valid.');
  if (typeof signedXdr !== 'string') return refuse();
  const account = await verifyWalletChallenge({
    signedXdr,
    serverPublicKey: deps.challengeKeypair.publicKey(),
    domains: domainsFor(request, deps),
    sessionTokenHash: authed.row.tokenHash,
    store: deps.store.challenges,
  });
  if (account === null) return refuse();
  const result = await deps.store.linkWallet(authed.user.id, account, deps.now());
  if (result === 'linked-elsewhere') {
    return authError(409, 'WALLET_LINKED_ELSEWHERE', 'This wallet is linked to another account.');
  }
  const link = (await deps.store.listWallets(authed.user.id)).find((w) => w.account === account);
  return jsonResponse(result === 'created' ? 201 : 200, { wallet: link && walletJson(link) });
}

async function walletUnlink(request: Request, deps: AuthDeps, account: string): Promise<Response> {
  const authed = await requireSession(request, deps);
  if (authed instanceof Response) return authed;
  if (await deps.store.walletPaysForWatchedContract(authed.user.id, account)) {
    return authError(
      409,
      'WALLET_PAYS_FOR_WATCHED_CONTRACT',
      'This wallet pays for a watched contract. Change the payer first.',
    );
  }
  if (!(await deps.store.unlinkWallet(authed.user.id, account))) {
    return authError(404, 'NOT_FOUND', 'No such wallet on this account.');
  }
  return jsonResponse(204, null);
}

/** The state-changing auth routes, listed so tests can prove each one is guarded. */
export const AUTH_WRITE_ROUTES = [
  ['POST', '/auth/email/start'],
  ['POST', '/auth/email/verify'],
  ['POST', '/auth/logout'],
  ['POST', '/wallets/challenge'],
  ['POST', '/wallets'],
  ['DELETE', '/wallets/{account}'],
] as const;

/**
 * Handles `path` (relative to `/api/v1`) if it is an auth route, else returns
 * `undefined` so the router can try the next group or answer 404.
 */
export async function handleAuth(
  request: Request,
  path: string,
  deps: AuthDeps,
): Promise<Response | undefined> {
  const res = await route(request, path, deps);
  return res === undefined ? undefined : withRotatedCookie(request, res);
}

/**
 * Adds the cookie a request earned from `requireSession` (session rotation) to
 * the response, success or refusal. Every route group that calls
 * `requireSession` must pass its answer through here, or a rotated token is
 * never delivered.
 */
export function withRotatedCookie(request: Request, res: Response): Response {
  const cookie = rotatedCookies.get(request);
  if (cookie !== undefined) res.headers.append('set-cookie', cookie);
  return res;
}

async function route(
  request: Request,
  path: string,
  deps: AuthDeps,
): Promise<Response | undefined> {
  const method = request.method.toUpperCase();
  switch (`${method} ${path}`) {
    case 'POST /auth/email/start':
      return emailStart(request, deps);
    case 'POST /auth/email/verify':
      return emailVerify(request, deps);
    case 'POST /auth/logout':
      return logout(request, deps);
    case 'GET /me':
      return me(request, deps);
    case 'POST /wallets/challenge':
      return walletChallenge(request, deps);
    case 'POST /wallets':
      return walletLink(request, deps);
  }
  const unlink = /^\/wallets\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && unlink?.[1] !== undefined) {
    return walletUnlink(request, deps, decodeURIComponent(unlink[1]));
  }
  return undefined;
}
