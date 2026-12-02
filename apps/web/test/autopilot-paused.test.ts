/**
 * CEF, 2026-12-02 (docs/evidence/2026-12-02-canz-preflight-refusals/): the
 * per-job default with room for late ticks, and "Autopilot is paused" on an
 * item whose latest autopilot job was refused for a user-side reason.
 */
import { describe, expect, test } from 'vitest';
import type { ApiJob } from '../src/lib/activity-view';
import {
  defaultBudget,
  lastPullByContract,
  perJobDefaultStroops,
  perJobEstimateText,
} from '../src/lib/allowance-review';
import { autopilotPause, pausedBannerHtml } from '../src/lib/autopilot-paused';
import { contractPageHtml } from '../src/lib/contract-view';
import { listHtml, panelHtml, type JobsFact } from '../src/lib/overview-view';
import { rowFor, type WatchItem } from '../src/lib/watchlist-view';
import { A, item } from './fixtures/watchlist-example';

const PAYER = 'GAHVRI6PCPCZ4EFXDHGVGZGZUSCXFQDQZME7XULLRI6FIYD3DIVFHLD3';
const NOW = new Date('2026-12-02T02:00:00Z');

const on = (over: Record<string, unknown> = {}): WatchItem =>
  item(A, {
    autopilot: {
      enabled: true,
      payerWallet: PAYER,
      thresholdLedgers: 3_100_000,
      extendToLedgers: 3_110_000,
      budget: { perJobMaxStroops: '500000', per30DaysMaxStroops: '5000000' },
      ...over,
    } as WatchItem['autopilot'],
  });

function job(
  at: string,
  status: ApiJob['status'],
  preflight?: ApiJob['steps']['preflight'],
  extra: Partial<ApiJob> = {},
): ApiJob {
  return {
    id: at,
    contractId: A,
    kind: 'autopilot',
    payerWallet: PAYER,
    createdAt: at,
    status,
    steps: preflight === undefined ? {} : { preflight },
    ...extra,
  };
}

const read = (...jobs: ApiJob[]): JobsFact => ({ kind: 'read', jobs, complete: true });
const refused = (reason: string, rent = '546636', at = '2026-12-02T01:30:00Z'): ApiJob =>
  job(at, 'preflight-failed', { at, ok: false, reason, rentStroops: rent });

describe('per-job default (ask 1)', () => {
  test('🔴 max(2 × last pull, last pull + 500,000), rounded up to 0.01 XLM', () => {
    // fatih's normal pull, about 455k: 455k + 500k beats 2 × 455k.
    expect(perJobDefaultStroops(455_000n)).toBe(1_000_000n);
    // A large pull: twice it wins.
    expect(perJobDefaultStroops(800_000n)).toBe(1_600_000n);
  });
  test('🔴 sized from the latest real pull when it is above today’s estimate', () => {
    // CANZ: rent 330,000 → estimate 330,000 + 25,000 + 100,000 = 455,000.
    const est = defaultBudget(330_000n, 2n, 100_000n, 10_000_000n)!;
    expect(est.perJobMaxStroops).toBe(1_000_000n);
    const pulled = defaultBudget(330_000n, 2n, 100_000n, 10_000_000n, undefined, 700_000n)!;
    expect(pulled.perJobMaxStroops).toBe(1_400_000n);
    // A last pull under today's estimate does not lower it.
    expect(
      defaultBudget(330_000n, 2n, 100_000n, 10_000_000n, undefined, 1n)!.perJobMaxStroops,
    ).toBe(1_000_000n);
  });
  test('🔴 the 1 Dec refusal would not have happened: the old 500,000 cap vs the new default', () => {
    // 18:30's estimate: 377,364 + 125,000 = 502,364, over 500,000.
    expect(defaultBudget(330_000n, 2n, 100_000n, 10_000_000n)!.perJobMaxStroops).toBeGreaterThan(
      502_364n,
    );
  });
  test('per 30 days is never under per job', () => {
    const b = defaultBudget(330_000n, 1n, 100_000n, 10_000_000n, {
      gapLedgers: 2_000_000,
      spent30Stroops: 0n,
    })!;
    expect(b.per30DaysMaxStroops).toBeGreaterThanOrEqual(b.perJobMaxStroops);
  });
  test('🔴 the estimate is three parts: rent + fee + 100,000 margin', () => {
    const t = perJobEstimateText(330_000n, 100_000n);
    expect(t).toContain('rent 330,000 + fee 25,000 + margin 100,000 = 455,000 stroops');
    expect(t).toContain('2× the estimate');
    expect(perJobEstimateText(330_000n, 100_000n, 469_000n)).toContain('the last pull, 469,000');
  });
  test('the latest pull per contract, from any job with a pull amount', () => {
    const m = lastPullByContract([
      job('2026-11-30T03:00:00Z', 'extended', undefined, {
        steps: { pull: { at: 'x', txHash: 'h', amountStroops: '455000' } },
      }),
      job('2026-12-01T03:00:00Z', 'extended', undefined, {
        steps: { pull: { at: 'x', txHash: 'h', amountStroops: '469000' } },
      }),
      refused('budget'),
    ]);
    expect(m.get(A)).toBe(469_000n);
  });
});

