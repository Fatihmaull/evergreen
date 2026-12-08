/**
 * Cloudflare Pages middleware: send the old and secondary hostnames to the
 * production domain useevergreen.dev (Fatih, 2026-11-30).
 *
 * - `www.useevergreen.dev` and `evergreen-stellar.pages.dev` -> `https://useevergreen.dev`
 * - `preview.useevergreen.dev` and `preview.evergreen-stellar.pages.dev` ->
 *   `https://staging.useevergreen.dev` (preview became staging, 2026-12-08,
 *   docs/ops/environments.md)
 *
 * Path and query are kept. Only GET and HEAD page requests redirect (301);
 * `/api/*` and other methods pass through untouched, so a request to the old
 * hostname's API still reaches the Worker. The browser origin after a page
 * load is the new host, so production does not list the old host in
 * `DASHBOARD_EXTRA_ORIGINS`. Staging still lists
 * `https://preview.useevergreen.dev` and `https://preview.evergreen-stellar.pages.dev`
 * for a document that was already open there. Other branch aliases
 * (`<branch>.evergreen-stellar.pages.dev`) are not redirected.
 */

import {
  apiCsp,
  documentCsp,
  documentCspReportOnly,
  withSecurityHeaders,
} from './security-headers.js';
import { isFunctionPath, knownPaths, normalizePath, type AssetFetcher } from './routes.js';

export interface MiddlewareContext {
  request: Request;
  next: () => Promise<Response>;
  env?: { ASSETS?: AssetFetcher; API?: { fetch(request: Request): Promise<Response> } };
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
  'preview.useevergreen.dev': 'staging.useevergreen.dev',
  'preview.evergreen-stellar.pages.dev': 'staging.useevergreen.dev',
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

const FALLBACK_404 = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Page not found</title><p>This page is not on the site. <a href="/">Home</a></p></html>`;

async function notFound(assets: AssetFetcher, request: Request): Promise<Response> {
  const url = new URL(request.url);
  let body = FALLBACK_404;
  try {
    const page = await assets.fetch(new Request(new URL('/404.html', url)));
    if (page.ok) body = await page.text();
  } catch {
    // The short fallback above is the answer.
  }
  const https = url.protocol === 'https:';
  return withSecurityHeaders(
    new Response(body, {
      status: 404,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      },
    }),
    documentCsp(https),
    { policy: documentCspReportOnly(https, url.origin), origin: url.origin },
  );
}

export async function onRequest(context: MiddlewareContext): Promise<Response> {
  const url = new URL(context.request.url);
  const https = url.protocol === 'https:';
  const target = redirectTarget(context.request);
  if (target !== undefined) {
    return withSecurityHeaders(
      new Response(null, {
        status: 301,
        headers: { location: target, 'cache-control': 'public, max-age=3600' },
      }),
      documentCsp(https),
    );
  }

  const inside = await signedInRedirect(context.request, context.env?.API);
  if (inside !== undefined) {
    return withSecurityHeaders(
      new Response(null, {
        status: 302,
        headers: { location: inside, 'cache-control': 'no-store' },
      }),
      documentCsp(https),
    );
  }

  const assets = context.env?.ASSETS;
  if (assets && !isFunctionPath(url.pathname)) {
    const routes = await knownPaths(assets, url.origin);
    if (routes && !routes.has(normalizePath(url.pathname)))
      return notFound(assets, context.request);
  }

  const response = await context.next();
  // JSON and the report sink are not documents. HTML, including a 200 from
  // `next()`, carries the enforcing policy and the stricter report-only one.
  if (isFunctionPath(url.pathname)) return withSecurityHeaders(response, apiCsp());
  return withSecurityHeaders(response, documentCsp(https), {
    policy: documentCspReportOnly(https, url.origin),
    origin: url.origin,
  });
}
