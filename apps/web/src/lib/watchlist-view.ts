/**
 * The watchlist's rendering logic (PH2-E3-02), against spec #350 §6 and §9a.
 *
 * Two rules decide every row:
 *
 * - **The binding expiry leads.** A contract stops working when its earliest
 *   entry does, which is usually the shared code entry, not the instance. The
 *   binding entry is `view.ts`'s `bindingEntry`, the same one the scanner uses,
 *   so the two screens cannot disagree.
 * - **Three conclusions, never two** (§9a, "the three honest states"):
 *   healthy, at risk, undetermined. A missing observation, a missing
 *   `observedAtLedger`, or `health: 'unknown'` is undetermined, never healthy.
 *
 * Pure functions, no DOM and no fetch, so they are tested with fixtures.
 */
import type {
  ContractId,
  LedgerKey,
  NetworkName,
} from '../../../../packages/shared-types/src/index';
import { SECONDS_PER_LEDGER } from '../../../../packages/core/src/index';
import type { ApiOutcome } from './api';
import type { AutopilotOffOutcome, RemoveOutcome } from './watchlist';
import { report, type EntryHealth, type ScanResult } from './evergreen';
import { approxDate, esc, formatCount, stamp } from './format';
import { approxDateOfLedger, bindingEntry, entryView } from './view';

/** §6, verbatim in shape. Only the fields this screen renders are relied on. */
export interface WatchItem {
  readonly network: NetworkName;
  readonly contractId: ContractId;
  /**
   * The API accepts autopilot and Extend now on this item's network
   * (`AUTOPILOT_NETWORKS`, fase B3d). Absent from older APIs: then testnet only.
   */
  readonly autopilotWritable?: boolean;
  readonly label?: string;
  readonly addedAt: string;
  readonly scope: { readonly dataKeys: readonly LedgerKey[] } | { readonly noDataKeys: true };
  readonly autopilot:
    | { readonly enabled: false; readonly spent30dStroops?: string }
    | {
        readonly enabled: true;
        readonly payerWallet?: string;
        readonly thresholdLedgers?: number;
        readonly extendToLedgers?: number;
        /**
         * Net 30-day spend the engine's budget check subtracts (stroops, as a
         * string). Absent from APIs that do not send it: then unknown, never 0.
         */
        readonly spent30dStroops?: string;
      };
  readonly extendNow: {
    /** `EXTEND_NOW_ENABLED` on the API. Absent from older APIs: then off. */
    readonly enabled?: boolean;
    readonly limitPerDay: number;
    readonly usedToday: number;
    readonly resetsAt: string;
  };
  readonly lastObservation: {
    readonly observedAtLedger: number;
    readonly observedAt: string;
    readonly scan: ScanResult;
    readonly health: EntryHealth;
  } | null;
}

/** /dashboard/allowance/ for one contract; a mainnet row opens the Mainnet choice (fase B3d). */
export function allowanceHref(contractId: string, network: string = 'testnet'): string {
  return `/dashboard/allowance/?for=${encodeURIComponent(contractId)}${
    network === 'testnet' ? '' : `&network=${encodeURIComponent(network)}`
  }`;
}

/** Whether autopilot and Extend now may be offered on this row. */
export function autopilotWritable(item: Pick<WatchItem, 'network' | 'autopilotWritable'>): boolean {
  return typeof item.autopilotWritable === 'boolean'
    ? item.autopilotWritable
    : item.network === 'testnet';
}

export type Conclusion = 'healthy' | 'at-risk' | 'undetermined';

export type Binding =
  | { readonly state: 'expired'; readonly word: 'archived' | 'deleted'; readonly kind: string }
  | {
      readonly state: 'live';
      readonly endsAtLedger: number;
      readonly endsAt: Date | undefined;
      readonly kind: string;
      /** Ledgers left after the ledger it was read at, from `entryView`. */
      readonly remainingLedgers?: number;
      readonly observedAtLedger?: number;
    }
  | { readonly state: 'undetermined' };

export interface Row {
  readonly item: WatchItem;
  readonly conclusion: Conclusion;
  /** Why undetermined, when it is. About the contract, not about us (§9a). */
  readonly why?: string;
  readonly binding: Binding;
  /**
   * Who read the binding expiry: the engine's stored observation, or this
   * browser reading the chain because the engine has stored none yet. A
   * browser read never makes a row healthy.
   */
  readonly bindingSource?: 'engine' | 'browser';
}

