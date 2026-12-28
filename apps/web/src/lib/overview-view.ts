/**
 * The revamped Overview (components.md § "Dashboard revamp", Fatih
 * 2026-11-24), as pure functions of the watchlist rows, so every rule the
 * spec states is testable without a browser.
 *
 * Every row goes through `rowFor` and `orderRows`, the watchlist screen's own
 * model, so the Overview can never call a contract healthy that the Contracts
 * screen would not. An undetermined contract is never shown with a figure,
 * and a value with no source yet says "not yet available", never zero.
 */
import { DAY_MS, statusHtml, when, type ApiJob } from './activity-view';
import { autopilotPause, pausedBannerHtml } from './autopilot-paused';
import { extendNowPanelHtml } from './extend-now';
import { approxDate, approxDateShort, esc, formatCount, short, stamp } from './format';
import { approxDateOfLedger } from './view';
import { allowanceHref, autopilotWritable, orderRows, type Row } from './watchlist-view';

/** Shown where a value would be when no API route serves it yet. */
export const NOT_YET_AVAILABLE = 'not yet available';

const WORD = { healthy: 'healthy', 'at-risk': 'at risk', undetermined: 'undetermined' } as const;

/** The chip for one row: archived beats at risk; at risk says how close. */
export function stateChip(r: Row): string {
  if (r.binding.state === 'expired')
    return `<span class="chip expired"><span class="shape"></span>${esc(r.binding.word)}</span>`;
  if (r.conclusion === 'at-risk') {
    const tone = r.item.lastObservation?.health === 'warning' ? 'warning' : 'critical';
    return `<span class="chip ${tone}"><span class="shape"></span>at risk</span>`;
  }
  return `<span class="chip ${r.conclusion}"><span class="shape"></span>${WORD[r.conclusion]}</span>`;
}

/**
 * A small tag for a mainnet row. Testnet is the default and gets none, so a
 * testnet-only list looks as it did. Mainnet rows are observed by the engine,
 * never scanned by this browser; autopilot and Extend now are offered on them
 * only where the API accepts mainnet (`autopilotWritable`, fase B3d).
 */
export function networkTag(item: Row['item']): string {
  return item.network === 'testnet' ? '' : `<span class="net-tag">${esc(item.network)}</span>`;
}

const nameOf = (r: Row): string => r.item.label ?? short(r.item.contractId);

/** Ledgers left after the read, only for a live binding with a determined state. */
export function ledgersLeft(r: Row): number | undefined {
  if (r.conclusion === 'undetermined' || r.binding.state !== 'live') return undefined;
  const b = r.binding;
  if (b.remainingLedgers !== undefined && Number.isInteger(b.remainingLedgers))
    return b.remainingLedgers;
  return b.observedAtLedger === undefined ? undefined : b.endsAtLedger - b.observedAtLedger;
}

/**
 * The one dominant element. Among at-risk contracts: archived first, then the
 * fewest ledgers left. With none at risk, the healthy one ending first. An
 * undetermined contract is chosen only when nothing else is determined, and
 * is then shown without a figure.
 */
export function attentionFirst(
  rows: readonly Row[],
): { readonly row: Row; readonly why: 'at-risk' | 'ends-first' | 'undetermined' } | undefined {
  const atRisk = rows.filter((r) => r.conclusion === 'at-risk');
  const archived = atRisk.find((r) => r.binding.state === 'expired');
  if (archived) return { row: archived, why: 'at-risk' };
  if (atRisk.length > 0) {
    const scored = atRisk
      .map((r) => ({ r, left: ledgersLeft(r) }))
      .sort((a, b) => (a.left ?? Infinity) - (b.left ?? Infinity));
    return { row: scored[0]!.r, why: 'at-risk' };
  }
  const healthy = rows
    .filter((r) => r.conclusion === 'healthy' && ledgersLeft(r) !== undefined)
    .sort((a, b) => ledgersLeft(a)! - ledgersLeft(b)!);
  if (healthy.length > 0) return { row: healthy[0]!, why: 'ends-first' };
  const und = rows.find((r) => r.conclusion === 'undetermined');
  return und ? { row: und, why: 'undetermined' } : undefined;
}

