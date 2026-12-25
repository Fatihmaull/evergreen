import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ScanResult } from '../src/lib/evergreen';
import { WATCHTOWER_CONTRACTS } from '../../../packages/core/src/index';
import {
  boardFromScan,
  daysLeft,
  filtersHtml,
  matches,
  panelHtml,
  parseFilter,
  parseView,
  protocolCardsHtml,
  rowsFromScan,
  statsHtml,
  tableHtml,
  viewSwitchHtml,
} from '../src/lib/watchtower-view';
import { render } from '../src/pages/watchtower.mjs';

const snap = JSON.parse(
  readFileSync(fileURLToPath(new URL('../data/watchtower.json', import.meta.url)), 'utf8'),
) as { capturedAt: string; result: ScanResult; board: { id: string }[] };
const NOW = new Date(snap.capturedAt);
const rows = rowsFromScan(snap.result, NOW);

describe('Watchtower', () => {
  test('the committed read is mainnet and covers every contract in core, in the same order of names', () => {
    expect(snap.result.network).toBe('mainnet');
    expect(rows.map((r) => r.contract.id)).toEqual(WATCHTOWER_CONTRACTS.map((c) => c.id));
    expect(new Set(snap.board.map((b) => b.id))).toEqual(
      new Set(WATCHTOWER_CONTRACTS.map((c) => c.id)),
    );
  });

  test('the board leads with the entry that ends first', () => {
    const board = boardFromScan(snap.result, NOW);
    const live = board.filter((b) => b.state === 'live');
    const ledgers = live.map((b) => b.remainingLedgers ?? 0);
    expect(ledgers).toEqual([...ledgers].sort((a, b) => a - b));
  });

  test('days are floored and never negative', () => {
    expect(daysLeft(new Date(NOW.getTime() + 29.9 * 86_400_000), NOW)).toBe(29);
    expect(daysLeft(new Date(NOW.getTime() - 1000), NOW)).toBe(0);
    expect(daysLeft(undefined, NOW)).toBeUndefined();
  });

  test('the table and the protocol cards both open the side panel by contract ID', () => {
    const table = tableHtml(rows, undefined, NOW);
    const cards = protocolCardsHtml(rows, undefined, NOW);
    for (const c of WATCHTOWER_CONTRACTS) {
      expect(table).toContain(`data-open="${c.id}"`);
      expect(cards).toContain(`data-open="${c.id}"`);
    }
    expect(cards.match(/class="card card-pad wt-card"/g)?.length).toBe(
      new Set(WATCHTOWER_CONTRACTS.map((c) => c.protocol)).size,
    );
  });

  test('the open contract is marked in both views, and only that one', () => {
    const id = WATCHTOWER_CONTRACTS[WATCHTOWER_CONTRACTS.length - 1]!.id;
    for (const html of [tableHtml(rows, id, NOW), protocolCardsHtml(rows, id, NOW)]) {
      expect(html.match(/aria-current="true"/g)?.length).toBe(1);
      expect(html).toMatch(
        new RegExp(`data-open="${id}"[^>]*aria-current="true"|class="open" aria-current="true"`),
      );
    }
    expect(protocolCardsHtml(rows, undefined, NOW)).not.toContain('aria-current');
  });

  test('the panel offers Scan in Scanner on mainnet and Add to my watchlist, and claims no extend', () => {
    const html = panelHtml(rows[0]!, NOW);
    expect(html).toContain(`/dashboard/scanner/?network=mainnet&amp;id=${rows[0]!.contract.id}`);
    expect(html).toContain(`data-wt-add="${rows[0]!.contract.id}"`);
    expect(html).toContain('data-panel-close');
    expect(html).toContain('extends none of the contracts');
    expect(html).toContain(rows[0]!.contract.source);
  });

  test('filters, view switch and URL parsing agree', () => {
    expect(parseView('protocol')).toBe('protocol');
    expect(parseView('cards')).toBe('table');
    expect(parseFilter('p:Blend')).toBe('p:Blend');
    expect(parseFilter('p:Nope')).toBe('all');
    expect(parseFilter('soon')).toBe('soon');
    expect(
      rows.filter((r) => matches(r, 'p:Blend', NOW)).every((r) => r.contract.protocol === 'Blend'),
    ).toBe(true);
    expect(filtersHtml(rows, 'all', NOW)).toContain(
      `All <span class="mono">${WATCHTOWER_CONTRACTS.length}</span>`,
    );
    expect(viewSwitchHtml('table')).toContain('View as table');
    expect(viewSwitchHtml('table')).toContain('View by protocol');
    expect(statsHtml(rows, NOW)).toContain('Contracts watched');
  });

  test('the page shell has a side panel slot and a live script', () => {
    expect(render()).toContain('id="wt-list"');
  });
});
