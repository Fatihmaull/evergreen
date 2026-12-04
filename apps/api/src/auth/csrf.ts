import { timingSafeEqual } from './crypto.js';

export const CSRF_HEADER = 'X-Evergreen-CSRF';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * `Origin` must equal the dashboard's origin, or one of `extraOrigins`
 * (exact origins from `DASHBOARD_EXTRA_ORIGINS`, on whichever environment
 * sets it). A missing `Origin` fails: browsers send it on cross-origin
 * requests and on every non-GET `fetch`, so its absence on a state change
 * is not a request this API should honour.
 */
export function originAllowed(
  origin: string | null,
  allowedOrigin: string,
  extraOrigins?: readonly string[],
): boolean {
  if (origin === null) return false;
  return origin === allowedOrigin || (extraOrigins ?? []).includes(origin);
}

/** `application/json`, optionally with parameters. HTML forms cannot send this. */
export function jsonContentType(header: string | null): boolean {
  if (header === null) return false;
  const media = header.split(';')[0]?.trim().toLowerCase();
  return media === 'application/json';
}

/**
 * Pre-auth state changes (email start and verify) have no session token yet.
 * They still require the same origin allowlist, and a JSON content type so a
 * cross-site form (`text/plain`, urlencoded) cannot submit them.
 */
export function preAuthAllows(args: {
  readonly method: string;
  readonly origin: string | null;
  readonly allowedOrigin: string;
  readonly extraOrigins?: readonly string[];
  readonly contentType: string | null;
}): boolean {
  if (SAFE_METHODS.has(args.method.toUpperCase())) return true;
  if (!originAllowed(args.origin, args.allowedOrigin, args.extraOrigins)) return false;
  return jsonContentType(args.contentType);
}

/**
 * Both checks from docs/API.md §3, for every state-changing request that
 * already has a session:
 * - `Origin` on the allowlist (`originAllowed`). A missing `Origin` fails.
 * - `X-Evergreen-CSRF` must equal the session's synchronizer token.
 *
 * `SameSite=Lax` is a third layer, not a substitute: it does not cover a
 * same-site attacker, and `pages.dev` siblings are separate sites only
 * because the Public Suffix List says so.
 */
export function csrfAllows(args: {
  readonly method: string;
  readonly origin: string | null;
  readonly allowedOrigin: string;
  readonly extraOrigins?: readonly string[];
  readonly headerToken: string | null;
  readonly sessionCsrfToken: string;
}): boolean {
  if (SAFE_METHODS.has(args.method.toUpperCase())) return true;
  if (!originAllowed(args.origin, args.allowedOrigin, args.extraOrigins)) return false;
  if (args.headerToken === null) return false;
  return timingSafeEqual(args.headerToken, args.sessionCsrfToken);
}
