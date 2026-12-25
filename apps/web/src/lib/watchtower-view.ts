/**
 * The Watchtower: the mainnet contracts a large share of Stellar DeFi depends
 * on (core's `WATCHTOWER_CONTRACTS`), one line each with the entry that ends
 * first, as a table or grouped by protocol (fatih, 24 Dec 2026: page A's list
 * and CTAs, page B's per-protocol cards, a switch between the two, and the
 * Contracts side panel on click).
 *
 * Pure HTML from a `ScanResult`, so the page, the snapshot script and the
 * tests render the same thing. Read-only: nothing here signs or submits, and
 * Evergreen extends none of these contracts.
 */
import {
  WATCHTOWER_CONTRACTS,
  type WatchtowerContract,
  type WatchtowerProtocol,
} from '../../../../packages/core/src/index';
import { report, type ScanResult } from './evergreen';
import { bindingEntry, entryView, type EntryView } from './view';
import { approxDate, approxDateShort, esc, formatCount, short } from './format';

const DAY_MS = 86_400_000;
const NAMES: ReadonlyMap<string, string> = new Map(WATCHTOWER_CONTRACTS.map((c) => [c.id, c.name]));
/** The page's own "soon" line, a time window rather than core's health thresholds. */
export const SOON_DAYS = 30;

export interface WtEntry {
  readonly key: string;
  readonly kind: string;
  readonly view: EntryView;
  readonly health: 'healthy' | 'warning' | 'critical' | 'unknown';
  /** Other watched contracts that read this same entry (shared Wasm). */
  readonly sharedWith: readonly string[];
}

export interface WtRow {
  readonly contract: WatchtowerContract;
  /** Soonest first: expired, then live by end ledger, then unread. */
  readonly entries: readonly WtEntry[];
  /** The entry that ends first, when any came back. */
  readonly binding: WtEntry | undefined;
  readonly observedAtLedger: number | undefined;
}

/** One line of the landing board: plain values, so the build can render it without core. */
export interface BoardLine {
  readonly id: string;
  readonly name: string;
  readonly protocol: WatchtowerProtocol;
  readonly kind: string;
  readonly state: 'live' | 'expired' | 'unread';
  readonly remainingLedgers?: number;
  readonly endsAt?: string;
  readonly observedAtLedger?: number;
}

const order = (v: EntryView): number =>
  v.state === 'expired' ? -1 : v.state === 'live' ? v.endsAtLedger : Number.MAX_SAFE_INTEGER;

export function rowsFromScan(
  result: ScanResult,
  now = new Date(),
  contracts: readonly WatchtowerContract[] = WATCHTOWER_CONTRACTS,
): WtRow[] {
  const rep = report(result);
  return contracts.map((contract) => {
    const mine = rep.entries.filter((e) => e.entry.contracts.includes(contract.id));
    const bound = bindingEntry(mine, now);
    const entries = mine
      .map((e) => ({
        key: e.key,
        kind: e.entry.kind,
        view: entryView(e, now),
        health: e.assessment.health,
        sharedWith: e.entry.contracts.filter((id) => id !== contract.id),
      }))
      .sort((a, b) => order(a.view) - order(b.view));
    const observed = mine.map((e) => e.entry.observedAtLedger).filter(Number.isInteger);
    return {
      contract,
      entries,
      binding: bound === undefined ? undefined : entries.find((e) => e.key === bound.key),
      observedAtLedger: observed.length > 0 ? Math.max(...observed) : undefined,
    };
  });
}

/** Rows soonest first; a contract with nothing read goes last. */
export function orderRows(rows: readonly WtRow[]): WtRow[] {
  const at = (r: WtRow): number =>
    r.binding === undefined ? Number.MAX_SAFE_INTEGER : order(r.binding.view);
  return [...rows].sort((a, b) => at(a) - at(b));
}

export function boardFromScan(result: ScanResult, now = new Date()): BoardLine[] {
  return orderRows(rowsFromScan(result, now)).map((r) => {
    const base = {
      id: r.contract.id,
      name: r.contract.name,
      protocol: r.contract.protocol,
      kind: r.binding?.kind ?? 'none',
    };
    const v = r.binding?.view;
    if (v === undefined || v.state === 'unread') return { ...base, state: 'unread' as const };
    if (v.state === 'expired')
      return { ...base, state: 'expired' as const, observedAtLedger: v.observedAtLedger };
    return {
      ...base,
      state: 'live' as const,
      remainingLedgers: v.remainingLedgers,
      ...(v.endsAt === undefined ? {} : { endsAt: v.endsAt.toISOString() }),
      observedAtLedger: v.observedAtLedger,
    };
  });
}

