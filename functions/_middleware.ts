/**
 * Cloudflare Pages middleware: send the old and secondary hostnames to the
 * production domain useevergreen.dev (Fatih, 2026-11-30).
 *
 * - `www.useevergreen.dev` and `evergreen-stellar.pages.dev` -> `https://useevergreen.dev`
 * - `preview.evergreen-stellar.pages.dev` -> `https://preview.useevergreen.dev`
 *
 * Path and query are kept. Only GET and HEAD page requests redirect (301);
 * `/api/*` and other methods pass through untouched, so an open tab, an old
 * link in an email or a CLI on the old hostname keeps working. The API still
 * lists the old hostnames in DASHBOARD_EXTRA_ORIGINS for that reason. Other
 * branch aliases (`<branch>.evergreen-stellar.pages.dev`) are not redirected.
 */

export interface MiddlewareContext {
  request: Request;
  next: () => Promise<Response>;
  env?: { API?: { fetch(request: Request): Promise<Response> } };
}

/** The API's session cookie (apps/api/src/auth/sessions.ts, SESSION_COOKIE). */
const SESSION_COOKIE = '__Host-evergreen_session';
/** How long the sign-in page waits on `/me` before it just serves the form. */
const SESSION_CHECK_MS = 1500;

/** Where `/login/?next=` may send a visitor: the same rule as login.ts `nextPath()`. */
export function safeNext(raw: string | null): string {
  return raw !== null && /^\/(dashboard|allowance|account)\/[A-Za-z0-9/_-]*$/.test(raw)
    ? raw
    : '/dashboard/';
}

/**
 * A visitor who is already signed in never sees the sign-in page (fatih,
 * 2026-11-30: "Open dashboard" flashed /login/ for up to a second while the
 * page's script asked `/me`). Every dashboard link from the website goes
 * through `/login/?next=…`, so this is the one place to answer it: when the
 * request carries the session cookie, ask the API (through the same `API`
 * binding the `/api/*` proxy uses) and, on a 200, send the visitor straight to
 * `next` before any HTML is served. No cookie, a 401, an error or a slow
 * answer serves the sign-in page exactly as before.
 */
export async function signedInRedirect(
  request: Request,
  api: { fetch(request: Request): Promise<Response> } | undefined,
): Promise<string | undefined> {
  if (api === undefined) return undefined;
  if (request.method !== 'GET' && request.method !== 'HEAD') return undefined;
  const url = new URL(request.url);
  if (url.pathname !== '/login/' && url.pathname !== '/login') return undefined;
  const cookie = request.headers.get('cookie') ?? '';
  if (!cookie.split(/;\s*/).some((c) => c.startsWith(`${SESSION_COOKIE}=`))) return undefined;
  const me = new Request(`${url.origin}/api/v1/me`, {
    method: 'GET',
    headers: { cookie, accept: 'application/json' },
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), SESSION_CHECK_MS);
  });
  try {
    const res = await Promise.race([api.fetch(me), timeout]);
    if (res === undefined || res.status !== 200) return undefined;
    return safeNext(url.searchParams.get('next'));
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

const REDIRECT_HOSTS: Readonly<Record<string, string>> = {
  'www.useevergreen.dev': 'useevergreen.dev',
  'evergreen-stellar.pages.dev': 'useevergreen.dev',
  'preview.evergreen-stellar.pages.dev': 'preview.useevergreen.dev',
};

/**
 * Pages that moved inside /dashboard/ (plan v2 #22, fatih 2026-12-02). Old
 * links, bookmarks and emails keep working: 301 to the new path, the rest of
 * the path and the query kept (`?c=`, `?for=`). `/login/` does not move.
 */
const MOVED_PATHS: readonly (readonly [string, string])[] = [
  ['/dashboard/watchlist', '/dashboard/contracts'],
  ['/allowance', '/dashboard/allowance'],
  ['/account', '/dashboard/account'],
];

/** The moved page's new path, or `undefined`. Matches the path or anything under it. */
export function movedPath(pathname: string): string | undefined {
  for (const [from, to] of MOVED_PATHS)
    if (pathname === from || pathname.startsWith(`${from}/`))
      return `${to}${pathname.slice(from.length) || '/'}`;
  return undefined;
}

/** The redirect target for this request, or `undefined` to serve it as is. */
export function redirectTarget(request: Request): string | undefined {
  if (request.method !== 'GET' && request.method !== 'HEAD') return undefined;
  const url = new URL(request.url);
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return undefined;
  const host = REDIRECT_HOSTS[url.hostname];
  const path = movedPath(url.pathname);
  if (host === undefined && path === undefined) return undefined;
  const origin = host === undefined ? url.origin : `https://${host}`;
  return `${origin}${path ?? url.pathname}${url.search}`;
}

export async function onRequest(context: MiddlewareContext): Promise<Response> {
  const target = redirectTarget(context.request);
  if (target === undefined) {
    const inside = await signedInRedirect(context.request, context.env?.API);
    if (inside === undefined) return context.next();
    return new Response(null, {
      status: 302,
      headers: { location: inside, 'cache-control': 'no-store' },
    });
  }
  return new Response(null, {
    status: 301,
    headers: { location: target, 'cache-control': 'public, max-age=3600' },
  });
}