function actsBelow(r: Row): number | undefined {
  const a = r.item.autopilot;
  return a?.enabled === true && Number.isInteger(a.thresholdLedgers) && a.thresholdLedgers! > 0
    ? a.thresholdLedgers
    : undefined;
}

export function nextHtml(rows: readonly Row[]): string {
  const pick = attentionFirst(rows);
  if (pick === undefined) return '';
  const { row: r, why } = pick;
  const open = `<button class="secondary" type="button" data-open="${esc(r.item.contractId)}">Open</button>`;
  const label = why === 'ends-first' ? 'Ends first' : 'Needs attention first';
  const who = `<p class="label">${label}</p><p class="who">${esc(nameOf(r))}</p>`;
  if (why === 'undetermined' || r.conclusion === 'undetermined') {
    return `<div>${who}<p>${stateChip(r)}</p><p class="caption">${esc(r.why ?? 'Its expiry could not be established.')}</p></div>${open}`;
  }
  if (r.binding.state === 'expired') {
    return `<div>${who}<p><span class="next-figure ink">${esc(r.binding.word)}</span></p><p class="caption">binds on ${esc(r.binding.kind)} · restore it before it can be extended</p></div>${open}`;
  }
  const left = ledgersLeft(r);
  const caption: string[] = [];
  if (r.binding.state === 'live') {
    caption.push(`binds on ${esc(r.binding.kind)}`);
    caption.push(`ends ${esc(approxDate(r.binding.endsAt))}`);
  }
  const t = actsBelow(r);
  if (t !== undefined)
    caption.push(`autopilot acts below <span class="mono">${esc(formatCount(t))}</span>`);
  const figure =
    left === undefined
      ? stateChip(r)
      : `<span class="next-figure${why === 'ends-first' ? ' ink' : ''}">${esc(formatCount(left))}</span><span class="next-unit">ledgers left</span>`;
  return `<div>${who}<p>${figure}</p><p class="caption">${caption.join(' · ')}</p></div>${open}`;
}

/** One setup step's state. `undetermined` and `reading` are never Done or Now. */
export type SetupState = 'done' | 'now' | 'waiting' | 'undetermined' | 'reading';

const SETUP_WORD: Record<SetupState, string> = {
  done: 'Done',
  now: 'Now',
  waiting: 'Waiting',
  undetermined: 'undetermined',
  reading: 'reading…',
};

/**
 * The four setup steps, each from the one before it (Rakha's list, #697, with
 * DES's fixes of 2026-11-29). A step is never Done while a step it depends on
 * is Now, and an allowance the chain did not answer is "undetermined", never
 * Now or Done.
 */
export function setupStates(input: {
  readonly contracts: number;
  readonly allowance: AllowanceFact;
  readonly autopilotOn: number;
}): readonly [SetupState, SetupState, SetupState, SetupState] {
  const contract: SetupState = input.contracts > 0 ? 'done' : 'now';
  const a = input.allowance.kind;
  const allowance: SetupState =
    contract !== 'done'
      ? 'waiting'
      : a === 'live'
        ? 'done'
        : a === 'unread'
          ? 'undetermined'
          : a === 'reading'
            ? 'reading'
            : 'now';
  const autopilot: SetupState =
    allowance === 'done' || allowance === 'undetermined' || allowance === 'reading'
      ? input.autopilotOn > 0
        ? 'done'
        : allowance === 'done'
          ? 'now'
          : 'waiting'
      : 'waiting';
  return ['done', contract, allowance, autopilot];
}

const CHECK =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 8.3l2.3 2.2 4.7-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * "Set up · N of 4" above Needs attention first, as one compact horizontal
 * stepper (fatih, 2026-12-23): a check for a done step, a numbered pill for
 * the current one, a plain number for the rest. Empty once all four are done,
 * and while the allowance is still being read on an otherwise finished
 * account, so a set-up account never flashes the list. Only the current step
 * carries an action. Each step's state is still spoken, not only drawn.
 */
