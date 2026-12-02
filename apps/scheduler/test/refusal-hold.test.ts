import { describe, expect, it } from 'vitest';
import {
  BUDGET_RECHECK_MS,
  CHAIN_REFUSAL_RETRY_MS,
  holdAfterRefusal,
  type LastAutopilotJob,
} from '../src/refusal-hold.js';

const G = `G${'A'.repeat(55)}`;
const NOW = 1_800_000_000_000;
const item = { payerAccount: G, perJobMaxStroops: 500_000n, per30dRemainingStroops: 30_000_000n };
const MARGIN = 100_000n;
const refused = (over: Partial<LastAutopilotJob>): LastAutopilotJob => ({
  status: 'preflight-failed',
  payerAccount: G,
  reason: 'budget',
  rentStroops: 377_364n, // 2026-12-01 18:30: 377,364 + 25,000 + 100,000 = 502,364 > 500,000
  createdMs: NOW - 15 * 60 * 1000,
  ...over,
});

describe('holdAfterRefusal', () => {
  it('runs when there is no earlier job, or it was not refused', () => {
    expect(holdAfterRefusal(undefined, item, MARGIN, NOW)).toBe('run');
    expect(holdAfterRefusal(refused({ status: 'extended' }), item, MARGIN, NOW)).toBe('run');
  });

  it('holds a budget refusal while its own estimate is still over the per-job cap', () => {
    expect(holdAfterRefusal(refused({}), item, MARGIN, NOW)).toBe('held-budget');
  });

  it('releases it on the next tick once the cap is raised (0.2 XLM)', () => {
    expect(
      holdAfterRefusal(refused({}), { ...item, perJobMaxStroops: 2_000_000n }, MARGIN, NOW),
    ).toBe('run');
  });

  it('holds when the estimate is over what is left of the 30-day budget', () => {
    const tight = { ...item, perJobMaxStroops: 2_000_000n, per30dRemainingStroops: 400_000n };
    expect(holdAfterRefusal(refused({}), tight, MARGIN, NOW)).toBe('held-budget');
  });

  it('re-runs a budget hold after BUDGET_RECHECK_MS so the estimate stays current', () => {
    const old = refused({ createdMs: NOW - BUDGET_RECHECK_MS });
    expect(holdAfterRefusal(old, item, MARGIN, NOW)).toBe('run');
  });

  it('retries allowance- and balance-short once per CHAIN_REFUSAL_RETRY_MS', () => {
    for (const reason of ['allowance-short', 'balance-short']) {
      expect(holdAfterRefusal(refused({ reason }), item, MARGIN, NOW)).toBe('held-chain');
      const old = refused({ reason, createdMs: NOW - CHAIN_REFUSAL_RETRY_MS });
      expect(holdAfterRefusal(old, item, MARGIN, NOW)).toBe('run');
    }
  });

  it('never holds a new payer, an engine-side refusal, or a job with no recorded reason', () => {
    expect(
      holdAfterRefusal(refused({ payerAccount: `G${'B'.repeat(55)}` }), item, MARGIN, NOW),
    ).toBe('run');
    for (const reason of ['simulation-failed', 'margin-unset', undefined])
      expect(holdAfterRefusal(refused({ reason }), item, MARGIN, NOW)).toBe('run');
  });

  it('runs when the margin or the refused rent is unknown, or the clock went backwards', () => {
    expect(holdAfterRefusal(refused({}), item, undefined, NOW)).toBe('run');
    expect(holdAfterRefusal(refused({ rentStroops: undefined }), item, MARGIN, NOW)).toBe('run');
    expect(holdAfterRefusal(refused({ createdMs: NOW + 60_000 }), item, MARGIN, NOW)).toBe('run');
  });
});
