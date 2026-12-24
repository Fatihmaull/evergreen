/**
 * Parts of Rakha's revamp (#697) taken into revamp-dashboard with DES's fixes
 * (spec: design/revamp/merge-rakha-spec-2026-11-29.md).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { NAV } from '../src/chrome.mjs';
import { contractPageHtml } from '../src/lib/contract-view';
import { readingOf } from '../src/lib/decay-view';
import { approxDateShort } from '../src/lib/format';
import { GLOSSARY, glossaryPageHtml } from '../src/lib/glossary';
import {
  panelHtml,
  setupStates,
  setupStepsHtml,
  type AllowanceFact,
} from '../src/lib/overview-view';
import { signedOutHtml } from '../src/lib/signed-out';
import { rowFor } from '../src/lib/watchlist-view';
import { A, item } from './fixtures/watchlist-example';

const NOW = new Date('2026-10-19T12:00:00Z');
const W = 'G'.repeat(56);
const LIVE: AllowanceFact = {
  kind: 'live',
  wallet: W,
  amountStroops: 1n,
  liveUntilLedger: 2,
  observedAtLedger: 1,
};

describe('setup list', () => {
  test('🔴 gone once all four steps are done', () => {
    expect(setupStepsHtml({ contracts: 2, allowance: LIVE, autopilotOn: 1 })).toBe('');
  });
  test('🔴 never Done after a step that is still Now', () => {
    const kinds: AllowanceFact[] = [
      { kind: 'reading' },
      { kind: 'no-wallet' },
      { kind: 'unread' },
      { kind: 'none', wallet: W },
      LIVE,
    ];
    for (const contracts of [0, 1])
      for (const allowance of kinds)
        for (const autopilotOn of [0, 1]) {
          const s = setupStates({ contracts, allowance, autopilotOn });
          for (let i = 1; i < s.length; i++)
            if (s[i] === 'done') expect(s.slice(0, i)).not.toContain('now');
          expect(s.filter((x) => x === 'now').length).toBeLessThanOrEqual(1);
        }
  });
  test('🔴 an unread allowance is "undetermined", never Now or Done', () => {
    const s = setupStates({ contracts: 1, allowance: { kind: 'unread' }, autopilotOn: 0 });
    expect(s[2]).toBe('undetermined');
    const html = setupStepsHtml({ contracts: 1, allowance: { kind: 'unread' }, autopilotOn: 0 });
    expect(html).toContain('undetermined');
    expect(html).not.toContain('Continue');
  });
  test('only the current step carries Continue', () => {
    const html = setupStepsHtml({ contracts: 1, allowance: LIVE, autopilotOn: 0 });
    expect(html).toContain('Set up · 3 of 4');
    expect(html.match(/Continue/g)).toHaveLength(1);
    expect(html).toContain('href="/dashboard/allowance/">Continue');
  });
  test('no allowance yet: allowance is Now, autopilot waits', () => {
    expect(
      setupStates({ contracts: 1, allowance: { kind: 'none', wallet: W }, autopilotOn: 1 }),
    ).toEqual(['done', 'done', 'now', 'waiting']);
  });
  test('a finished account does not flash the list while the allowance is read', () => {
    expect(setupStepsHtml({ contracts: 1, allowance: { kind: 'reading' }, autopilotOn: 1 })).toBe(
      '',
    );
  });
});

describe('contract page', () => {
  const r = rowFor(item(A, { label: 'payments-v2' }), NOW);
  const html = contractPageHtml(r, { kind: 'unread' }, NOW);
  test('🔴 one end date: the headline and the Ends fact use the same estimate', () => {
    const ends = approxDateShort(readingOf(r, NOW)!.ends);
    const dates = [...html.matchAll(/~[A-Z][a-z]{2} \d{1,2}, \d{4}/g)].map((m) => m[0]);
    expect(dates.length).toBeGreaterThan(0);
    expect(html).toContain(ends);
    expect(
      new Set(dates.filter((d) => html.includes(`ends ${d}`) || html.includes(`· ${d}`))),
    ).toEqual(new Set([ends]));
  });
  test('a page, not a pasted panel: no Close, Rename beside the name, two columns', () => {
    expect(html).not.toContain('data-panel-close');
    expect(html).toContain('data-rename=');
    expect(html).toContain('ct-cols');
    expect(html).not.toContain('Words used here');
  });
  test('"Last runs" sits directly above its rows', () => {
    expect(html).toMatch(/<p class="panel-h">Last runs<\/p>\s*<p class="note unavailable">/);
  });
});

describe('side panels link the contract page', () => {
  const r = rowFor(item(A), NOW);
  test.each(['overview', 'contracts'] as const)('%s: "Open page →" beside the chip', (page) => {
    const html = panelHtml(r, page);
    expect(html).toMatch(
      /<p class="panel-state"><span class="chip[^"]*"><span class="shape"><\/span>[^<]*<\/span><a [^>]*href="\/dashboard\/contract\/\?c=C/,
    );
    expect(html).toContain('Open page →');
  });
});

describe('sidebar and glossary', () => {
  test('🔴 the sidebar keeps its groups; Tools is a plain group', () => {
    expect(NAV.map((g) => g.section)).toEqual(['', 'Tools', 'Settings', 'Learn']);
    expect(NAV[1]!.items.map((i) => i.label)).toEqual([
      'Scanner',
      'Watchtower',
      'Blast radius',
      'TTL decay',
    ]);
    expect(NAV[2]!.items.map((i) => i.label)).toEqual(['Alerts', 'Account']);
    expect(NAV[3]!.items.map((i) => i.label)).toEqual(['Documentation', 'Learn Stellar']);
    const chrome = readFileSync(new URL('../src/chrome.mjs', import.meta.url), 'utf8');
    expect(chrome).not.toContain('<details');
    expect(chrome).not.toContain('glossary');
  });
  test('🔴 the glossary page has one heading per term', () => {
    const page = glossaryPageHtml();
    for (const word of Object.keys(GLOSSARY)) expect(page).toContain(`>${word}</h2>`);
    expect(page.match(/<h2/g)).toHaveLength(Object.keys(GLOSSARY).length);
  });
});

describe('signed-out views', () => {
  test('🔴 a sentence and the scan box, never a figure', () => {
    const html = signedOutHtml('contracts');
    expect(html).toContain('Sign in to see your contracts.');
    expect(html).toContain('action="/dashboard/scanner/"');
    expect(html).not.toContain('next-figure');
    expect(html).not.toContain('—');
  });
});

describe('one end date everywhere (DES, 2026-11-29)', () => {
  // A reading taken on 2026-10-19, looked at 41 days later.
  const later = new Date('2026-11-29T12:00:00Z');
  const r = rowFor(item(A, { label: 'payments-v2' }), later);
  test('🔴 the list and side panel count ledgers left from the reading, not from now', () => {
    const chart = readingOf(r, later)!.ends;
    expect(r.binding.state === 'live' && r.binding.endsAt?.getTime()).toBe(chart.getTime());
    const date = approxDateShort(chart);
    expect(panelHtml(r, 'contracts')).toContain(date);
    expect(contractPageHtml(r, { kind: 'unread' }, later)).toContain(date);
  });
  test('the contract page chart label does not repeat the name', () => {
    const html = contractPageHtml(r, { kind: 'unread' }, later);
    expect(html).toContain('<p class="label" id="sel-h">binds on ');
  });
});