export function setupStepsHtml(input: {
  readonly contracts: number;
  readonly allowance: AllowanceFact;
  readonly autopilotOn: number;
}): string {
  const states = setupStates(input);
  const done = states.filter((st) => st === 'done').length;
  if (done === 4) return '';
  if (states[2] === 'reading' && states[3] === 'done') return '';
  const labels = ['Signed in', 'Add a contract', 'Set an allowance', 'Turn on autopilot'];
  const hrefs = ['', '#add-id', '/dashboard/allowance/', '/dashboard/allowance/'];
  const current = states.indexOf('now');
  const steps = states
    .map((st, i) => {
      const mark =
        st === 'done'
          ? CHECK
          : st === 'reading'
            ? '…'
            : st === 'undetermined'
              ? '?'
              : String(i + 1);
      const said = `<span class="visually-hidden">${SETUP_WORD[st]}: </span>`;
      const body = `<span class="step-mark" aria-hidden="true">${mark}</span>${said}<span class="step-label">${labels[i]}</span>`;
      return i === current
        ? `<li class="${st}" aria-current="step"><a class="step-pill" href="${hrefs[i]}">${body}</a></li>`
        : `<li class="${st}">${body}</li>`;
    })
    .join('');
  const action = current >= 0 ? `<a class="step-action" href="${hrefs[current]}">Continue</a>` : '';
  return `<section class="setup" aria-labelledby="setup-h">
    <div class="setup-row"><p class="setup-h" id="setup-h">Set up · ${done} of 4</p>${action}</div>
    <ol class="setup-stepper">${steps}</ol>
  </section>`;
}

/** The allowance fact: read in the browser from the chain (SAC `allowance()`). */
export type AllowanceFact =
  | { readonly kind: 'reading' }
  | { readonly kind: 'no-wallet' }
  | { readonly kind: 'unread' }
  | { readonly kind: 'none'; readonly wallet: string; readonly network?: string }
  | {
      readonly kind: 'live';
      readonly wallet: string;
      /** The network the read was taken on: the autopilot payer's row's. Absent = testnet. */
      readonly network?: string;
      readonly amountStroops: bigint;
      readonly liveUntilLedger: number;
      readonly observedAtLedger: number;
    };

const isMainnet = (network: string | undefined): boolean =>
  network !== undefined && network !== 'testnet';
const allowancePage = (network: string | undefined): string =>
  isMainnet(network)
    ? `/dashboard/allowance/?network=${encodeURIComponent(network ?? '')}`
    : '/dashboard/allowance/';
const onNet = (network: string | undefined): string =>
  isMainnet(network) ? ` on ${esc(network ?? '')}` : '';
const netTagOf = (network: string | undefined): string =>
  isMainnet(network) ? ` <span class="net-tag">${esc(network ?? '')}</span>` : '';

function allowanceCell(a: AllowanceFact, now: Date): string {
  const k = '<p class="k">Allowance left</p>';
  switch (a.kind) {
    case 'reading':
      return `${k}<p class="v unavailable">reading…</p>`;
    case 'no-wallet':
      return `${k}<p class="v"><a href="/dashboard/allowance/">Not approved</a></p><p class="s">no wallet linked yet</p>`;
    case 'unread':
      return `${k}<p class="v"><span class="chip undetermined"><span class="shape"></span>undetermined</span></p><p class="s">the chain did not answer</p>`;
    case 'none':
      return `${k}<p class="v"><a href="${allowancePage(a.network)}">Not approved</a></p><p class="s">for <span class="mono">${esc(short(a.wallet, 4, 4))}</span>${onNet(a.network)}</p>`;
    case 'live':
      return `${k}<p class="v">${esc(formatCount(a.amountStroops))}${netTagOf(a.network)}</p><p class="s">stroops · until ledger <span class="mono">${esc(
        formatCount(a.liveUntilLedger),
      )}</span> (${esc(approxDateOfLedger(a.liveUntilLedger, a.observedAtLedger, now))})</p>`;
  }
}

/**
 * What `GET /jobs` gave the Overview. `complete` is true when the read reached
 * past the 30-day edge or the end of history, so a 30-day count is a count.
 */
export type JobsFact =
  | { readonly kind: 'reading' }
  | { readonly kind: 'unread' }
  | { readonly kind: 'read'; readonly jobs: readonly ApiJob[]; readonly complete: boolean };

