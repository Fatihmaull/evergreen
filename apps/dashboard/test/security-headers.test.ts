import { beforeEach, describe, expect, it } from 'vitest';
import { onRequest } from '../../../functions/_middleware.js';
import { clearRouteCache, normalizePath } from '../../../functions/routes.js';
import { HSTS, apiCsp, documentCsp } from '../../../functions/security-headers.js';

const req = (url: string, method = 'GET') => new Request(url, { method });

const ROUTES = ['/', '/dashboard', '/login', '/404.html', '/robots.txt', '/assets/styles.css'];

function assetsFor(routes: readonly string[]) {
  return {
    async fetch(input: Request | string) {
      const url = typeof input === 'string' ? input : input.url;
      const path = new URL(url).pathname;
      if (path === '/routes.json') {
        return new Response(JSON.stringify(routes), {
          headers: { 'content-type': 'application/json' },
        });
      }
      if (path === '/404.html') {
        return new Response('<html>missing page</html>', {
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('no', { status: 404 });
    },
  };
}

describe('published paths', () => {
  it('treats a directory, its slash, and index.html as one path', () => {
    expect(normalizePath('/dashboard/')).toBe('/dashboard');
    expect(normalizePath('/dashboard')).toBe('/dashboard');
    expect(normalizePath('/dashboard/index.html')).toBe('/dashboard');
    expect(normalizePath('/')).toBe('/');
    expect(normalizePath('/index.html')).toBe('/');
    expect(normalizePath('/assets/overview.js')).toBe('/assets/overview.js');
  });
});

describe('security headers', () => {
  beforeEach(() => {
    clearRouteCache();
  });

  it('frames nothing, and the document CSP allows same-origin scripts and the testnet RPC', async () => {
    const next = async () =>
      new Response('<html></html>', { headers: { 'content-type': 'text/html' } });
    const served = await onRequest({
      request: req('https://useevergreen.dev/dashboard/'),
      next,
      env: { ASSETS: assetsFor(ROUTES) },
    });
    expect(served.status).toBe(200);
    expect(served.headers.get('x-frame-options')).toBe('DENY');
    expect(served.headers.get('strict-transport-security')).toBe(HSTS);
    expect(served.headers.get('permissions-policy')).toContain('camera=()');
    expect(served.headers.get('x-content-type-options')).toBe('nosniff');
    const csp = served.headers.get('content-security-policy') ?? '';
    expect(csp).toBe(documentCsp(true));
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain('https://soroban-testnet.stellar.org');
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it('omits upgrade-insecure-requests on http so a local preview still loads', async () => {
    const next = async () => new Response('ok');
    const served = await onRequest({
      request: req('http://127.0.0.1:8788/'),
      next,
      env: { ASSETS: assetsFor(ROUTES) },
    });
    expect(served.headers.get('content-security-policy')).toBe(documentCsp(false));
    expect(served.headers.get('content-security-policy')).not.toContain(
      'upgrade-insecure-requests',
    );
  });

  it('puts a strict CSP on API responses', async () => {
    const next = async () =>
      new Response('{}', { headers: { 'content-type': 'application/json' } });
    const served = await onRequest({
      request: req('https://useevergreen.dev/api/v1/me'),
      next,
      env: { ASSETS: assetsFor(ROUTES) },
    });
    expect(served.status).toBe(200);
    expect(await served.text()).toBe('{}');
    expect(served.headers.get('content-security-policy')).toBe(apiCsp());
    expect(served.headers.get('x-frame-options')).toBe('DENY');
  });

  it('answers an unknown path with 404 and does not serve the homepage', async () => {
    let called = false;
    const next = async () => {
      called = true;
      return new Response('<html>home</html>', { status: 200 });
    };
    const served = await onRequest({
      request: req('https://useevergreen.dev/no-such-page'),
      next,
      env: { ASSETS: assetsFor(ROUTES) },
    });
    expect(called).toBe(false);
    expect(served.status).toBe(404);
    expect(await served.text()).toContain('missing page');
    expect(served.headers.get('x-frame-options')).toBe('DENY');
    expect(served.headers.get('content-type')).toContain('text/html');
  });

  it('still redirects the old host, and the redirect cannot be framed', async () => {
    const next = async () => new Response('page');
    const moved = await onRequest({
      request: req('https://www.useevergreen.dev/dashboard/'),
      next,
    });
    expect(moved.status).toBe(301);
    expect(moved.headers.get('location')).toBe('https://useevergreen.dev/dashboard/');
    expect(moved.headers.get('x-frame-options')).toBe('DENY');
  });
});