/** Whole days until `endsAt`, floored: "29 days" never means 29.9 rounded up. */
export function daysLeft(endsAt: Date | undefined, now = new Date()): number | undefined {
  if (endsAt === undefined) return undefined;
  return Math.max(0, Math.floor((endsAt.getTime() - now.getTime()) / DAY_MS));
}

const liveView = (r: WtRow) =>
  r.binding?.view.state === 'live'
    ? (r.binding.view as Extract<EntryView, { state: 'live' }>)
    : undefined;

export function isSoon(r: WtRow, now = new Date()): boolean {
  if (r.binding?.view.state === 'expired') return true;
  const d = daysLeft(liveView(r)?.endsAt, now);
  return d !== undefined && d < SOON_DAYS;
}

export type WtFilter = 'all' | 'soon' | `p:${WatchtowerProtocol}`;
export type WtView = 'table' | 'protocol';

export function parseFilter(raw: string | null): WtFilter {
  if (raw === 'soon') return 'soon';
  const p = raw?.startsWith('p:') ? raw.slice(2) : undefined;
  return WATCHTOWER_CONTRACTS.some((c) => c.protocol === p) ? (`p:${p}` as WtFilter) : 'all';
}

export const parseView = (raw: string | null): WtView =>
  raw === 'protocol' ? 'protocol' : 'table';

export function matches(r: WtRow, f: WtFilter, now = new Date()): boolean {
  if (f === 'all') return true;
  if (f === 'soon') return isSoon(r, now);
  return r.contract.protocol === f.slice(2);
}

export function protocolsOf(rows: readonly WtRow[]): WatchtowerProtocol[] {
  return [...new Set(rows.map((r) => r.contract.protocol))];
}

function chip(e: WtEntry | undefined): string {
  if (e === undefined || e.view.state === 'unread')
    return '<span class="chip undetermined"><span class="shape"></span>undetermined</span>';
  if (e.view.state === 'expired')
    return `<span class="chip expired"><span class="shape"></span>${esc(e.view.word)}</span>`;
  if (e.health === 'warning' || e.health === 'critical')
    return `<span class="chip ${e.health}"><span class="shape"></span>at risk</span>`;
  if (e.health === 'healthy')
    return '<span class="chip healthy"><span class="shape"></span>healthy</span>';
  return '<span class="chip undetermined"><span class="shape"></span>undetermined</span>';
}

const NONE = '<span class="muted">none</span>';

/** "29 days", "1 day", "under a day", or the end word. */
function daysWord(e: WtEntry | undefined, now: Date): string {
  if (e === undefined || e.view.state === 'unread') return NONE;
  if (e.view.state === 'expired') return esc(e.view.word);
  const d = daysLeft(e.view.endsAt, now);
  if (d === undefined) return NONE;
  return d === 0 ? 'under a day' : `${formatCount(d)} ${d === 1 ? 'day' : 'days'}`;
}

/** A bar against the longest runway on the page, so bars compare. Decorative: the figure beside it is the fact. */
function bar(e: WtEntry | undefined, longest: number, now: Date): string {
  const v = e?.view.state === 'live' ? e.view : undefined;
  const pct =
    v === undefined || longest <= 0
      ? 0
      : Math.max(2, Math.round((v.remainingLedgers / longest) * 100));
  const d = daysLeft(v?.endsAt, now);
  const tone =
    e?.view.state === 'expired' ? ' crit' : d !== undefined && d < SOON_DAYS ? ' warn' : '';
  return `<span class="wt-bar${tone}" aria-hidden="true"><span style="width:${pct}%"></span></span>`;
}

/** The longest live runway among every entry on the page, so all bars share one scale. */
export const longestOf = (rows: readonly WtRow[]): number =>
  Math.max(
    0,
    ...rows.flatMap((r) =>
      r.entries.map((e) => (e.view.state === 'live' ? e.view.remainingLedgers : 0)),
    ),
  );