/** The scheduler's tick: every 15 minutes, on the quarter hour (UTC). A schedule, not a read. */
export function nextTick(now: Date): Date {
  const q = 15 * 60_000;
  return new Date(Math.floor(now.getTime() / q) * q + q);
}

const hhmm = (d: Date): string =>
  `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;

function lastThirtyCell(jobs: JobsFact, now: Date): string {
  const head = '<p class="k">Last 30 days</p>';
  if (jobs.kind === 'reading') return `${head}<p class="v note">reading…</p>`;
  if (jobs.kind === 'unread' || !jobs.complete)
    return `${head}<p class="v unavailable">${NOT_YET_AVAILABLE}</p>`;
  const since = now.getTime() - 30 * DAY_MS;
  const done = jobs.jobs.filter((j) => j.status === 'extended' && Date.parse(j.createdAt) >= since);
  const auto = done.filter((j) => j.kind === 'autopilot').length;
  return `${head}<p class="v">${esc(formatCount(done.length))}</p><p class="s">${
    done.length === 1 ? 'extend' : 'extends'
  } · ${formatCount(auto)} autopilot, ${formatCount(done.length - auto)} Extend now</p>`;
}

export function factsHtml(
  rows: readonly Row[],
  allowance: AllowanceFact,
  now = new Date(),
  jobs: JobsFact = { kind: 'unread' },
): string {
  const n = (f: (r: Row) => boolean): number => rows.filter(f).length;
  const archived = n((r) => r.binding.state === 'expired');
  const attention = n((r) => r.conclusion === 'at-risk' && r.binding.state !== 'expired');
  const und = n((r) => r.conclusion === 'undetermined');
  const on = n((r) => r.item.autopilot?.enabled === true);
  return `<div class="fact-cell"><p class="k">Watching</p><p class="v">${esc(formatCount(rows.length))}</p><p class="s">${formatCount(attention)} ${
    attention === 1 ? 'needs' : 'need'
  } attention · ${formatCount(und)} undetermined · ${formatCount(archived)} archived</p></div>
    <div class="fact-cell"><p class="k">Autopilot</p><p class="v">${esc(formatCount(on))} of ${esc(formatCount(rows.length))}</p><p class="s">${
      on > 0
        ? `checks every 15 min · next ~${esc(hhmm(nextTick(now)))}`
        : 'no contract on autopilot'
    }</p></div>
    <div class="fact-cell">${allowanceCell(allowance, now)}</div>
    <div class="fact-cell">${lastThirtyCell(jobs, now)}</div>`;
}

/** At most this many rows on the Overview; the rest are on Contracts. */
export const OVERVIEW_ROWS = 5;

/** An empty figure cell: the em dash in the sans face, so it reads as "—", not "–". */
const NONE = '<span class="none">—</span>';

/** "3 min ago", "2 h ago", "4 d ago": how old a read is, from its stored time. */
export function ago(iso: string | undefined, now = new Date()): string {
  if (typeof iso !== 'string') return '—';
  const s = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000));
  if (!Number.isFinite(s)) return '—';
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86_400)} d ago`;
}

export interface ListOptions {
  /** Overview: 5, with a link to the rest. Contracts: every row. */
  readonly limit?: number;
  /** Contracts adds Binds on and Read. */
  readonly wide?: boolean;
  readonly now?: Date;
  /** The jobs read once per page: a paused autopilot says "paused", not "on". */
  readonly jobs?: JobsFact;
}

