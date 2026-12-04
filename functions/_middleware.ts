/**
 * Cloudflare Pages middleware: send the old and secondary hostnames to the
 * production domain useevergreen.dev (Fatih, 2026-11-30).
 *
 * - `www.useevergreen.dev` and `evergreen-stellar.pages.dev` -> `https://useevergreen.dev`
 * - `preview.evergreen-stellar.pages.dev` -> `https://preview.useevergreen.dev`
 *
 * Path and query are kept. Only GET and HEAD page requests redirect (301);
 * `/api/*` and other methods pass through untouched, so a request to the old
 * hostname's API still reaches the Worker. The browser origin after a page
 * load is the new host, so production does not list the old host in
 * `DASHBOARD_EXTRA_ORIGINS`. Preview still lists
 * `https://preview.evergreen-stellar.pages.dev` for a document that was
 * already open there. Other branch aliases
 * (`<branch>.evergreen-stellar.pages.dev`) are not redirected.
 */

export interface MiddlewareContext {
  request: Request;
  next: () => Promise<Response>;
}

const REDIRECT_HOSTS: Readonly<Record<string, string>> = {
  'www.useevergreen.dev': 'useevergreen.dev',
  'evergreen-stellar.pages.dev': 'useevergreen.dev',
  'preview.evergreen-stellar.pages.dev': 'preview.useevergreen.dev',
};

/** The redirect target for this request, or `undefined` to serve it as is. */
export function redirectTarget(request: Request): string | undefined {
  if (request.method !== 'GET' && request.method !== 'HEAD') return undefined;
  const url = new URL(request.url);
  const host = REDIRECT_HOSTS[url.hostname];
  if (host === undefined) return undefined;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return undefined;
  return `https://${host}${url.pathname}${url.search}`;
}

export async function onRequest(context: MiddlewareContext): Promise<Response> {
  const target = redirectTarget(context.request);
  if (target === undefined) return context.next();
  return new Response(null, {
    status: 301,
    headers: { location: target, 'cache-control': 'public, max-age=3600' },
  });
}
