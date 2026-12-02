/** Plan v2 #19 (Rakha's audit, 2 Dec): a chain read that never answers ends in a message, not a spinner. */
import { describe, expect, test, vi } from 'vitest';
import { chainTimeoutHtml, chainTimeoutNoteHtml } from '../src/lib/chain-timeout-view';
import { ChainTimeoutError, isChainTimeout, withChainTimeout } from '../src/lib/evergreen';

describe('withChainTimeout', () => {
  test('🔴 a read that never settles rejects with ChainTimeoutError after the limit', async () => {
    vi.useFakeTimers();
    try {
      const never = new Promise<number>(() => undefined);
      const out = withChainTimeout(never, 20_000).catch((e: unknown) => e);
      await vi.advanceTimersByTimeAsync(19_999);
      let settled = false;
      void out.then(() => (settled = true));
      await Promise.resolve();
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const e = await out;
      expect(isChainTimeout(e)).toBe(true);
      expect((e as ChainTimeoutError).message).toBe('The chain did not answer within 20 s.');
    } finally {
      vi.useRealTimers();
    }
  });
  test('a read that answers in time passes through, and its error is not a timeout', async () => {
    await expect(withChainTimeout(Promise.resolve(7), 1000)).resolves.toBe(7);
    const e = await withChainTimeout(Promise.reject(new Error('boom')), 1000).catch((x) => x);
    expect(isChainTimeout(e)).toBe(false);
  });
});

describe('what the page says', () => {
  test('🔴 one sentence about the read, never about the contract, and Try again', () => {
    const html = chainTimeoutHtml(20_000);
    expect(html).toContain('took too long');
    expect(html).toContain('says nothing about the contract');
    expect(html).toContain('data-chain-retry');
    expect(html).not.toMatch(/healthy|expired|archived/);
  });
  test('🔴 the row note counts, stays undetermined, and is empty for zero', () => {
    expect(chainTimeoutNoteHtml(0)).toBe('');
    expect(chainTimeoutNoteHtml(1)).toContain('1 contract could not be read');
    expect(chainTimeoutNoteHtml(2)).toContain('they stay undetermined');
  });
});

import { noJobsHtml } from '../src/lib/activity-view';

describe('Activity with no jobs (plan v2 #18)', () => {
  test('🔴 autopilot off everywhere: says so, with the next step and Set an allowance', () => {
    const html = noJobsHtml({ contracts: 1, autopilotOn: 0 });
    expect(html).toContain('autopilot is off for your 1 contract');
    expect(html).toContain('href="/dashboard/allowance/">Set an allowance</a>');
    expect(noJobsHtml({ contracts: 3, autopilotOn: 0 })).toContain('your 3 contracts');
  });
  test('🔴 an unread watchlist never guesses about autopilot', () => {
    const html = noJobsHtml(undefined);
    expect(html).not.toContain('autopilot is off');
    expect(html).toContain('No jobs yet.');
  });
  test('nothing watched, and some on', () => {
    expect(noJobsHtml({ contracts: 0, autopilotOn: 0 })).toContain('Add a contract');
    expect(noJobsHtml({ contracts: 2, autopilotOn: 1 })).toContain('on for 1 of your 2 contracts');
  });
});
