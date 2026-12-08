import { describe, expect, it, vi } from 'vitest';
import { onRequest, redirectTarget, signedInRedirect } from '../../../functions/_middleware.js';

const req = (url: string, method = 'GET') => new Request(url, { method });

describe('Pages middleware host redirect', () => {
  it('sends www and the old Pages hostnames to useevergreen.dev, keeping path and query', () => {
    expect(redirectTarget(req('https://www.useevergreen.dev/dashboard/?x=1'))).toBe(
      'https://useevergreen.dev/dashboard/?x=1',
    );
    expect(redirectTarget(req('https://evergreen-stellar.pages.dev/docs/cli/'))).toBe(
      'https://useevergreen.dev/docs/cli/',
    );
    expect(redirectTarget(req('https://preview.evergreen-stellar.pages.dev/', 'HEAD'))).toBe(
      'https://staging.useevergreen.dev/',
    );
    expect(redirectTarget(req('https://preview.useevergreen.dev/docs/?a=1'))).toBe(
      'https://staging.useevergreen.dev/docs/?a=1',
    );
  });

  it('leaves the new domains, branch aliases, /api and non-GET requests alone', () => {
    expect(redirectTarget(req('https://useevergreen.dev/'))).toBeUndefined();
    expect(redirectTarget(req('https://staging.useevergreen.dev/'))).toBeUndefined();
    expect(redirectTarget(req('https://dev.useevergreen.dev/'))).toBeUndefined();
    expect(redirectTarget(req('https://evergreen-dev.pages.dev/'))).toBeUndefined();
    expect(
      redirectTarget(req('https://revamp-dashboard.evergreen-stellar.pages.dev/')),
    ).toBeUndefined();
    expect(
      redirectTarget(req('https://evergreen-stellar.pages.dev/api/v1/health')),
    ).toBeUndefined();
    expect(redirectTarget(req('https://evergreen-stellar.pages.dev/api'))).toBeUndefined();
    expect(
      redirectTarget(req('https://evergreen-stellar.pages.dev/login', 'POST')),
    ).toBeUndefined();
    expect(redirectTarget(req('https://evergreen-stellar.pages.dev/apidocs/'))).toBe(
      'https://useevergreen.dev/apidocs/',
    );
  });

  it('answers 301 with Location, or calls next()', async () => {
    const next = vi.fn(async () => new Response('page'));
    const moved = await onRequest({ request: req('https://www.useevergreen.dev/a'), next });
    expect(moved.status).toBe(301);
    expect(moved.headers.get('location')).toBe('https://useevergreen.dev/a');
    expect(next).not.toHaveBeenCalled();

    const served = await onRequest({ request: req('https://useevergreen.dev/a'), next });
    expect(await served.text()).toBe('page');
    expect(next).toHaveBeenCalledOnce();
  });
});

describe('signed-in visitors skip the sign-in page', () => {
  const withCookie = (url: string) =>
    new Request(url, { headers: { cookie: 'a=1; __Host-evergreen_session=abc' } });
  const api = (status: number) => ({ fetch: vi.fn(async () => new Response('{}', { status })) });

  it('sends a signed-in visitor to next, or to /dashboard/', async () => {
    expect(
      await signedInRedirect(withCookie('https://x.dev/login/?next=%2Fallowance%2F'), api(200)),
    ).toBe('/allowance/');
    expect(await signedInRedirect(withCookie('https://x.dev/login/'), api(200))).toBe(
      '/dashboard/',
    );
    expect(
      await signedInRedirect(withCookie('https://x.dev/login/?next=https://evil.test/'), api(200)),
    ).toBe('/dashboard/');
  });

  it('serves the sign-in page without a cookie, on a 401, or off /login/', async () => {
    const a = api(200);
    expect(await signedInRedirect(new Request('https://x.dev/login/'), a)).toBeUndefined();
    expect(a.fetch).not.toHaveBeenCalled();
    expect(await signedInRedirect(withCookie('https://x.dev/login/'), api(401))).toBeUndefined();
    expect(
      await signedInRedirect(withCookie('https://x.dev/dashboard/'), api(200)),
    ).toBeUndefined();
    expect(await signedInRedirect(withCookie('https://x.dev/login/'), undefined)).toBeUndefined();
  });

  it('answers 302 from the middleware', async () => {
    const next = vi.fn(async () => new Response('page'));
    const res = await onRequest({
      request: withCookie('https://x.dev/login/?next=/dashboard/'),
      next,
      env: { API: api(200) },
    });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/dashboard/');
    expect(next).not.toHaveBeenCalled();
  });
});