export function listHtml(rows: readonly Row[], openId?: string, opts: ListOptions = {}): string {
  const limit = opts.limit ?? OVERVIEW_ROWS;
  const now = opts.now ?? new Date();
  const ordered = orderRows(rows).slice(0, limit);
  const body = ordered
    .map((r) => {
      const left = ledgersLeft(r);
      const ends =
        r.conclusion !== 'undetermined' && r.binding.state === 'live'
          ? esc(approxDateShort(r.binding.endsAt))
          : NONE;
      const binds =
        r.conclusion !== 'undetermined' && r.binding.state !== 'undetermined'
          ? esc(r.binding.kind)
          : NONE;
      const id = esc(r.item.contractId);
      return `<tr data-open="${id}" tabindex="0"${r.item.contractId === openId ? ' class="open" aria-current="true"' : ''}>
        <td><div class="name"><span>${esc(r.item.label ?? 'Unlabelled')}</span><span class="id">${esc(short(r.item.contractId, 4, 4))}${networkTag(r.item)}</span></div></td>
        <td>${stateChip(r)}</td>${opts.wide ? `\n        <td class="hide-m">${binds}</td>` : ''}
        <td class="num${left === undefined ? '' : ' mono'}">${left === undefined ? NONE : esc(formatCount(left))}</td>
        <td class="hide-m">${ends}</td>
        <td class="hide-m">${
          r.item.autopilot?.enabled !== true
            ? 'off'
            : opts.jobs !== undefined && autopilotPause(r.item, opts.jobs) !== undefined
              ? '<span class="paused-word">paused</span>'
              : 'on'
        }</td>${
          opts.wide
            ? `\n        <td class="hide-m muted-cell">${esc(ago(r.item.lastObservation?.observedAt, now))}</td>`
            : '\n        <td class="hide-m chev" aria-hidden="true">›</td>'
        }
      </tr>`;
    })
    .join('');
  const more =
    rows.length > limit
      ? `<p class="note">${formatCount(rows.length - limit)} more on <a href="/dashboard/contracts/">Contracts</a>.</p>`
      : '';
  const head = opts.wide
    ? '<th scope="col">Contract</th><th scope="col">State</th><th scope="col" class="hide-m">Binds on</th><th scope="col" class="num">Ledgers left</th><th scope="col" class="hide-m">Ends (est.)</th><th scope="col" class="hide-m">Autopilot</th><th scope="col" class="hide-m">Read</th>'
    : '<th scope="col">Contract</th><th scope="col">State</th><th scope="col" class="num">Ledgers left</th><th scope="col" class="hide-m">Ends (est.)</th><th scope="col" class="hide-m">Autopilot</th><th class="hide-m"><span class="skip">Open</span></th>';
  return `<table class="list">
      <thead><tr>${head}</tr></thead>
      <tbody>${body}</tbody>
    </table>${more}`;
}

/** The Contracts filters (components.md § "The other screens", Contracts). */
export type StateFilter = 'all' | 'at-risk' | 'undetermined' | 'archived';

export function matchesFilter(r: Row, f: StateFilter, q = ''): boolean {
  const ok =
    f === 'all' ||
    (f === 'archived' && r.binding.state === 'expired') ||
    (f === 'at-risk' && r.conclusion === 'at-risk' && r.binding.state !== 'expired') ||
    (f === 'undetermined' && r.conclusion === 'undetermined');
  const needle = q.trim().toLowerCase();
  return (
    ok &&
    (needle === '' ||
      r.item.contractId.toLowerCase().includes(needle) ||
      (r.item.label ?? '').toLowerCase().includes(needle))
  );
}

export function filtersHtml(rows: readonly Row[], active: StateFilter): string {
  const pills: [StateFilter, string][] = [
    ['all', 'All'],
    ['at-risk', 'Needs attention'],
    ['undetermined', 'Undetermined'],
    ['archived', 'Archived'],
  ];
  return pills
    .map(([f, label]) => {
      const n = rows.filter((r) => matchesFilter(r, f)).length;
      const on = f === active;
      return `<a class="filter${on ? ' active' : ''}" href="?${f === 'all' ? '' : `state=${f}`}" data-filter="${f}"${on ? ' aria-current="true"' : ''}>${label} <span class="mono">${formatCount(n)}</span></a>`;
    })
    .join('');
}