function hasObservation(
  item: WatchItem,
): item is WatchItem & { lastObservation: NonNullable<WatchItem['lastObservation']> } {
  const o = item.lastObservation;
  return (
    o !== null &&
    o !== undefined &&
    Number.isInteger(o.observedAtLedger) &&
    o.observedAtLedger > 0 &&
    typeof o.observedAt === 'string' &&
    o.scan !== undefined &&
    o.scan !== null
  );
}

/**
 * The end-date estimate counts the ledgers left from when they were read, not
 * from now: a 41-day-old reading counted from now put the date 41 days late
 * (DES, 2026-11-29). Same estimate as the TTL decay chart (`readingOf`), so
 * the list, the side panel, Overview and the contract page agree.
 */
export function fromObservationTime(binding: Binding, observedAt: string): Binding {
  if (binding.state !== 'live' || binding.remainingLedgers === undefined) return binding;
  const at = new Date(observedAt);
  if (Number.isNaN(at.getTime())) return binding;
  return {
    ...binding,
    endsAt: new Date(at.getTime() + binding.remainingLedgers * SECONDS_PER_LEDGER * 1000),
  };
}

/** The binding expiry of one scan, through the same `bindingEntry` the scanner uses. */
export function bindingFromScan(scan: ScanResult, now = new Date()): Binding {
  try {
    const b = bindingEntry(report(scan).entries, now);
    if (b === undefined) return { state: 'undetermined' };
    const v = entryView(b, now);
    if (v.state === 'expired') return { state: 'expired', word: v.word, kind: b.entry.kind };
    if (v.state === 'live')
      return {
        state: 'live',
        endsAtLedger: v.endsAtLedger,
        endsAt: v.endsAt,
        kind: b.entry.kind,
        remainingLedgers: v.remainingLedgers,
        observedAtLedger: v.observedAtLedger,
      };
  } catch {
    // fall through
  }
  return { state: 'undetermined' };
}

/**
 * `browserScan` is this browser's own read of the chain, for a row the engine
 * has not observed yet (Stage 1: `lastObservation` is null). It fills the
 * binding expiry only. The health conclusion stays undetermined, because the
 * engine has not checked the contract and a page read is not its check.
 */
export function rowFor(item: WatchItem, now = new Date(), browserScan?: ScanResult): Row {
  if (item.lastObservation === null) {
    const binding = browserScan === undefined ? undefined : bindingFromScan(browserScan, now);
    if (binding !== undefined && binding.state !== 'undetermined') {
      return {
        item,
        conclusion: 'undetermined',
        why: 'Not checked by the engine yet. The expiry beside it is this browser reading the chain now.',
        binding,
        bindingSource: 'browser',
      };
    }
    return {
      item,
      conclusion: 'undetermined',
      why: 'Not scanned yet.',
      binding: { state: 'undetermined' },
    };
  }
  if (!hasObservation(item)) {
    // §9a: a health state without its observation is a client-side error, not a state to render.
    return {
      item,
      conclusion: 'undetermined',
      why: 'The observation behind this state is missing, so it is not shown.',
      binding: { state: 'undetermined' },
    };
  }
  const obs = item.lastObservation;
  const binding = fromObservationTime(bindingFromScan(obs.scan, now), obs.observedAt);

  if (binding.state === 'expired')
    return { item, conclusion: 'at-risk', binding, bindingSource: 'engine' };
  if (obs.health === 'warning' || obs.health === 'critical')
    return { item, conclusion: 'at-risk', binding, bindingSource: 'engine' };
  if (obs.health === 'healthy' && binding.state === 'live')
    return { item, conclusion: 'healthy', binding, bindingSource: 'engine' };
  return {
    item,
    conclusion: 'undetermined',
    why:
      obs.health === 'healthy'
        ? 'Reported healthy, but no entry with a TTL came back, so the binding expiry is unknown.'
        : "The last scan could not establish this contract's state.",
    binding,
  };
}

/**
 * Order: expired first, then undetermined (an unknown is not safe to sink to
 * the bottom), then live by binding ledger, soonest first.
 */