export function statsHtml(rows: readonly WtRow[], now = new Date()): string {
  const read = rows.filter((r) => r.binding !== undefined);
  const first = orderRows(read)[0];
  const soon = rows.filter((r) => isSoon(r, now)).length;
  const archived = rows.filter((r) => r.binding?.view.state === 'expired').length;
  const stat = (label: string, figure: string, caption: string, tone = '') =>
    `<div class="stat"><p class="stat-label">${label}</p><p class="stat-figure${tone}">${figure}</p><p class="stat-caption">${caption}</p></div>`;
  return `<div class="stat-strip wt-stats">${[
    stat(
      'Contracts watched',
      esc(formatCount(rows.length)),
      `${esc(formatCount(read.length))} read from mainnet`,
    ),
    stat(
      'Next to end',
      first === undefined ? '—' : daysWord(first.binding, now),
      first === undefined
        ? 'nothing read yet'
        : `${esc(first.contract.name)} · ${esc(first.binding?.kind ?? '')}`,
    ),
    stat(
      `Under ${SOON_DAYS} days`,
      esc(formatCount(soon)),
      archived > 0 ? `${esc(formatCount(archived))} already archived` : 'none archived',
      soon > 0 ? ' warning' : '',
    ),
  ].join('')}</div>`;
}

export function viewSwitchHtml(view: WtView): string {
  const pill = (v: WtView, label: string) =>
    `<a class="filter${v === view ? ' active' : ''}" href="?view=${v}" data-wt-view="${v}"${v === view ? ' aria-current="true"' : ''}>${label}</a>`;
  return `${pill('table', 'View as table')}${pill('protocol', 'View by protocol')}`;
}

export function filtersHtml(rows: readonly WtRow[], active: WtFilter, now = new Date()): string {
  const pills: [WtFilter, string][] = [
    ['all', 'All'],
    ['soon', `Under ${SOON_DAYS} days`],
    ...protocolsOf(rows).map((p): [WtFilter, string] => [`p:${p}`, p]),
  ];
  return pills
    .map(([f, label]) => {
      const n = rows.filter((r) => matches(r, f, now)).length;
      const on = f === active;
      return `<a class="filter${on ? ' active' : ''}" href="?f=${encodeURIComponent(f)}" data-wt-filter="${esc(f)}"${on ? ' aria-current="true"' : ''}>${esc(label)} <span class="mono">${formatCount(n)}</span></a>`;
    })
    .join('');
}

export function tableHtml(rows: readonly WtRow[], openId?: string, now = new Date()): string {
  const longest = longestOf(rows);
  const body = orderRows(rows)
    .map((r) => {
      const b = r.binding;
      const live = liveView(r);
      const id = esc(r.contract.id);
      return `<tr data-open="${id}" tabindex="0"${r.contract.id === openId ? ' class="open" aria-current="true"' : ''}>
        <td><div class="name"><span>${esc(r.contract.name)}</span><span class="id">${esc(r.contract.protocol)} · ${esc(short(r.contract.id, 4, 4))}</span></div></td>
        <td>${chip(b)}</td>
        <td class="hide-m">${b === undefined ? NONE : esc(b.kind)}</td>
        <td class="num mono">${live === undefined ? NONE : esc(formatCount(live.remainingLedgers))}</td>
        <td class="hide-m"><span class="wt-runway">${bar(b, longest, now)}<span>${daysWord(b, now)}</span></span></td>
        <td class="hide-m">${live === undefined ? NONE : esc(approxDateShort(live.endsAt))}</td>
      </tr>`;
    })
    .join('');
  return `<table class="list">
      <thead><tr><th scope="col">Contract</th><th scope="col">State</th><th scope="col" class="hide-m">Ends first</th><th scope="col" class="num">Ledgers left</th><th scope="col" class="hide-m">Runway</th><th scope="col" class="hide-m">Ends (est.)</th></tr></thead>
      <tbody>${body}</tbody>
    </table>`;
}

function entryLine(e: WtEntry, longest: number, now: Date): string {
  const shared =
    e.sharedWith.length > 0
      ? ` <span class="small muted">shared with ${formatCount(e.sharedWith.length)}</span>`
      : '';
  return `<li><span class="wt-kind">${esc(e.kind)}${shared}</span>${bar(e, longest, now)}<span class="wt-days">${daysWord(e, now)}</span></li>`;
}