describe('Autopilot is paused (ask 2)', () => {
  test('🔴 budget: Per job ≥ rent + fee + margin of the refused job', () => {
    const html = pausedBannerHtml(on(), read(refused('budget')));
    expect(html).toContain('Autopilot is paused:');
    expect(html).toContain('costs more than its budget');
    // 546,636 + 25,000 + 100,000 = 671,636.
    expect(html).toContain('671,636');
    expect(html).toContain('0.0671636');
    expect(html).toContain('546,636 + fee 25,000 + margin 100,000');
    expect(html).toContain(`/dashboard/allowance/?for=${A}`);
  });
  test('🔴 budget under the per-job cap: the 30-day budget ran out', () => {
    const html = pausedBannerHtml(on(), read(refused('budget', '100000')));
    expect(html).toContain('Per 30 days');
    expect(html).not.toContain('at least');
  });
  test('🔴 allowance-short: re-approve the allowance', () => {
    const html = pausedBannerHtml(on(), read(refused('allowance-short')));
    expect(html).toContain('allowance is too low or has expired');
    expect(html).toContain('Re-approve the allowance');
  });
  test('🔴 balance-short: add XLM to the payer', () => {
    const html = pausedBannerHtml(on(), read(refused('balance-short')));
    expect(html).toContain('does not hold enough XLM');
    expect(html).toContain('GAHV…HLD3');
  });
  test('🔴 only the latest autopilot job counts: an extend after the refusal clears it', () => {
    const later = job('2026-12-02T01:45:00Z', 'extended');
    expect(autopilotPause(on(), read(later, refused('budget')))).toBeUndefined();
    // Order in the list does not matter, only time.
    expect(autopilotPause(on(), read(refused('budget'), later))).toBeUndefined();
    // An Extend now after it is not an autopilot job: still paused.
    const now = { ...job('2026-12-02T01:50:00Z', 'extended'), kind: 'extend-now' as const };
    expect(autopilotPause(on(), read(now, refused('budget')))?.reason).toBe('budget');
  });
  test('🔴 never on unread jobs, autopilot off, an engine-side reason, or another payer', () => {
    expect(pausedBannerHtml(on(), { kind: 'unread' })).toBe('');
    expect(pausedBannerHtml(on(), { kind: 'reading' })).toBe('');
    expect(pausedBannerHtml(item(A), read(refused('budget')))).toBe('');
    expect(pausedBannerHtml(on(), read(refused('simulation-failed')))).toBe('');
    expect(pausedBannerHtml(on({ payerWallet: 'G'.repeat(56) }), read(refused('budget')))).toBe('');
  });
  test('🔴 shown on the panel, the contract page and as "paused" in the list', () => {
    const r = rowFor(on(), NOW);
    const jobs = read(refused('budget'));
    expect(panelHtml(r, 'overview', jobs)).toContain('Autopilot is paused');
    expect(contractPageHtml(r, jobs, NOW)).toContain('Autopilot is paused');
    expect(listHtml([r], undefined, { jobs })).toContain('paused');
    expect(listHtml([r], undefined, { jobs: read() })).not.toContain('paused');
    expect(panelHtml(r, 'overview', read())).not.toContain('Autopilot is paused');
  });
});