export function orderRows(rows: readonly Row[]): Row[] {
  const rank = (r: Row): [number, number] =>
    r.binding.state === 'expired'
      ? [0, 0]
      : r.binding.state === 'undetermined' || r.conclusion === 'undetermined'
        ? [1, 0]
        : [2, r.binding.endsAtLedger];
  return [...rows].sort((a, b) => {
    const [ra, la] = rank(a);
    const [rb, lb] = rank(b);
    return ra - rb || la - lb;
  });
}

const WORD: Record<Conclusion, string> = {
  healthy: 'healthy',
  'at-risk': 'at risk',
  undetermined: 'undetermined',
};
const CHIP: Record<Conclusion, string> = {
  healthy: 'healthy',
  'at-risk': 'critical',
  undetermined: 'undetermined',
};

/** At risk is one conclusion; the chip says how close, from the engine's own health word. */
function chipClass(r: Row): string {
  if (
    r.conclusion === 'at-risk' &&
    r.binding.state !== 'expired' &&
    r.item.lastObservation?.health === 'warning'
  )
    return 'warning';
  return CHIP[r.conclusion];
}

const LEDGERS_PER_DAY = 17_280;
const days = (ledgers: number): string => {
  const d = ledgers / LEDGERS_PER_DAY;
  return `about ${d >= 1 ? Math.round(d) : Math.round(d * 10) / 10} day${Math.round(d) === 1 ? '' : 's'}`;
};
const short = (g: string): string => `${g.slice(0, 6)}…${g.slice(-6)}`;

/**
 * Autopilot, as the API stored it. "On" is a setting, not a promise that the
 * engine has acted: with no observation the cell says the engine has not
 * stored a check of this contract, so nothing has been decided for it yet.
 */
/**
 * What the watchlist knows about the account's linked wallets, from `GET /me`.
 * `undefined` when `/me` did not answer: the cell then offers the turn-on
 * path, and `/dashboard/allowance/` checks the wallet itself (components.md, step 1).
 */
export interface AutopilotContext {
  readonly linkedWallets?: readonly string[];
  /**
   * The chain's answer for each payer wallet, keyed by account. Absent until
   * the page has read it. The page converts the chain read to this shape so
   * this module stays free of the Stellar SDK (it is in the Overview bundle).
   */
  readonly allowances?: ReadonlyMap<string, PayerAllowance>;
}

/** One payer's allowance to the engine, as the watchlist row needs it. */
export type PayerAllowance =
  | {
      readonly kind: 'live';
      readonly liveUntilLedger: number;
      readonly observedAtLedger: number;
    }
  /** The chain reads zero, or the expiry is behind the read. */
  | { readonly kind: 'missing' }
  | { readonly kind: 'unread' };

/** After a successful `Turn off` (components.md § A). */
export const AUTOPILOT_OFF_TEXT =
  'Autopilot is off for this contract. Your allowance is unchanged; revoke it on <a href="/dashboard/allowance/">the Allowance page</a>.';

const UNDETERMINED =
  '<span class="chip undetermined"><span class="shape"></span>undetermined</span>';

/**
 * The allowance part of an `On` row (components.md § A). Live: until which
 * ledger. Zero: the warning chip and the way to approve, same words as the
 * `allowance_missing` alert. Not read (yet, or the read failed): undetermined,
 * never healthy. An allowance is a permission, so there is no healthy chip.
 */
export function allowancePartHtml(
  read: PayerAllowance | undefined,
  contractId: string,
  now = new Date(),
  network: string = 'testnet',
): string {
  if (read === undefined)
    return `<br />${UNDETERMINED} <span class="small muted">Allowance not read yet.</span>`;
  if (read.kind === 'unread')
    return `<br />${UNDETERMINED} <span class="small muted">Allowance not read: the chain did not answer.</span>`;
  if (read.kind === 'missing')
    return `<br /><span class="chip warning"><span class="shape"></span>allowance missing</span> <a class="small" href="${esc(
      allowanceHref(contractId, network),
    )}">Approve an allowance →</a>`;
  return `<br /><span class="small muted">allowance until ledger <span class="mono">${esc(
    formatCount(read.liveUntilLedger),
  )}</span> (${esc(approxDateOfLedger(read.liveUntilLedger, read.observedAtLedger, now))})</span>`;
}

