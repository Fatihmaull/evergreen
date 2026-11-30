import { describe, expect, it, vi } from 'vitest';
import { onRequest, redirectTarget } from '../../../functions/_middleware.js';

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
      'https://preview.useevergreen.dev/',
    );
  });

  it('leaves the new domains, branch aliases, /api and non-GET requests alone', () => {
    expect(redirectTarget(req('https://useevergreen.dev/'))).toBeUndefined();
    expect(redirectTarget(req('https://preview.useevergreen.dev/'))).toBeUndefined();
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