export const kv = (pairs: readonly (readonly [string, string])[]): string =>
  `<dl class="kv">${pairs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

const EVENT_WORD: Record<ApiJob['kind'], string> = {
  autopilot: 'Autopilot extend',
  'extend-now': 'Extend now',
};

/**
 * Recent jobs, newest first, one line each, linking to the job on Activity.
 * `showContract` is off inside a contract's own panel.
 */
export function recentJobsHtml(
  jobs: readonly ApiJob[],
  names: ReadonlyMap<string, string>,
  opts: { readonly limit?: number; readonly showContract?: boolean } = {},
): string {
  const shown = jobs.slice(0, opts.limit ?? 5);
  if (shown.length === 0) return '<p class="note">No runs yet.</p>';
  return `<ul class="activity">${shown
    .map((j) => {
      const who =
        opts.showContract === false
          ? ''
          : ` · ${esc(names.get(j.contractId) ?? short(j.contractId, 4, 4))}`;
      return `<li><span class="when">${esc(when(j.createdAt))}</span><span><a href="/dashboard/activity/?j=${encodeURIComponent(
        j.id,
      )}">${EVENT_WORD[j.kind] ?? esc(j.kind)}</a>${who}</span><span>${statusHtml(j.status)}</span></li>`;
    })
    .join('')}</ul>`;
}

/** The Recent activity block's body on the Overview. */
export function recentActivityHtml(jobs: JobsFact, names: ReadonlyMap<string, string>): string {
  if (jobs.kind === 'reading') return '<p class="note">reading…</p>';
  if (jobs.kind === 'unread')
    return '<p class="note unavailable">The Evergreen API did not answer, so recent runs are not shown.</p>';
  return recentJobsHtml(jobs.jobs, names);
}

/**
 * The panel's name line: the label, or "Unlabelled contract" with a nudge to
 * name it, and Rename beside it. Rename swaps in `renameFormHtml` in place.
 */
export function panelNameHtml(item: Row['item']): string {
  const has = typeof item.label === 'string' && item.label !== '';
  return `<div class="name-line" data-name-line><h2>${esc(has ? item.label : 'Unlabelled contract')}</h2><button type="button" class="linkish rename" data-rename="${esc(
    item.contractId,
  )}">${has ? 'Rename' : 'Add a name'}</button></div>`;
}

/** The inline rename form. The input starts with the current name, selected. */
export function renameFormHtml(item: Row['item']): string {
  return `<form class="rename-form" data-rename-form="${esc(item.contractId)}" novalidate>
    <label class="skip" for="rename-input">Contract name</label>
    <input id="rename-input" class="search" type="text" maxlength="100" autocomplete="off" placeholder="e.g. payments-v2" value="${esc(
      item.label ?? '',
    )}" />
    <div class="actions"><button type="submit">Save</button><button type="button" class="secondary" data-rename-cancel>Cancel</button></div>
    <p class="note" data-rename-status role="status"></p>
  </form>`;
}

/** The facts list (binding, ledgers left, ends, read at) and the fix for an undetermined row. */
export function panelFacts(
  r: Row,
  endsAt: Date | undefined = r.binding.state === 'live' ? r.binding.endsAt : undefined,
): { readonly facts: [string, string][]; readonly fix: string } {
  const { item } = r;
  const obs = item.lastObservation;
  const facts: [string, string][] = [];
  let fix = '';
  if (r.conclusion === 'undetermined') {
    facts.push(['Why', esc(r.why ?? 'Its expiry could not be established.')]);
    const scan = `/dashboard/scanner/?id=${encodeURIComponent(item.contractId)}`;
    fix = `<div class="actions"><a class="pill" href="${esc(scan)}">Add data keys</a><a class="pill secondary" href="${esc(scan)}">Scan again</a></div>`;
  } else if (r.binding.state === 'expired') {
    facts.push(['Binds on', esc(r.binding.kind)]);
    facts.push(['State', `${esc(r.binding.word)}: restore it before it can be extended`]);
  } else if (r.binding.state === 'live') {
    const left = ledgersLeft(r);
    facts.push(['Binds on', esc(r.binding.kind)]);
    if (left !== undefined)
      facts.push(['Ledgers left', `<span class="mono">${esc(formatCount(left))}</span>`]);
    facts.push([
      'Ends',
      `ledger <span class="mono">${esc(formatCount(r.binding.endsAtLedger))}</span> · ${esc(approxDateShort(endsAt))}`,
    ]);
  }
  if (obs !== null && Number.isInteger(obs.observedAtLedger) && obs.observedAtLedger > 0)
    facts.push([
      'Read at',
      `ledger <span class="mono">${esc(formatCount(obs.observedAtLedger))}</span>${typeof obs.observedAt === 'string' ? ` · ${esc(stamp(obs.observedAt))}` : ''}`,
    ]);
  else if (
    r.bindingSource === 'browser' &&
    r.binding.state === 'live' &&
    r.binding.observedAtLedger
  )
    facts.push([
      'Read at',
      `ledger <span class="mono">${esc(formatCount(r.binding.observedAtLedger))}</span> · by this browser, not an engine check`,
    ]);
  else facts.push(['Read at', 'not checked by the engine yet']);
  return { facts, fix };
}