/**
 * The autopilot cell (components.md § A, PH2-E3-05). It stays a cell: the
 * stored state, then at most one control. Nothing here moves XLM. Turning on
 * goes to `/dashboard/allowance/?for=…`, where the wallet signs; turning off is a
 * `PATCH` that leaves the allowance on chain, and the row says so.
 */
export function autopilotCell(item: WatchItem, ctx: AutopilotContext = {}): string {
  const a = item.autopilot;
  if (a === undefined || a === null || typeof a.enabled !== 'boolean')
    return '<span class="chip undetermined"><span class="shape"></span>undetermined</span>';
  const ids = `data-autopilot-network="${esc(item.network)}" data-autopilot-contract="${esc(item.contractId)}"`;
  const status = '<span class="small" data-autopilot-status role="status"></span>';
  if (!a.enabled) {
    if (!autopilotWritable(item))
      return `<span class="small">Off</span> <span class="small muted">Autopilot is not open on ${esc(item.network)} here yet.</span>`;
    if (ctx.linkedWallets !== undefined && ctx.linkedWallets.length === 0)
      return '<span class="small">Off</span> <a class="small" href="/login/">Link a wallet first →</a>';
    return `<span class="small">Off</span> <button type="button" class="secondary" data-autopilot-on ${ids}>Turn on autopilot</button>`;
  }
  const parts: string[] = [];
  if (Number.isInteger(a.thresholdLedgers) && (a.thresholdLedgers as number) > 0)
    parts.push(
      `acts below <span class="mono">${esc(formatCount(a.thresholdLedgers as number))}</span> ledgers left (${days(a.thresholdLedgers as number)})`,
    );
  if (Number.isInteger(a.extendToLedgers) && (a.extendToLedgers as number) > 0)
    parts.push(
      `extends to <span class="mono">${esc(formatCount(a.extendToLedgers as number))}</span> (${days(a.extendToLedgers as number)})`,
    );
  if (typeof a.payerWallet === 'string' && a.payerWallet.length > 12)
    parts.push(`paid by <span class="mono">${esc(short(a.payerWallet))}</span>`);
  const pending =
    item.lastObservation === null
      ? '<br /><span class="small muted">No engine check of this contract is stored yet, so autopilot has not decided anything for it.</span>'
      : '';
  const allowance =
    typeof a.payerWallet === 'string'
      ? allowancePartHtml(
          ctx.allowances?.get(a.payerWallet),
          item.contractId,
          undefined,
          item.network,
        )
      : `<br />${UNDETERMINED} <span class="small muted">No payer wallet is stored, so no allowance can be read.</span>`;
  const off = `<br /><button type="button" class="secondary" data-autopilot-off ${ids}>Turn off</button> ${status}`;
  return `<span class="small">On</span>${parts.length ? ` <span class="small muted">${parts.join(' · ')}</span>` : ''}${allowance}${pending}${off}`;
}

export function bindingCell(b: Binding, source?: 'engine' | 'browser'): string {
  const by =
    source === 'browser'
      ? `<br /><span class="small muted">read by this browser${b.state === 'live' && b.observedAtLedger !== undefined ? ` at ledger <span class="mono">${esc(formatCount(b.observedAtLedger))}</span>` : ''}, not an engine check</span>`
      : '';
  if (b.state === 'expired')
    return `<span class="chip expired"><span class="shape"></span>${b.word}</span> <span class="small muted">${esc(b.kind)} entry</span>${by}`;
  if (b.state === 'live') {
    const left =
      b.remainingLedgers !== undefined && Number.isInteger(b.remainingLedgers)
        ? ` · <span class="mono">${esc(formatCount(b.remainingLedgers))}</span> ledgers left (${days(b.remainingLedgers)})`
        : '';
    return `ledger <span class="mono">${esc(formatCount(b.endsAtLedger))}</span> <span class="small muted">${esc(approxDate(b.endsAt))}${left} · ${esc(b.kind)} entry</span>${by}`;
  }
  return '<span class="chip undetermined"><span class="shape"></span>undetermined</span>';
}

