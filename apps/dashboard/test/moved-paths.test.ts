/** Plan v2 #22 (fatih, 2026-12-02): pages that moved inside /dashboard/ 301 from their old paths. */
import { describe, expect, it } from 'vitest';
import { movedPath, redirectTarget } from '../../../functions/_middleware.js';

const req = (url: string, method = 'GET') => new Request(url, { method });

describe('moved dashboard paths', () => {
  it('🔴 watchlist, allowance and account 301 to /dashboard/, query kept', () => {
    expect(redirectTarget(req('https://useevergreen.dev/dashboard/watchlist/?c=CABC'))).toBe(
      'https://useevergreen.dev/dashboard/contracts/?c=CABC',
    );
    expect(redirectTarget(req('https://useevergreen.dev/allowance/?for=CABC'))).toBe(
      'https://useevergreen.dev/dashboard/allowance/?for=CABC',
    );
    expect(redirectTarget(req('https://staging.useevergreen.dev/account'))).toBe(
      'https://staging.useevergreen.dev/dashboard/account/',
    );
  });
  it('🔴 an old host and an old path redirect in one hop', () => {
    expect(redirectTarget(req('https://evergreen-stellar.pages.dev/allowance/'))).toBe(
      'https://useevergreen.dev/dashboard/allowance/',
    );
  });
  it('🔴 /login/, the new paths, look-alikes and non-GET are left alone', () => {
    expect(redirectTarget(req('https://useevergreen.dev/login/?next=/dashboard/'))).toBeUndefined();
    expect(redirectTarget(req('https://useevergreen.dev/dashboard/contracts/'))).toBeUndefined();
    expect(redirectTarget(req('https://useevergreen.dev/dashboard/allowance/'))).toBeUndefined();
    expect(redirectTarget(req('https://useevergreen.dev/docs/account/'))).toBeUndefined();
    expect(redirectTarget(req('https://useevergreen.dev/accounts/'))).toBeUndefined();
    expect(redirectTarget(req('https://useevergreen.dev/allowance/', 'POST'))).toBeUndefined();
    expect(movedPath('/dashboard/watchlistx/')).toBeUndefined();
  });
});
