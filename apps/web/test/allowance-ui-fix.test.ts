/**
 * /dashboard/allowance/ fix (fatih's note and the DES spec, 2026-11-28): blocking
 * messages are prompts with one action, a contract can be added by ID and
 * priced like a watchlist row, and a grey Sign button says why.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import {
  NO_ROWS_PROMPT,
  addedRow,
  capContracts,
  capRowsHtml,
  groupDigits,
  manualRentStroops,
  promptHtml,
  rowRentHtml,
  rowUsable,
} from '../src/lib/allowance-candidates';
import {
  capLastsHtml,
  capLiveHtml,
  capWithHeadroom,
  costWarningHtml,
  defaultBudget,
  per30CoverageText,
  per30Short,
  signBlockHtml,
  spentHtml,
  staleSettingsProblem,
  stepExtends,
} from '../src/lib/allowance-review';

const ID = 'C' + 'A'.repeat(55);
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

describe('prompts', () => {
  test('🔴 the empty state is a prompt that leads to adding a contract by ID', () => {
    expect(capRowsHtml([])).toBe(NO_ROWS_PROMPT);
    expect(NO_ROWS_PROMPT).toContain('class="prompt"');
    expect(NO_ROWS_PROMPT).toContain('data-open-add');
    expect(NO_ROWS_PROMPT).not.toContain('muted');
  });
  test('a prompt escapes its text and carries at most the one action given', () => {
    expect(promptHtml('<b>')).toContain('&lt;b&gt;');
    expect(promptHtml('x')).not.toContain('prompt-action');
  });
  test('🔴 the page has no stroops textarea any more', () => {
    const page = readFileSync(`${ROOT}apps/web/src/pages/allowance.mjs`, 'utf8');
    expect(page).not.toContain('<textarea');
    expect(page).not.toContain('Enter rent by hand');
    expect(page).toContain('Add a contract that is not on your watchlist');
    expect(page).toContain('The cap pays for this many extends of each chosen contract.');
    // fatih typed 3 meaning 3 XLM into this field: it is a stepper with its unit, not a box.
    expect(page).toContain('<input id="hosted-actions" type="hidden"');
    expect(page).toContain('2 extends</output>');
  });
});

describe('a contract added by ID', () => {
  test('🔴 is checked and priced like a watchlist row', () => {
    const row = addedRow(ID);
    expect(row.checked).toBe(true);
    expect(row.added).toBe(true);
    const priced = { ...row, rent: { kind: 'ok', stroops: 224_272n, atLedger: 1 } } as const;
    expect(capContracts([priced], 2n)).toEqual([
      { simulatedRentStroops: 224_272n, hostedActions: 2n },
    ]);
    const html = capRowsHtml([priced]);
    expect(html).toContain('data-cap-remove="0"');
    expect(html).toContain('not on your watchlist');
  });
  test('🔴 only a failed simulation asks for stroops, and a typed figure counts', () => {
    const failed = { ...addedRow(ID), rent: { kind: 'failed' } } as const;
    expect(rowRentHtml(failed)).toContain('data-cap-manual');
    expect(rowRentHtml(failed)).toContain('stroops');
    expect(rowUsable(failed)).toBe(false);
    const typed = { ...failed, manualText: '224,272' };
    expect(manualRentStroops(typed)).toBe(224_272n);
    expect(rowUsable(typed)).toBe(true);
    expect(capContracts([typed], 1n)).toHaveLength(1);
    expect(rowRentHtml({ ...failed, manualText: 'abc' })).toContain('data-cap-manual-error');
    const simulated = { ...addedRow(ID), rent: { kind: 'ok', stroops: 1n, atLedger: 1 } } as const;
    expect(rowRentHtml(simulated)).not.toContain('data-cap-manual');
  });
  test('thousands separators while typing', () => {
    expect(groupDigits('1234567')).toBe('1,234,567');
    expect(groupDigits('12a')).toBe('12a');
  });
});

describe('why Sign is grey', () => {
  const all = {
    spenderSet: true,
    marginSet: true,
    connected: true,
    read: true,
    linked: true,
    capNamed: true,
    simulating: false,
  };
  test('🔴 the first missing thing, with its fix', () => {
    expect(signBlockHtml({ ...all, connected: false, capNamed: false })).toContain('data-connect');
    expect(signBlockHtml({ ...all, capNamed: false })).toContain('data-goto-step2');
    expect(signBlockHtml({ ...all, capNamed: false })).toContain('class="prompt"');
    expect(signBlockHtml({ ...all, linked: false })).toContain('href="/login/"');
  });
  test('reading rent is a plain line, and nothing missing says nothing', () => {
    const wait = signBlockHtml({ ...all, capNamed: false, simulating: true });
    expect(wait).toContain('Reading rent');
    expect(wait).not.toContain('class="prompt"');
    expect(signBlockHtml(all)).toBe('');
  });
});

test('🔴 the live cap is computed from the rows: one added row at 274,921, 2 extends', () => {
  const row = { ...addedRow(ID), rent: { kind: 'ok', stroops: 274_921n, atLedger: 1 } } as const;
  const cap = capWithHeadroom(capContracts([row], 2n), 100_000n);
  // 2 × (274,921 × 1.25 = 343,652 rent + 25,000 fee + 100,000 margin) = 937,304: the same
  // per-extend figure the per-job budget is sized from (DES, 28 Nov).
  expect(cap.amountStroops).toBe(937_304n);
  expect(capLiveHtml(cap)).toContain('Cap 0.0937304 XLM');
  expect(capLiveHtml(cap)).toContain('937,304 stroops');
  expect(capLiveHtml(cap)).toContain('25% headroom');
  expect(capLiveHtml(undefined)).toContain('No cap yet');
  expect(capLiveHtml(undefined)).not.toContain('cap-live-xlm');
});

describe('30-day spend and how long the cap lasts (CEF and fatih, 28 Nov)', () => {
  test('🔴 per 30 days defaults to the spend plus a month at this cadence', () => {
    // fatih: 274,921 rent → 500,000 per extend; every 10,000 ledgers → 52 extends; spent 13,390,160.
    // Per job since 2 Dec (CEF): 399,921 + 500,000, up to 900,000.
    const b = defaultBudget(274_921n, 2n, 100_000n, 1_000_000n, {
      gapLedgers: 10_000,
      spent30Stroops: 13_390_160n,
    })!;
    expect(b.perJobMaxStroops).toBe(900_000n);
    expect(b.per30DaysMaxStroops).toBe(39_400_000n);
    // Spend unknown: a month of extends alone, never "spend 0" said aloud.
    const unknown = defaultBudget(274_921n, 2n, 100_000n, 1_000_000n, {
      gapLedgers: 10_000,
      spent30Stroops: undefined,
    })!;
    expect(unknown.per30DaysMaxStroops).toBe(26_000_000n);
  });
  test('🔴 a budget at or below what was spent is a prompt, and blocks', () => {
    // 0.48 XLM against 1.34 XLM spent.
    const html = spentHtml(4_800_000n, 500_000n, 13_390_160n, 0);
    expect(html).toContain('class="prompt"');
    expect(html).toContain('1.3390160 XLM spent in the last 30 days');
    expect(html).toContain('data-auto-use-suggested-30="0"');
    expect(per30Short(4_800_000n, 500_000n, 13_390_160n)).toBe(true);
    expect(per30Short(40_000_000n, 500_000n, 13_390_160n)).toBe(false);
    expect(per30Short(1n, 500_000n, undefined)).toBe(false);
    expect(spentHtml(1n, 1n, undefined, 0)).toContain('not known here');
    expect(spentHtml(40_000_000n, 500_000n, 13_390_160n, 0)).not.toContain('class="prompt"');
  });
  test('the cadence line counts only what is left after the spend', () => {
    expect(per30CoverageText(40_000_000n, 500_000n, 10_000, 20_000, 13_390_160n)).toContain(
      'Covers 30 days',
    );
    expect(per30CoverageText(14_390_160n, 500_000n, 10_000, 20_000, 13_390_160n)).toContain(
      '2 of about 52 extends',
    );
  });
  test('🔴 the cap says how long it lasts, flagged under 30 days', () => {
    const rows = [{ thresholdLedgers: 10_000, extendToLedgers: 20_000 }];
    // 10 extends × 10,000 ledgers × 5 s ≈ 5.8 days.
    expect(capLastsHtml(rows, 10n)).toContain('about 5.8 days');
    expect(capLastsHtml(rows, 10n)).toContain('runs out within 30 days');
    expect(capLastsHtml(rows, 60n)).not.toContain('runs out');
    expect(capLastsHtml([], 10n)).toBe('');
  });
});

test('🔴 the stepper reaches 30 and up to 100 (fatih, 28 Nov: 10 was the max)', () => {
  let n = 2;
  let clicks = 0;
  while (n < 30) {
    n = stepExtends(n, 1);
    clicks += 1;
  }
  expect(n).toBe(30);
  expect(clicks).toBe(12);
  expect(stepExtends(100, 1)).toBe(100);
  expect(stepExtends(15, -1)).toBe(10);
  expect(stepExtends(10, -1)).toBe(9);
  expect(stepExtends(1, -1)).toBe(1);
});

test('🔴 Turn on refuses a row whose Extend to changed after its budgets were set (CEF, 28 Nov)', () => {
  const sent = { thresholdLedgers: 3_100_000, extendToLedgers: 5_000_000 };
  const ok = { thresholdLedgers: 3_100_000, extendToLedgers: 5_000_000, rent: { kind: 'ok' } };
  expect(staleSettingsProblem(ok, sent)).toBe(false);
  expect(staleSettingsProblem({ ...ok, extendToLedgers: 3_110_000 }, sent)).toBe(true);
  expect(staleSettingsProblem({ ...ok, rent: { kind: 'simulating' } }, sent)).toBe(true);
  expect(staleSettingsProblem(undefined, sent)).toBe(true);
});

test('🔴 a row whose one extend costs more than the allowance says so (fatih, 28 Nov)', () => {
  // About 4.7 XLM an extend against a 0.48 XLM allowance.
  const html = costWarningHtml(47_000_000n, 100_000n, 4_800_000n);
  expect(html).toContain('class="prompt"');
  expect(html).toContain('more than your allowance of 0.4800000 XLM');
  expect(costWarningHtml(274_921n, 100_000n, 4_800_000n)).toBe('');
  expect(costWarningHtml(47_000_000n, 100_000n, undefined)).toBe('');
  const row = { ...addedRow(ID), rent: { kind: 'ok', stroops: 274_921n, atLedger: 1 } } as const;
  expect(rowRentHtml(row)).toMatch(/0\.0274921 XLM[\s\S]*274,921 stroops/);
});