function coverage(item: WatchItem): string {
  return 'noDataKeys' in item.scope
    ? 'instance and code only'
    : `${formatCount(item.scope.dataKeys.length)} data key${item.scope.dataKeys.length === 1 ? '' : 's'} declared`;
}

export function rowHtml(r: Row, ctx: AutopilotContext = {}): string {
  const { item } = r;
  const obs = item.lastObservation;
  const seen =
    obs !== null && r.why === undefined
      ? `ledger <span class="mono">${esc(formatCount(obs.observedAtLedger))}</span>, ${esc(stamp(obs.observedAt))}`
      : obs !== null && Number.isInteger(obs.observedAtLedger) && obs.observedAtLedger > 0
        ? `ledger <span class="mono">${esc(formatCount(obs.observedAtLedger))}</span>`
        : '—';
  const name = item.label
    ? `${esc(item.label)} <span class="small muted mono">${esc(item.contractId.slice(0, 6))}…${esc(item.contractId.slice(-4))}</span>`
    : `<span class="mono">${esc(item.contractId.slice(0, 6))}…${esc(item.contractId.slice(-4))}</span>`;
  return `<tr>
      <td>${bindingCell(r.binding, r.bindingSource)}</td>
      <td><span class="chip ${chipClass(r)}"><span class="shape"></span>${WORD[r.conclusion]}</span>${r.why ? ` <span class="small muted">${esc(r.why)}</span>` : ''}</td>
      <td>${name}</td>
      <td class="small">${seen}</td>
      <td class="small muted">${esc(coverage(item))}</td>
      <td data-autopilot-cell>${autopilotCell(item, ctx)}</td>
      <td><button type="button" class="btn" data-remove-network="${esc(item.network)}" data-remove-contract="${esc(item.contractId)}">Remove</button> <span class="small" data-remove-status role="status"></span></td>
    </tr>`;
}

export function tableHtml(
  items: readonly WatchItem[],
  now = new Date(),
  browserScans: ReadonlyMap<string, ScanResult> = new Map(),
  ctx: AutopilotContext = {},
): string {
  if (items.length === 0) {
    return '<p class="muted">Your watchlist is empty. Add a contract from <a href="/dashboard/scanner/">the scanner</a>.</p>';
  }
  const rows = orderRows(items.map((i) => rowFor(i, now, browserScans.get(i.contractId))));
  return `<div class="table-wrap"><table>
      <thead><tr><th scope="col">Binding expiry</th><th scope="col">Health</th><th scope="col">Contract</th><th scope="col">Last observed</th><th scope="col">Coverage</th><th scope="col">Autopilot</th><th scope="col">Remove</th></tr></thead>
      <tbody>${rows.map((r) => rowHtml(r, ctx)).join('')}</tbody></table></div>
    <p class="small muted">Each row is the engine's last scan, not now: the ledger it was read at is beside it. Ledgers are the truth, dates are a convenience. A scan without declared data keys covers the instance and code only, and absence is not health.</p>`;
}

/** `GET /watchlist` answered `NOT_FOUND` or `METHOD_NOT_ALLOWED` in the §9 envelope. */
export const ROUTE_NOT_AVAILABLE =
  'The watchlist route is not available on this API yet. This says nothing about any contract. <a href="/dashboard/scanner/">The scanner</a> reads the chain directly and works now.';

/** `UPSTREAM_UNAVAILABLE` on `GET /watchlist`: what the API said, and no cause (§9). */
export const GET_UPSTREAM_UNAVAILABLE_TEXT =
  'The API answered, but could not complete this, so the watchlist could not be read. This is about us, not your contracts.';

/** `DELETE` answered `NOT_FOUND`: no such live item for this account. Claims no cause. */
export const REMOVE_NOTHING_TO_REMOVE_TEXT = 'Nothing to remove for this account.';

/** Only shown for a 200 `{ items: [] }`: the API answered an authenticated session. */
export const SIGNED_IN_EMPTY = 'Signed in. Nothing watched yet.';

const undeterminedBox = (sentence: string): string =>
  `<div class="verdict undetermined"><div class="row"><span class="chip undetermined"><span class="shape"></span>undetermined</span></div><p class="headline">${sentence}</p></div>`;

