/**
 * /allowance/ fix (fatih's note and the DES spec, 2026-11-28): blocking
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
import { capLiveHtml, capWithHeadroom, signBlockHtml } from '../src/lib/allowance-review';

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