/** Autopilot: its state, threshold and target, and the actions for this page. */
export function panelAutopilotHtml(r: Row, page: 'overview' | 'contracts'): string {
  const { item } = r;
  const a = item.autopilot;
  const ap: [string, string][] = [];
  let actions = '';
  const forId = allowanceHref(item.contractId, item.network);
  if (a?.enabled === true) {
    ap.push([
      'State',
      `on${typeof a.payerWallet === 'string' ? ` · paid by <span class="mono">${esc(short(a.payerWallet, 4, 4))}</span>` : ''}`,
    ]);
    if (Number.isInteger(a.thresholdLedgers))
      ap.push(['Act below', `<span class="mono">${esc(formatCount(a.thresholdLedgers!))}</span>`]);
    if (Number.isInteger(a.extendToLedgers))
      ap.push(['Extend to', `<span class="mono">${esc(formatCount(a.extendToLedgers!))}</span>`]);
    actions = `<div class="actions"><a class="pill secondary" href="${esc(forId)}">Edit autopilot</a>${
      page === 'contracts'
        ? `<button type="button" class="secondary" data-autopilot-off="${esc(item.contractId)}">Turn off</button>`
        : ''
    }</div>`;
  } else {
    ap.push(['State', 'off']);
    if (autopilotWritable(item))
      actions = `<div class="actions"><a class="pill" href="${esc(forId)}">Turn on autopilot</a></div>`;
  }
  return `<p class="panel-h">Autopilot</p>
    ${kv(ap)}
    ${actions}`;
}

/** "Last runs": this contract's latest three, from the jobs read once per page. */
export function panelRunsHtml(r: Row, jobs: JobsFact): string {
  const id = r.item.contractId;
  return `<p class="panel-h">Last runs</p>
    ${
      jobs.kind === 'read' && !jobs.complete && !jobs.jobs.some((j) => j.contractId === id)
        ? '<p class="note">None in your latest 100 runs. <a href="/dashboard/activity/">All activity</a></p>'
        : jobs.kind === 'read'
          ? recentJobsHtml(
              jobs.jobs.filter((j) => j.contractId === id),
              new Map(),
              { limit: 3, showContract: false },
            )
          : jobs.kind === 'reading'
            ? '<p class="note">reading…</p>'
            : `<p class="note unavailable">${NOT_YET_AVAILABLE}</p>`
    }`;
}

/** The contract page's address (DES, 2026-11-29). */
export function contractPageHref(contractId: string): string {
  return `/dashboard/contract/?c=${encodeURIComponent(contractId)}`;
}

/** The side panel for one contract. Extend now is `extend-now.ts`'s block, under Autopilot. */
export function panelHtml(
  r: Row,
  page: 'overview' | 'contracts' = 'overview',
  jobs: JobsFact = { kind: 'unread' },
): string {
  const { item } = r;
  const top = `<div class="panel-top"><div data-name-box>${panelNameHtml(item)}<p class="mono note addr">${esc(
    item.contractId,
  )}</p></div><button class="close" type="button" data-panel-close>Close</button></div>
    <p class="panel-state">${stateChip(r)}${networkTag(item)}<a class="pill secondary small-pill" href="${esc(
      contractPageHref(item.contractId),
    )}">Open page →</a></p>
    ${pausedBannerHtml(item, jobs)}`;
  const { facts, fix } = panelFacts(r);
  const details =
    page === 'overview'
      ? `<a href="/dashboard/contracts/?c=${encodeURIComponent(item.contractId)}">Full details</a> · `
      : '';
  return `${top}
    ${kv(facts)}
    ${fix}
    ${panelAutopilotHtml(r, page)}
    ${extendNowPanelHtml(r)}
    ${panelRunsHtml(r, jobs)}
    <p class="panel-links">${details}<button type="button" class="linkish" data-remove="${esc(
      item.contractId,
    )}">Remove</button></p>
    <p class="note" data-panel-status role="status"></p>`;
}