/**
 * The whole screen from one `GET /watchlist` outcome.
 *
 * No example data is ever shown here. When the API is absent the screen says
 * so and shows nothing about any contract, because a list of plausible rows
 * under an "Example data" label is still a picture of health nobody measured.
 * The examples live in the tests' fixtures instead.
 */
export function watchlistScreenHtml(
  outcome: ApiOutcome<{ items?: unknown }>,
  now = new Date(),
  browserScans: ReadonlyMap<string, ScanResult> = new Map(),
  ctx: AutopilotContext = {},
): string {
  if (outcome.kind === 'ok' && Array.isArray(outcome.data?.items)) {
    const items = outcome.data.items as WatchItem[];
    // A 200 with a list is the API answering an authenticated session, which is
    // the only thing "signed in" rests on here. It says nothing about contracts.
    return items.length === 0
      ? `<p class="small" role="status">${SIGNED_IN_EMPTY}</p>${tableHtml([], now)}`
      : tableHtml(items, now, browserScans, ctx);
  }
  if (outcome.kind === 'error' && outcome.code === 'UNAUTHENTICATED') {
    return '<div class="card card-pad"><p>A watchlist belongs to a signed-in session, and this browser has none. Nothing is shown. <a href="/login/">Sign in</a> with your email to see yours.</p><p class="small muted"><a href="/dashboard/scanner/">The scanner</a> needs no session.</p></div>';
  }
  return undeterminedBox(noWatchlistSentence(outcome));
}

/**
 * Why there is no list to show, for every outcome that is neither a list nor
 * "signed out". One home for these sentences, so the watchlist screen and the
 * Overview's panel cannot disagree about it.
 */
/**
 * When the API did not answer or could not finish, the reader can ask again
 * without hunting for the reload button. chrome.js reloads on `[data-retry]`.
 */
export const RETRY = '<button type="button" class="retry" data-retry>Try again</button>';

export function noWatchlistSentence(outcome: ApiOutcome<{ items?: unknown }>): string {
  if (outcome.kind === 'ok') {
    return 'The API answered, but not with a watchlist this page can read. We could not establish this.';
  }
  if (outcome.kind === 'unavailable') {
    return outcome.reason === 'network'
      ? `The Evergreen API did not answer, so there is no watchlist to show. This says nothing about your contracts: it is about us. ${RETRY}`
      : 'The Evergreen API is not available on this site yet, so there is no watchlist to show. This says nothing about any contract. <a href="/dashboard/scanner/">The scanner</a> reads the chain directly and works now.';
  }
  if (outcome.code === 'NOT_FOUND' || outcome.code === 'METHOD_NOT_ALLOWED') {
    // The API answered in its own envelope, but not with this route. That is all
    // it says: no cause, no date for when the route will exist.
    return ROUTE_NOT_AVAILABLE;
  }
  if (outcome.code === 'UPSTREAM_UNAVAILABLE') return `${GET_UPSTREAM_UNAVAILABLE_TEXT} ${RETRY}`;
  if (outcome.code === 'RATE_LIMITED') {
    const s = outcome.retryAfterSeconds;
    return s === undefined
      ? 'Too many attempts. Try again later.'
      : `Too many attempts. Try again in ${Math.max(1, Math.ceil(s / 60))} minute(s).`;
  }
  return 'We could not establish this.';
}

/**
 * What a row says after `DELETE /watchlist/...` answers. Only `removed` (a 204)
 * takes the row away; every other answer leaves the row and says what the API
 * did and did not confirm.
 * Returns `undefined` for `removed`, because the row is simply gone.
 */
export function removeOutcomeText(outcome: RemoveOutcome): string | undefined {
  if (outcome.kind === 'removed') return undefined;
  if (outcome.kind === 'unavailable') {
    return outcome.reason === 'network'
      ? 'The Evergreen API did not answer. Nothing was removed.'
      : 'The Evergreen API is not available on this site yet. Nothing was removed.';
  }
  if (outcome.code === 'UNAUTHENTICATED') {
    return 'This browser is signed out, so nothing was removed. Sign in and try again.';
  }
  if (outcome.code === 'RATE_LIMITED') {
    const s = outcome.retryAfterSeconds;
    return s === undefined
      ? 'Too many attempts. Nothing was removed. Try again later.'
      : `Too many attempts. Nothing was removed. Try again in ${Math.max(1, Math.ceil(s / 60))} minute(s).`;
  }
  if (outcome.code === 'NOT_FOUND') return REMOVE_NOTHING_TO_REMOVE_TEXT;
  // Not "it is still listed": a failed call does not establish that either way.
  return `The API did not confirm this removal (${outcome.code}, HTTP ${outcome.status}).`;
}

