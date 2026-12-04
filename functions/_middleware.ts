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
  env?: { ASSETS?: AssetFetcher };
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
