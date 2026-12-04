/**
 * refusalDetail names the cap a `budget` refusal hit (engine order: Per job, then what is left of
 * Per 30 days), judged against the caps when the email is built.
 */
import { describe, expect, it } from 'vitest';
import {
  budgetLimitHit,
  refusalDetail,
  refusalFromRow,
  type Refusal,
} from '../src/alerts/refusal-alert.js';

const base: Refusal = {
  userId: 'u',
  contractId: `C${'A'.repeat(55)}`,
  email: 'a@example.invalid',
  jobId: 'j',
  reason: 'budget',
  anchor: 'none',
  perJobMaxStroops: 1_900_000n,
  per30dMaxStroops: 80_000_000n,
  spent30dStroops: 0n,
  // 194,135 + 25,000 + 100,000 = 319,135 stroops (CANZ, 2026-12-03).
  rentStroops: 194_135n,
};
const MARGIN = 100_000n;

describe('refusalDetail for a budget refusal', () => {
  it('Per job too low: says so and names the amount', () => {
    const r = { ...base, perJobMaxStroops: 300_000n };
    expect(budgetLimitHit(r, 319_135n)).toBe('per-job');
    const t = refusalDetail(r, MARGIN);
    expect(t).toContain('needs 0.0319135 XLM');
    expect(t).toContain('Raise Per job to at least 0.0319135 XLM');
    expect(t).not.toContain('Per 30 days');
  });

  it('Per 30 days used up: says Per 30 days, not Per job', () => {
    const r = { ...base, per30dMaxStroops: 5_000_000n, spent30dStroops: 4_900_000n };
    expect(budgetLimitHit(r, 319_135n)).toBe('per-30d');
    const t = refusalDetail(r, MARGIN);
    expect(t).toContain('Raise Per 30 days');
    expect(t).toContain('0.01 XLM of it is left');
    expect(t).not.toContain('Raise Per job');
  });

  it('spent above the cap reads as nothing left', () => {
    const r = { ...base, per30dMaxStroops: 1_000_000n, spent30dStroops: 1_200_000n };
    expect(refusalDetail(r, MARGIN)).toContain('0 XLM of it is left');
  });

  it('a negative spend counts as 0, like the engine (Q-04)', () => {
    // More refunded than pulled in the window must not leave more than the cap.
    const r = { ...base, per30dMaxStroops: 300_000n, spent30dStroops: -500_000n };
    expect(budgetLimitHit(r, 319_135n)).toBe('per-30d');
    expect(refusalDetail(r, MARGIN)).toContain('0.03 XLM of it is left');
  });

  it('an unknown spend (a pull row missing) does not claim the limits cover it (Q-03)', () => {
    const r = { ...base, spent30dStroops: undefined };
    expect(budgetLimitHit(r, 319_135n)).toBe('unknown');
    expect(refusalDetail(r, MARGIN)).not.toContain('now cover it');
  });

  it('refusalFromRow reads the spend as unknown when a pull row is missing', () => {
    const row = {
      user_id: 'u',
      contract_id: base.contractId,
      email: 'a@example.invalid',
      job_id: 'j',
      reason: 'budget',
      anchor: 'none',
      per_job: '1900000',
      per_30d: '80000000',
      rent: '194135',
    };
    expect(
      refusalFromRow({ ...row, spent_30d: '0', missing_pull: '1' })?.spent30dStroops,
    ).toBeUndefined();
    expect(refusalFromRow({ ...row, spent_30d: '-5', missing_pull: '0' })?.spent30dStroops).toBe(
      -5n,
    );
  });

  it('caps raised since the refusal: no instruction to raise anything', () => {
    expect(budgetLimitHit(base, 319_135n)).toBe('covered-now');
    const t = refusalDetail(base, MARGIN);
    expect(t).toContain('now cover it');
    expect(t).not.toContain('Raise');
  });

  it('a cap reached exactly is within budget (engine allows <=)', () => {
    expect(budgetLimitHit({ ...base, perJobMaxStroops: 319_135n }, 319_135n)).toBe('covered-now');
  });

  it('no margin or no rent: names both limits, claims no amount', () => {
    const t = refusalDetail(base, undefined);
    expect(t).toContain('Per job');
    expect(t).toContain('Per 30 days');
    expect(t).not.toMatch(/\d XLM/);
    expect(
      refusalDetail({ ...base, spent30dStroops: undefined, perJobMaxStroops: 1n }, MARGIN),
    ).toContain('Raise Per job');
  });
});