/** One card per protocol, ordered by the protocol's soonest entry; every entry listed. */
export function protocolCardsHtml(
  rows: readonly WtRow[],
  openId?: string,
  now = new Date(),
): string {
  const longest = longestOf(rows);
  const ordered = orderRows(rows);
  return `<div class="wt-cards">${protocolsOf(ordered)
    .map((p) => {
      const mine = ordered.filter((r) => r.contract.protocol === p);
      const source = mine[0]?.contract.source ?? '';
      const first = mine.find((r) => r.binding !== undefined);
      return `<section class="card card-pad wt-card" aria-label="${esc(p)}">
        <div class="wt-card-head"><h2>${esc(p)}</h2><span class="small muted">next in ${daysWord(first?.binding, now)}</span></div>
        ${mine
          .map(
            (
              r,
            ) => `<div class="wt-contract${r.contract.id === openId ? ' open' : ''}" data-open="${esc(r.contract.id)}" tabindex="0" role="button" aria-label="${esc(r.contract.name)}: details"${r.contract.id === openId ? ' aria-current="true"' : ''}>
          <div class="name"><span>${esc(r.contract.name)}</span><span class="id">${esc(short(r.contract.id, 4, 4))}</span><span class="small muted">${esc(r.contract.role)}</span></div>
          ${r.entries.length === 0 ? '<p class="small muted">No entry came back from this read.</p>' : `<ul class="wt-entries">${r.entries.map((e) => entryLine(e, longest, now)).join('')}</ul>`}
        </div>`,
          )
          .join('')}
        <p class="small"><a href="${esc(source)}" rel="noopener" target="_blank">Where these IDs come from</a></p>
      </section>`;
    })
    .join('')}</div>`;
}

const kv = (pairs: readonly (readonly [string, string])[]): string =>
  `<dl class="kv">${pairs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

/** The side panel, in the Contracts panel's shape: name, state, facts, entries, actions. */
export function panelHtml(
  r: WtRow,
  now = new Date(),
  longest = longestOf([r]),
  names: ReadonlyMap<string, string> = NAMES,
): string {
  const b = r.binding;
  const facts: [string, string][] = [
    ['Protocol', esc(r.contract.protocol)],
    ['Role', esc(r.contract.role)],
  ];
  if (b === undefined) facts.push(['Ends first', 'No entry came back from this read']);
  else if (b.view.state === 'expired') {
    facts.push(['Ends first', esc(b.kind)]);
    facts.push(['State', `${esc(b.view.word)}: it must be restored before it can be extended`]);
  } else if (b.view.state === 'live') {
    facts.push(['Ends first', esc(b.kind)]);
    facts.push([
      'Ledgers left',
      `<span class="mono">${esc(formatCount(b.view.remainingLedgers))}</span>`,
    ]);
    facts.push([
      'Ends',
      `ledger <span class="mono">${esc(formatCount(b.view.endsAtLedger))}</span> · ${esc(approxDate(b.view.endsAt))}`,
    ]);
  }
  if (r.observedAtLedger !== undefined)
    facts.push([
      'Read at',
      `ledger <span class="mono">${esc(formatCount(r.observedAtLedger))}</span> · by this browser, from mainnet`,
    ]);
  const entries =
    r.entries.length === 0
      ? ''
      : `<div class="wt-panel-entries"><h3>Entries read</h3><ul class="wt-entries">${r.entries
          .map((e) => entryLine(e, longest, now))
          .join('')}</ul></div>`;
  const shared = r.entries.find((e) => e.sharedWith.length > 0);
  const blast = shared
    ? `<p class="note">Blast radius: its ${esc(shared.kind)} entry is also read by ${shared.sharedWith
        .map((id) => esc(names.get(id) ?? short(id, 4, 4)))
        .join(', ')}. When it ends, all of them stop together.</p>`
    : r.entries.some((e) => e.kind === 'code')
      ? '<p class="note">Blast radius: its code entry is shared by every contract built from the same Wasm. Among the contracts watched here, none shares it, and contracts outside this list cannot be seen from a scan.</p>'
      : '';
  const scan = `/dashboard/scanner/?network=mainnet&id=${encodeURIComponent(r.contract.id)}`;
  return `<div class="panel-top"><div><div class="name-line"><h2>${esc(r.contract.name)}</h2></div><p class="mono note addr">${esc(
    r.contract.id,
  )}</p></div><button class="close" type="button" data-panel-close>Close</button></div>
    <p class="panel-state">${chip(b)}<span class="net-tag">mainnet</span></p>
    ${kv(facts)}
    ${entries}
    ${blast}
    <div class="actions"><a class="pill" href="${esc(scan)}">Scan in Scanner →</a><button type="button" class="secondary" data-wt-add="${esc(r.contract.id)}">Add to my watchlist</button></div>
    <div data-wt-add-result aria-live="polite"></div>
    <p class="small muted">Evergreen holds no key for this contract and extends none of the contracts on this page. Its team renews it. <a href="${esc(r.contract.source)}" rel="noopener" target="_blank">Where this ID comes from</a>.</p>`;
}
