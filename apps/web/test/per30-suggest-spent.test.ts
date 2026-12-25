import { describe, expect, it } from 'vitest';
import { defaultBudget, per30Short } from '../src/lib/allowance-review';

describe('per 30 days default covers one job after what was spent (25 Dec 2026)', () => {
  it("leaves fatih's mainnet Blend Pool row able to run", () => {
    // Rent 20,237,784, margin 100,000, one extend a month, 25,000 already spent.
    const spent = 25_000n;
    const b = defaultBudget(20_237_784n, 1n, 100_000n, 51_806_350n, {
      gapLedgers: 700_000 - 17_280,
      spent30Stroops: spent,
    });
    expect(b).toBeDefined();
    if (b === undefined) return;
    expect(b.per30DaysMaxStroops - spent >= b.perJobMaxStroops).toBe(true);
    expect(per30Short(b.per30DaysMaxStroops, b.perJobMaxStroops, spent)).toBe(false);
  });

  it('still rounds to 0.01 XLM and never drops below per job', () => {
    const b = defaultBudget(1_000_000n, 1n, 100_000n, 50_000_000n, {
      gapLedgers: 700_000,
      spent30Stroops: 0n,
    });
    expect(b).toBeDefined();
    if (b === undefined) return;
    expect(b.per30DaysMaxStroops % 100_000n).toBe(0n);
    expect(b.per30DaysMaxStroops >= b.perJobMaxStroops).toBe(true);
  });
});