/**
 * What the autopilot cell says after `Turn off` answers. `undefined` for
 * `off`: the cell is redrawn as Off with `AUTOPILOT_OFF_TEXT` beside it. Every
 * other answer leaves the row as it was and says autopilot was not confirmed
 * off, never that it is still on: a failed call establishes neither.
 */
export function autopilotOffOutcomeText(outcome: AutopilotOffOutcome): string | undefined {
  if (outcome.kind === 'off') return undefined;
  if (outcome.kind === 'unavailable') {
    return outcome.reason === 'network'
      ? 'The Evergreen API did not answer, so autopilot was not confirmed off.'
      : 'The Evergreen API is not available on this site yet, so autopilot was not confirmed off.';
  }
  if (outcome.code === 'UNAUTHENTICATED') {
    return 'This browser is signed out, so autopilot was not turned off. Sign in and try again.';
  }
  if (outcome.code === 'RATE_LIMITED') {
    const s = outcome.retryAfterSeconds;
    return s === undefined
      ? 'Too many attempts. Autopilot was not confirmed off. Try again later.'
      : `Too many attempts. Autopilot was not confirmed off. Try again in ${Math.max(1, Math.ceil(s / 60))} minute(s).`;
  }
  return `The API did not confirm autopilot off (${outcome.code}, HTTP ${outcome.status}).`;
}

/**
 * The Overview's watchlist panel (`/dashboard/`), from the same one
 * `GET /watchlist` outcome as the watchlist screen.
 *
 * It counts rows by conclusion, through `rowFor`, so it can never call a row
 * healthy that the watchlist screen would not. It reads no chain itself: a row
 * the engine has not observed counts as undetermined here, as it does on the
 * screen before this browser's own read lands. Every other outcome (API
 * absent, an error) uses the watchlist screen's own sentence, so the two pages
 * cannot disagree about why nothing is shown.
 */
export function watchlistSummaryHtml(
  outcome: ApiOutcome<{ items?: unknown }>,
  now = new Date(),
): string {
  if (outcome.kind === 'error' && outcome.code === 'UNAUTHENTICATED') {
    return '<p class="muted">This browser is not signed in, so no watchlist is shown. <a href="/login/">Sign in</a> with your email to keep one. Scanning needs no session.</p>';
  }
  if (outcome.kind !== 'ok' || !Array.isArray(outcome.data?.items)) {
    // The watchlist screen's sentence, without its verdict box and chip: on
    // the Overview this panel sits under the scan, and the sentence is about
    // the API, not about any contract, so it carries no contract state.
    return `<p class="muted">${noWatchlistSentence(outcome)}</p>`;
  }
  const items = outcome.data.items as WatchItem[];
  if (items.length === 0) {
    return `<p class="small" role="status">${SIGNED_IN_EMPTY}</p><p class="muted">Scan a contract above, then press <strong>Add to watchlist</strong>.</p>`;
  }
  const rows = items.map((i) => rowFor(i, now));
  const count = (c: Conclusion): number => rows.filter((r) => r.conclusion === c).length;
  const chips = (['at-risk', 'undetermined', 'healthy'] as const)
    .map(
      (c) =>
        `<span class="chip ${CHIP[c]}"><span class="shape"></span>${formatCount(count(c))} ${WORD[c]}</span>`,
    )
    .join(' ');
  const watched =
    items.length === 1 ? '1 contract watched' : `${formatCount(items.length)} contracts watched`;
  return `<div class="row">${chips}</div>
    <p class="small">${watched}. <a href="/dashboard/contracts/">Open the watchlist</a> for each contract's binding expiry, ordered by the entry that expires first.</p>
    <p class="small muted">Counted from the engine's last scan of each contract. A contract the engine has not checked yet counts as undetermined, never as healthy.</p>`;
}
