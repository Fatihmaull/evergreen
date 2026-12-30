/**
 * /dashboard/allowance/ steps C and D (components.md § "B, C, D"): the standing line,
 * the per-row coverage sentence, the review panel before signing, the
 * read-back after it, and the autopilot rows that follow a matching read-back.
 * Pure functions only; `pages/allowance.ts` does the reads and the writes.
 *
 * No healthy chip anywhere on this screen: an allowance is a permission, not
 * health. Rent, the fee and the retry margin are three lines and never one
 * summed figure, except the cap itself, which is the number a signature
 * authorises. Ledgers are the rule; dates are estimates beside them.
 */
import {
  PROVISIONAL_HOSTED_FEE,
  SECONDS_PER_LEDGER,
  hostedFeeStroops,
  pullAmountStroops,
  stroopsToXlm,
} from '../../../../packages/core/src/index';
import { nativeSac, type ReadResult } from './allowance';
import { estimateAllowanceCap, type CapEstimate, type ContractRent } from './allowance-cap';
import { promptHtml, settingsProblem, type CapRow } from './allowance-candidates';
import type { AllowanceHistory } from './allowance-status';
import { SPENDER_UNSET_TEXT } from './allowance-view';
import type { ApiOutcome } from './api';
import { esc, exactXlm, formatCount, parseXlmAmount, short } from './format';
import { approxDateOfLedger } from './view';

const UNDETERMINED_CHIP =
  '<span class="chip undetermined"><span class="shape"></span>undetermined</span>';
const EXPIRED_CHIP = '<span class="chip expired"><span class="shape"></span>expired</span>';

const ledgerText = (n: number) => `ledger <span class="mono">${esc(formatCount(n))}</span>`;
const stroopsText = (s: bigint | string) => `<span class="mono">${esc(exactXlm(s).stroops)}</span>`;

/** Live: a positive amount whose expiry ledger is still ahead of the read. */
export function isLive(read: ReadResult): boolean {
  if (read.kind !== 'read') return false;
  const { amountStroops, liveUntilLedger, observedAtLedger } = read.raw;
  return (
    BigInt(amountStroops) > 0n && liveUntilLedger !== null && liveUntilLedger > observedAtLedger
  );
}

export type Standing =
  | { readonly kind: 'not-connected' }
  | { readonly kind: 'reading' }
  | { readonly kind: 'read'; readonly read: ReadResult; readonly history?: AllowanceHistory };

/**
 * The one sentence under the lead that answers "where am I". It comes before
 * any step. Zero is told apart only from the history route; without it a zero
 * is undetermined, because the chain reads the same after an expiry, a revoke
 * and when nothing was ever approved.
 */
export function standingLineHtml(standing: Standing, now = new Date()): string {
  if (standing.kind === 'not-connected')
    return '<p class="standing-line">Connect a wallet to read its allowance.</p>';
  if (standing.kind === 'reading')
    return '<p class="standing-line"><span class="muted">reading…</span></p>';
  const { read, history } = standing;
  if (read.kind === 'spender-unset')
    return `<p class="standing-line">${UNDETERMINED_CHIP} <span>${esc(SPENDER_UNSET_TEXT)}</span></p>`;
  if (read.kind === 'read-failed')
    return `<p class="standing-line">${UNDETERMINED_CHIP} <span>The allowance could not be read. (${esc(read.detail)})</span></p>`;
  const { amountStroops, liveUntilLedger, observedAtLedger } = read.raw;
  if (isLive(read) && liveUntilLedger !== null) {
    const amount = exactXlm(amountStroops);
    return `<p class="standing-line"><span><span class="mono">${esc(amount.xlm)}</span> (${stroopsText(
      amountStroops,
    )}) until ${ledgerText(liveUntilLedger)}, ${esc(
      approxDateOfLedger(liveUntilLedger, observedAtLedger, now),
    )}.</span></p>`;
  }
  const state = history?.kind === 'state' ? history.state : undefined;
  if (state?.status === 'expired' && state.lastKnown !== null)
    return `<p class="standing-line">${EXPIRED_CHIP} <span>Stopped. The allowance expired at ${ledgerText(
      state.lastKnown.liveUntilLedger,
    )}.</span></p>`;
  if (state?.status === 'revoked')
    return `<p class="standing-line">${EXPIRED_CHIP} <span>Stopped. The allowance was revoked.</span></p>`;
  return `<p class="standing-line">${UNDETERMINED_CHIP} <span>The chain reads zero. Whether it expired, was revoked or never existed is undetermined.</span></p>`;
}

/** About N days, from ledgers. An estimate, always beside the ledgers. */
function daysText(ledgers: number): string {
  const days = (ledgers * SECONDS_PER_LEDGER) / 86_400;
  const rounded = days >= 10 ? Math.round(days) : Math.round(days * 10) / 10;
  return `~${rounded} ${rounded === 1 ? 'day' : 'days'}`;
}

/**
 * What "extends to cover" buys at this row's settings (DES note a). An extend
 * runs at **Act below** and reaches **Extend to**, so it adds about their
 * difference. Without usable settings, or without a number of extends, the
 * line is absent, not guessed. The allowance's end ledger is named only when
 * it is known (after the allowance is read).
 */
export function coverageSentence(
  row: CapRow,
  extendsToCover: bigint | undefined,
  allowanceEndsAtLedger?: number,
): string | undefined {
  if (extendsToCover === undefined || settingsProblem(row) !== undefined) return undefined;
  const added = row.extendToLedgers! - row.thresholdLedgers!;
  const total = added * Number(extendsToCover);
  const n = extendsToCover.toString();
  const end =
    allowanceEndsAtLedger === undefined
      ? ''
      : ` The allowance itself ends at ledger ${formatCount(allowanceEndsAtLedger)}.`;
  return `One extend adds about ${formatCount(added)} ledgers (${daysText(added)}), so ${n} ${
    extendsToCover === 1n ? 'extend covers' : 'extends cover'
  } about ${formatCount(total)} ledgers.${end}`;
}

export interface ReviewArgs {
  readonly cap: CapEstimate | undefined;
  /** As read; undefined until the allowance is read. */
  readonly currentAmountStroops: string | undefined;
  readonly liveUntilLedger: number | undefined;
  readonly observedAtLedger: number | undefined;
  readonly spender: string | undefined;
}

/**
 * The review panel: the screen's one dominant element, so the cap is the only
 * serif number on the page. Every line is present before anything can be
 * signed; a line whose value is not known yet says why instead of guessing.
 */
export function reviewPanelHtml(args: ReviewArgs, now = new Date()): string {
  const { cap } = args;
  const capLine =
    cap?.amountStroops === undefined
      ? `<dd class="lines"><span>${UNDETERMINED_CHIP}</span><span class="small">${
          cap === undefined
            ? 'No contract is in the cap yet.'
            : 'The retry margin is not set, so this page will not name a cap and will not ask you to sign one.'
        }</span></dd>`
      : `<dd class="lines"><span class="cap-figure">${esc(exactXlm(cap.amountStroops).xlm)}</span><span class="cap-stroops mono">${esc(
          exactXlm(cap.amountStroops).stroops,
        )}</span></dd>`;
  const margin =
    cap?.marginStroops === undefined
      ? 'Retry margin: not set'
      : `Retry margin ${stroopsText(
          cap.marginStroops * cap.lines.reduce((sum, l) => sum + l.hostedActions, 0n),
        )}`;
  const madeOf =
    cap === undefined
      ? '<dd class="small muted">Choose a contract in step 2.</dd>'
      : `<dd class="small lines"><span>Rent ${stroopsText(cap.rentStroops)}</span><span>Evergreen fee ${stroopsText(
          cap.feeStroops,
        )} (provisional: 2% of rent, at least ${esc(
          formatCount(Number(PROVISIONAL_HOSTED_FEE.minimumStroops)),
        )} stroops per extend)</span><span>${margin}</span><span class="small muted">Rent and the fee are charged on what each extend actually costs. An unused pull is refunded.</span></dd>`;
  const current =
    args.currentAmountStroops === undefined
      ? 'Your current allowance is not read yet. Whatever it is, this cap replaces it. It is not added to it.'
      : `Your current allowance, <span class="mono">${esc(
          exactXlm(args.currentAmountStroops).xlm,
        )}</span>, is replaced by this cap. It is not added to it.`;
  const until =
    args.liveUntilLedger === undefined || args.observedAtLedger === undefined
      ? 'Not known until the allowance is read.'
      : `${ledgerText(args.liveUntilLedger)}, ${esc(
          approxDateOfLedger(args.liveUntilLedger, args.observedAtLedger, now),
        )}. The ledger is the rule. The date is an estimate.`;
  const spender =
    args.spender === undefined
      ? '<span>Not published yet.</span>'
      : `<span>Evergreen's engine</span><span class="mono addr">${esc(args.spender)}</span>`;
  const sac = nativeSac();
  return `<dl class="review-lines">
      <div><dt>Cap</dt>${capLine}</div>
      <div><dt>Made of</dt>${madeOf}</div>
      <div><dt>Replaces</dt><dd class="small">${current}</dd></div>
      <div><dt>Until</dt><dd class="small">${until}</dd></div>
      <div><dt>Spender</dt><dd class="small lines">${spender}</dd></div>
      <div><dt>Contract</dt><dd class="small">The native XLM contract <span class="mono" title="${esc(sac)}">${esc(
        short(sac),
      )}</span></dd></div>
      <div><dt>What it is</dt><dd class="small">This authorises a payment from your wallet, never access to a contract. You can revoke it at any time below.</dd></div>
    </dl>`;
}

/**
 * After a submitted approve the chain is read again. Step D appears only when
 * it reads exactly what was signed: the same amount and the same ledger.
 */
export type ReadBack =
  | { readonly kind: 'matches' }
  | {
      readonly kind: 'differs';
      readonly amountStroops: string;
      readonly liveUntilLedger: number | null;
    }
  | { readonly kind: 'unread'; readonly detail: string };

export function readBack(
  read: ReadResult,
  signed: { readonly amountStroops: bigint; readonly liveUntilLedger: number },
  includedInLedger?: number,
): ReadBack {
  if (read.kind === 'spender-unset') return { kind: 'unread', detail: SPENDER_UNSET_TEXT };
  if (read.kind === 'read-failed') return { kind: 'unread', detail: read.detail };
  // A read taken at a ledger before the approve was included cannot show it
  // yet (an RPC node a few ledgers behind). That is not a difference: it is
  // not read yet. Seen on mainnet 23 Dec 2026: included in 66,150,450, read
  // "no entry" from a node behind it, while the chain held exactly what was signed.
  if (includedInLedger !== undefined && read.raw.observedAtLedger < includedInLedger) {
    return {
      kind: 'unread',
      detail: `the RPC node is at ledger ${formatCount(read.raw.observedAtLedger)}, before the approve's ledger ${formatCount(includedInLedger)}`,
    };
  }
  const { amountStroops, liveUntilLedger } = read.raw;
  if (
    amountStroops === signed.amountStroops.toString() &&
    liveUntilLedger === signed.liveUntilLedger
  )
    return { kind: 'matches' };
  return { kind: 'differs', amountStroops, liveUntilLedger };
}

/**
 * "Submitted" (components.md § C, after signing): the hash, linked to the
 * explorer. The page reads the allowance back itself, so it never asks for a
 * reload here.
 */
export function submittedHtml(
  o: { readonly hash: string; readonly ledger: number },
  network: string = 'testnet',
): string {
  const explorer = network === 'mainnet' ? 'public' : 'testnet';
  const url = `https://stellar.expert/explorer/${explorer}/tx/${encodeURIComponent(o.hash)}`;
  return `<p class="small">Submitted in ${ledgerText(o.ledger)}. Transaction <a class="mono addr" href="${esc(
    url,
  )}" rel="noopener">${esc(o.hash)}</a></p>`;
}

export function readBackHtml(
  result: ReadBack,
  signed: { readonly amountStroops: bigint; readonly liveUntilLedger: number },
): string {
  if (result.kind === 'matches')
    return `<p>The chain now reads <span class="mono">${esc(exactXlm(signed.amountStroops).xlm)}</span> until ${ledgerText(
      signed.liveUntilLedger,
    )}.</p>`;
  if (result.kind === 'unread')
    return `<p>${UNDETERMINED_CHIP} The allowance could not be read back, so autopilot is not offered yet. (${esc(
      result.detail,
    )}) Reload and read it again.</p>`;
  const was =
    result.liveUntilLedger === null ? 'no entry' : `ledger ${formatCount(result.liveUntilLedger)}`;
  return `<p><span class="chip critical"><span class="shape"></span>differs</span> <span class="crit-ink">The chain reads a different amount or ledger than you signed. Do not turn on autopilot. Signed: <span class="mono">${esc(
    exactXlm(signed.amountStroops).stroops,
  )}</span> until ledger <span class="mono">${esc(formatCount(signed.liveUntilLedger))}</span>. Read: <span class="mono">${esc(
    exactXlm(result.amountStroops).stroops,
  )}</span>, ${esc(was)}.</span></p>`;
}

/** A live allowance covers the cap when it is at least the cap. Nothing else is assumed. */
export function liveCovers(read: ReadResult, cap: CapEstimate | undefined): boolean {
  if (!isLive(read) || read.kind !== 'read' || cap?.amountStroops === undefined) return false;
  return BigInt(read.raw.amountStroops) >= cap.amountStroops;
}

/**
 * Headroom on today's simulated rent in the default per-job budget (DES spec
 * F, 2026-11-28). PROVISIONAL: fatih's 28 Nov job pulled 410,752 stroops
 * against a budget of exactly the simulated pull, 399,921, and would have
 * failed preflight. CEF may set a different figure.
 */
export const BUDGET_HEADROOM_PERCENT = 25n;
/** Budgets are rounded up to a whole 0.01 XLM. */
const BUDGET_STEP_STROOPS = 100_000n;
export const BUDGET_HEADROOM_TEXT = `Includes ${BUDGET_HEADROOM_PERCENT}% headroom in case rent rises.`;

/** Today's rent plus the headroom, rounded up to a whole stroop. */
export const withHeadroomStroops = (rent: bigint): bigint =>
  (rent * (100n + BUDGET_HEADROOM_PERCENT) + 99n) / 100n;

/**
 * The cap, sized from the same per-extend figure as the per-job budget: rent
 * plus headroom, fee and margin, per extend (DES, 28 Nov). Without it the
 * second extend runs out of cap when rent rises, though the budget allows it.
 */
export function capWithHeadroom(
  contracts: readonly ContractRent[],
  retryMarginStroops: bigint | undefined,
): CapEstimate {
  return estimateAllowanceCap(
    contracts.map((c) => ({
      ...c,
      simulatedRentStroops: withHeadroomStroops(c.simulatedRentStroops),
    })),
    retryMarginStroops,
  );
}

const roundUp = (n: bigint, step: bigint): bigint => ((n + step - 1n) / step) * step;

/** Today's rent plus the fee on it: a per-job budget below this fails the next extend. */
export function budgetFloorStroops(rentStroops: bigint): bigint {
  return rentStroops + hostedFeeStroops(rentStroops);
}

/**
 * Room over the last pull in the default per-job budget (CEF, 2026-12-02). A
 * cap with 10% headroom over a normal pull turned a few late ticks into a
 * `budget` refusal on 1 Dec: rent grows about 6,500 stroops per 15-minute
 * tick once the contract is below Act below. Default per job is the larger of
 * 2× the last pull and the last pull plus this.
 */
export const PER_JOB_ROOM_STROOPS = 500_000n;

/** max(2 × pull, pull + 500,000), rounded up to 0.01 XLM. */
export function perJobDefaultStroops(lastPullStroops: bigint): bigint {
  const twice = lastPullStroops * 2n;
  const plus = lastPullStroops + PER_JOB_ROOM_STROOPS;
  return roundUp(twice > plus ? twice : plus, BUDGET_STEP_STROOPS);
}

/**
 * The latest real pull per contract, from `GET /jobs` (any kind): the figure
 * the per-job default is sized from. A contract with no pull read is absent.
 */
export function lastPullByContract(
  jobs: readonly {
    readonly contractId: string;
    readonly createdAt: string;
    readonly steps: { readonly pull?: { readonly amountStroops?: string } };
  }[],
): Map<string, bigint> {
  const out = new Map<string, { at: number; amount: bigint }>();
  for (const j of jobs) {
    const a = j.steps.pull?.amountStroops;
    if (typeof a !== 'string' || !/^\d+$/.test(a)) continue;
    const at = Date.parse(j.createdAt);
    const seen = out.get(j.contractId);
    if (seen === undefined || at > seen.at) out.set(j.contractId, { at, amount: BigInt(a) });
  }
  return new Map([...out].map(([id, v]) => [id, v.amount]));
}

/**
 * Step D's two budget fields, prefilled. Per job: max(2 × the last pull, the
 * last pull + 500,000), rounded up to 0.01 XLM, where the last pull is the
 * larger of the latest real pull and today's estimate (rent + fee + margin).
 * Per 30 days: a month of extends at today's rent plus headroom, never under
 * per job (the API's own rule). Undefined when the pull is not a number yet.
 */
export function defaultBudget(
  rentStroops: bigint,
  extendsToCover: bigint,
  retryMarginStroops: bigint | undefined,
  capStroops: bigint | undefined,
  /**
   * The row's cadence and what it already spent (CEF, 28 Nov): when given,
   * per 30 days is the spend plus a month of extends at this cadence, since
   * the engine subtracts the spend before it lets a job run.
   */
  cadence?: { readonly gapLedgers: number; readonly spent30Stroops: bigint | undefined },
  /** The contract's latest real pull, from `GET /jobs`. */
  lastPullStroops?: bigint,
): { readonly perJobMaxStroops: bigint; readonly per30DaysMaxStroops: bigint } | undefined {
  const estimate = pullAmountStroops({ simulatedRentStroops: rentStroops, retryMarginStroops });
  const pull = pullAmountStroops({
    simulatedRentStroops: withHeadroomStroops(rentStroops),
    retryMarginStroops,
  });
  if (estimate === undefined || pull === undefined || capStroops === undefined) return undefined;
  const base =
    lastPullStroops !== undefined && lastPullStroops > estimate.totalStroops
      ? lastPullStroops
      : estimate.totalStroops;
  const perJob = perJobDefaultStroops(base);
  const perExtend = roundUp(pull.totalStroops, BUDGET_STEP_STROOPS);
  const atLeastPerJob = (n: bigint): bigint => (n < perJob ? perJob : n);
  if (cadence !== undefined && cadence.gapLedgers > 0) {
    const spent = cadence.spent30Stroops ?? 0n;
    const month = spent + perExtend * BigInt(extendsPerMonth(cadence.gapLedgers));
    // The engine lets a job run only while per 30 days − spent ≥ per job, so the
    // floor is per job plus the spend, not per job alone: "Use suggested amount"
    // left fatih's mainnet row one 0.0025 XLM fee short of a job (25 Dec 2026).
    const floor = roundUp(perJob + spent, BUDGET_STEP_STROOPS);
    const wanted = roundUp(month, BUDGET_STEP_STROOPS);
    return {
      perJobMaxStroops: perJob,
      per30DaysMaxStroops: wanted < floor ? floor : wanted,
    };
  }
  const wanted = perExtend * extendsToCover;
  return {
    perJobMaxStroops: perJob,
    per30DaysMaxStroops: atLeastPerJob(wanted > capStroops ? capStroops : wanted),
  };
}

/**
 * The line under Per job: today's estimate as its three parts, and where the
 * default came from. Rent, fee and margin stay three figures (spec F).
 */
export function perJobEstimateText(
  rentStroops: bigint,
  retryMarginStroops: bigint | undefined,
  lastPullStroops?: bigint,
): string {
  const e = pullAmountStroops({ simulatedRentStroops: rentStroops, retryMarginStroops });
  if (e === undefined) return BUDGET_HEADROOM_TEXT;
  const f = (n: bigint): string => formatCount(n);
  const est = `Estimate today: rent ${f(e.rentStroops)} + fee ${f(e.feeStroops)} + margin ${f(
    e.marginStroops,
  )} = ${f(e.totalStroops)} stroops.`;
  const from =
    lastPullStroops !== undefined && lastPullStroops > e.totalStroops
      ? `the last pull, ${f(lastPullStroops)}`
      : 'the estimate';
  return `${est} Suggested: 2× ${from}, or it plus ${f(PER_JOB_ROOM_STROOPS)}, whichever is larger, so a few late ticks still fit.`;
}

/**
 * How long a per-30-days budget lasts at this row's cadence (CEF, 28 Nov): one
 * extend adds about extendTo − actBelow ledgers, so jobs come that often. Said
 * as a check, not a silent default: fatih's 1.2M per 30 days covered about 1.5
 * days. Empty when the figures are not usable.
 */
export function per30CoverageText(
  per30: bigint | undefined,
  perJob: bigint | undefined,
  thresholdLedgers: number,
  extendToLedgers: number,
  /** Already spent in the window: only what is left pays for jobs. */
  spent30: bigint = 0n,
): string {
  const gap = extendToLedgers - thresholdLedgers;
  if (per30 === undefined || perJob === undefined || perJob <= 0n || gap <= 0) return '';
  const monthLedgers = Math.round((30 * 86_400) / SECONDS_PER_LEDGER);
  const needed = Math.max(1, Math.ceil(monthLedgers / gap));
  const left = per30 > spent30 ? per30 - spent30 : 0n;
  const jobs = Number(left / perJob);
  if (jobs >= needed)
    return `Covers 30 days at this cadence (about ${formatCount(needed)} extends).`;
  const days = (jobs * gap * SECONDS_PER_LEDGER) / 86_400;
  const said =
    days < 1 ? 'less than a day' : `about ${days < 10 ? days.toFixed(1) : Math.floor(days)} days`;
  return `Covers ${said} at this cadence: ${formatCount(jobs)} of about ${formatCount(needed)} extends in 30 days.`;
}

/** The stepper's top (fatih, 28 Nov: 10 was too few to last through DoD-2). */
export const MAX_EXTENDS = 100;

/**
 * The stepper's next value: by 1 up to 10, by 5 above it, within 1..MAX_EXTENDS,
 * so 30 extends is a few clicks, not twenty-eight.
 */
export function stepExtends(now: number, direction: 1 | -1): number {
  const by = (direction === 1 ? now >= 10 : now > 10) ? 5 : 1;
  const next = now + direction * by;
  const snapped = next > 10 ? Math.round(next / 5) * 5 : next;
  return Math.min(MAX_EXTENDS, Math.max(1, snapped));
}

/** Extends in 30 days when each adds `gapLedgers` ledgers: at least 1. */
export function extendsPerMonth(gapLedgers: number): number {
  const monthLedgers = Math.round((30 * 86_400) / SECONDS_PER_LEDGER);
  return Math.max(1, Math.ceil(monthLedgers / gapLedgers));
}

/**
 * Under per 30 days: what was already spent, and a prompt when what is left
 * is less than one job, so the engine would skip the contract (fatih, 28 Nov:
 * 0.48 XLM against 1.34 XLM spent). Unknown spend is said, never taken as 0.
 */
export function spentHtml(
  per30: bigint | undefined,
  perJob: bigint | undefined,
  spent30: bigint | undefined,
  index: number,
): string {
  if (spent30 === undefined)
    return '<span class="small muted">The last 30 days of spend for this contract is not known here, so this budget is not checked against it.</span>';
  const spent = `${exactXlm(spent30).xlm} spent in the last 30 days.`;
  if (per30 === undefined || perJob === undefined || per30 - spent30 >= perJob)
    return `<span class="small muted">${esc(spent)}</span>`;
  return promptHtml(
    `${spent} This budget leaves less than one job, so the engine would skip this contract.`,
    `<button type="button" data-auto-use-suggested-30="${index}">Use suggested amount</button>`,
  );
}

/** Whether per 30 days leaves less than one job after what was spent. Unknown spend: no. */
export function per30Short(
  per30: bigint | undefined,
  perJob: bigint | undefined,
  spent30: bigint | undefined,
): boolean {
  return (
    per30 !== undefined && perJob !== undefined && spent30 !== undefined && per30 - spent30 < perJob
  );
}

/**
 * How long the cap lasts at the chosen rows' cadence: extends × the ledgers
 * one extend adds, for the row that runs out first (CEF, 28 Nov: 10 extends
 * covered about 5 days). Flagged when it is under 30 days.
 */
export function capLastsHtml(
  rows: readonly {
    readonly thresholdLedgers?: number | undefined;
    readonly extendToLedgers?: number | undefined;
  }[],
  extendsToCover: bigint | undefined,
): string {
  if (extendsToCover === undefined) return '';
  const gaps = rows
    .map((r) => (r.extendToLedgers ?? 0) - (r.thresholdLedgers ?? 0))
    .filter((g) => g > 0);
  if (gaps.length === 0) return '';
  const days = (Number(extendsToCover) * Math.min(...gaps) * SECONDS_PER_LEDGER) / 86_400;
  const said =
    days < 1 ? 'less than a day' : `about ${days < 10 ? days.toFixed(1) : Math.floor(days)} days`;
  return days < 30
    ? `<span class="small cap-short">Lasts ${said} at this cadence, so it runs out within 30 days. Raise Extends to cover to last longer.</span>`
    : `<span class="small muted">Lasts ${said} at this cadence.</span>`;
}

/** A budget typed in XLM, as whole stroops; undefined when it is not an amount. */
export function parseBudgetXlm(text: string): bigint | undefined {
  const parsed = parseXlmAmount(text);
  return parsed.ok ? parsed.stroops : undefined;
}

/**
 * Under a per-job budget below today's rent and fee: the next extend would
 * fail. One action, the suggested amount (spec F). Empty otherwise.
 */
export function budgetLowHtml(
  perJob: bigint | undefined,
  floorStroops: bigint,
  index: number,
): string {
  if (perJob === undefined || perJob >= floorStroops) return '';
  return promptHtml(
    `Below today's rent and fee (${formatCount(Number(floorStroops))} stroops). The next extend would fail.`,
    `<button type="button" data-auto-use-suggested="${index}">Use suggested amount</button>`,
  );
}

/** Whole stroops above zero, or undefined. Commas are accepted and nothing is coerced. */
export function parseStroops(text: string): bigint | undefined {
  const t = text.trim().replace(/,/g, '');
  return /^[1-9]\d*$/.test(t) ? BigInt(t) : undefined;
}

export const BUDGET_RULE_TEXT = 'Per job cannot be more than per 30 days, and neither can be 0.';

/** The API's own budget rule, said before the request instead of after. */
export function budgetProblem(
  perJob: bigint | undefined,
  per30: bigint | undefined,
): string | undefined {
  if (perJob === undefined || per30 === undefined || perJob > per30) return BUDGET_RULE_TEXT;
  return undefined;
}

export interface AutopilotRow {
  readonly contractId: string;
  readonly label: string | undefined;
  readonly thresholdLedgers: number;
  readonly extendToLedgers: number;
  readonly perJobMaxStroops: bigint;
  readonly per30DaysMaxStroops: bigint;
  /** Today's rent plus fee: below it, the next extend fails. */
  readonly floorStroops: bigint;
  /** The engine's net 30-day spend for this item; undefined when the API did not say. */
  readonly spent30Stroops?: bigint;
  /** The line under Per job (`perJobEstimateText`). */
  readonly estimateText?: string;
}

/**
 * The line under a budget field: the typed stroops grouped, and the XLM they
 * are. Nothing when the field does not hold a whole number of stroops, since
 * the row's own refusal says why when the person turns autopilot on.
 */
export function budgetFigure(stroops: bigint | undefined): string {
  if (stroops === undefined || stroops < 0n) return '';
  return `= ${exactXlm(stroops).stroops}`;
}

/** A stroops figure as the XLM an input shows, exact. */
export const xlmValue = (stroops: bigint): string =>
  stroopsToXlm(stroops.toString() as `${bigint}`);

export function autopilotRowsHtml(rows: readonly AutopilotRow[]): string {
  return `<p class="small muted">${esc(BUDGET_RULE_TEXT)}</p>
    <div class="table-wrap"><table>
      <thead><tr><th scope="col">Contract</th><th scope="col">Act below</th><th scope="col">Extend to</th><th scope="col">Per-job budget, XLM</th><th scope="col">Per 30 days, XLM</th></tr></thead>
      <tbody>${rows
        .map((r, index) => {
          const who = r.label ?? r.contractId;
          const name = r.label
            ? `${esc(r.label)} <span class="small muted mono">${esc(short(r.contractId))}</span>`
            : `<span class="mono" title="${esc(r.contractId)}">${esc(short(r.contractId))}</span>`;
          return `<tr data-auto-index="${index}">
            <td data-label="Contract">${name}<br /><span class="small" data-auto-result aria-live="polite"></span></td>
            <td class="mono" data-label="Act below">${esc(formatCount(r.thresholdLedgers))}</td>
            <td class="mono" data-label="Extend to">${esc(formatCount(r.extendToLedgers))}</td>
            <td data-label="Per-job budget, XLM"><input class="mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" size="10" data-auto-per-job="${index}" aria-label="Per-job budget in XLM, ${esc(who)}" value="${esc(xlmValue(r.perJobMaxStroops))}" /><br /><span class="small muted mono" data-auto-fmt>${esc(budgetFigure(r.perJobMaxStroops))}</span><br /><span class="small muted">${esc(r.estimateText ?? BUDGET_HEADROOM_TEXT)}</span><div data-auto-low>${budgetLowHtml(r.perJobMaxStroops, r.floorStroops, index)}</div></td>
            <td data-label="Per 30 days, XLM"><input class="mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" size="10" data-auto-per-30="${index}" aria-label="Per 30 days in XLM, ${esc(who)}" value="${esc(xlmValue(r.per30DaysMaxStroops))}" /><br /><span class="small muted mono" data-auto-fmt>${esc(budgetFigure(r.per30DaysMaxStroops))}</span><br /><div data-auto-spent>${spentHtml(r.per30DaysMaxStroops, r.perJobMaxStroops, r.spent30Stroops, index)}</div><span class="small" data-auto-cadence>${esc(per30CoverageText(r.per30DaysMaxStroops, r.perJobMaxStroops, r.thresholdLedgers, r.extendToLedgers, r.spent30Stroops))}</span></td>
          </tr>`;
        })
        .join('')}</tbody></table></div>`;
}

export type AutopilotOnOutcome =
  { readonly kind: 'on' } | Exclude<ApiOutcome<unknown>, { kind: 'ok' }>;

/** The floor the API named, when it named one. Never a number typed into the client. */
export function floorFrom(outcome: AutopilotOnOutcome): number | undefined {
  if (outcome.kind !== 'error' || outcome.code !== 'THRESHOLD_BELOW_FLOOR') return undefined;
  const floor = outcome.details?.floorLedgers;
  return typeof floor === 'number' && Number.isInteger(floor) && floor > 0 ? floor : undefined;
}

export const THRESHOLD_UNPUBLISHED_TEXT =
  'Autopilot cannot be turned on yet: the engine has not published its threshold. Your allowance is approved and stays on chain.';

/** One line under one row. `On.` or the API's refusal, never a guess. */
export function autopilotOnOutcomeHtml(outcome: AutopilotOnOutcome): string {
  if (outcome.kind === 'on') return '<span class="muted">On.</span>';
  const floor = floorFrom(outcome);
  if (floor !== undefined)
    return `<span class="crit-ink">The engine acts no earlier than ${esc(formatCount(floor))} ledgers left. Use ${esc(
      formatCount(floor),
    )}?</span> <button class="secondary" type="button" data-auto-use-floor="${floor}">Use ${esc(
      formatCount(floor),
    )}</button>`;
  if (outcome.kind === 'unavailable')
    return '<span class="crit-ink">The Evergreen API did not answer, so autopilot is still off for this contract.</span>';
  if (outcome.code === 'UPSTREAM_UNAVAILABLE' && outcome.status === 503)
    return `<span class="crit-ink">${esc(THRESHOLD_UNPUBLISHED_TEXT)}</span>`;
  if (outcome.code === 'UNAUTHENTICATED')
    return '<span class="crit-ink">This browser is no longer signed in, so autopilot is still off. <a href="/login/">Sign in</a> and try again.</span>';
  if (outcome.code === 'NETWORK_NOT_WRITABLE')
    return '<span class="crit-ink">Autopilot is not open on this network here yet, so it is still off.</span>';
  return `<span class="crit-ink">The API did not turn autopilot on (${esc(outcome.code)}), so it is still off for this contract.</span>`;
}

export const MARGIN_UNSET_TEXT =
  'The safety margin is not set, so this page will not name an allowance amount and will not ask you to sign one.';

/**
 * Every reason the sign button is off, one sentence each, in the order the
 * person fixes them. Each names its own cause: a page that has not been
 * connected yet must not say the margin is unset (Fatih's preview reload,
 * 2026-11-23).
 */
export function approveOffReasons(s: {
  readonly spenderSet: boolean;
  readonly marginSet: boolean;
  readonly connected: boolean;
  readonly read: boolean;
  readonly linked: boolean;
  readonly capNamed: boolean;
}): string[] {
  const reasons: string[] = [];
  if (!s.spenderSet) reasons.push(SPENDER_UNSET_TEXT);
  if (!s.marginSet) reasons.push(MARGIN_UNSET_TEXT);
  if (!s.connected) {
    reasons.push('Connect your wallet in step 1.');
    return reasons;
  }
  if (!s.linked)
    reasons.push(
      'This wallet is not linked to your account, so an allowance from it is one autopilot cannot use.',
    );
  if (s.spenderSet && !s.read)
    reasons.push(
      'The allowance has not been read, so the expiry ledger and its date are not known.',
    );
  if (s.marginSet && !s.capNamed)
    reasons.push('Choose at least one contract in step 2, or enter rent by hand, to name a cap.');
  return reasons;
}

/**
 * Directly under a grey Sign button (DES spec D, 2026-11-28): the first thing
 * missing, as a prompt with its fix. Empty when nothing is missing. While rent
 * is still being simulated it says so, plainly, with no prompt border.
 */
export function signBlockHtml(s: {
  readonly spenderSet: boolean;
  readonly marginSet: boolean;
  readonly connected: boolean;
  readonly read: boolean;
  readonly linked: boolean;
  readonly capNamed: boolean;
  readonly simulating: boolean;
}): string {
  if (!s.spenderSet) return promptHtml(SPENDER_UNSET_TEXT);
  if (!s.marginSet) return promptHtml(MARGIN_UNSET_TEXT);
  if (!s.connected)
    return promptHtml(
      'Connect your wallet first.',
      '<button type="button" data-connect>Connect Varial</button>',
    );
  if (!s.linked)
    return promptHtml(
      'This wallet is not linked to your account, so autopilot cannot use its allowance.',
      '<a class="pill" href="/login/">Link it on Sign in</a>',
    );
  if (!s.capNamed && s.simulating)
    return '<p class="small" role="status" data-sign-wait>Reading rent…</p>';
  if (!s.capNamed)
    return promptHtml(
      'Choose or add at least one contract in step 2.',
      '<button type="button" data-goto-step2>Go to step 2</button>',
    );
  if (!s.read)
    return promptHtml(
      'The allowance has not been read yet, so its expiry ledger is not known. Reload the page in a moment.',
    );
  return '';
}

/**
 * Beside the stepper: the cap computed from the chosen rows, in XLM at display
 * size and exact, stroops under it (DES spec F). Empty is said quietly.
 */
export function capLiveHtml(cap: CapEstimate | undefined, lasts = ''): string {
  const amount = cap?.amountStroops;
  if (amount === undefined)
    return '<span class="small muted">No cap yet. Choose or add a contract.</span>';
  const exact = exactXlm(amount);
  return `<span class="cap-live-xlm">Cap ${esc(exact.xlm)}</span><span class="cap-live-stroops mono">${esc(exact.stroops)}</span><span class="small muted">${esc(BUDGET_HEADROOM_TEXT)}</span>${lasts}`;
}

export const STALE_SETTINGS_TEXT =
  'Act below or Extend to changed after these budgets were set, so nothing was saved for this contract. Check the row, then press Turn on again.';

/**
 * Whether step 2's row no longer matches the step D row about to be sent:
 * changed settings, or a rent still being read. Sending then would save
 * values the person no longer sees (CEF, 28 Nov).
 */
export function staleSettingsProblem(
  fresh:
    | {
        readonly thresholdLedgers: number | undefined;
        readonly extendToLedgers: number | undefined;
        readonly rent: { readonly kind: string };
      }
    | undefined,
  sent: { readonly thresholdLedgers: number; readonly extendToLedgers: number },
): boolean {
  return (
    fresh === undefined ||
    fresh.rent.kind === 'simulating' ||
    fresh.thresholdLedgers !== sent.thresholdLedgers ||
    fresh.extendToLedgers !== sent.extendToLedgers
  );
}

/**
 * Under a row's rent: when one extend at this Extend to costs more than the
 * allowance on chain, say so before anything is signed (fatih, 28 Nov: Extend
 * to 5,000,000 is about 4.7 XLM an extend against a 0.48 XLM allowance).
 */
export function costWarningHtml(
  rentStroops: bigint | undefined,
  retryMarginStroops: bigint | undefined,
  allowanceStroops: bigint | undefined,
): string {
  if (rentStroops === undefined || allowanceStroops === undefined) return '';
  const pull = budgetFloorStroops(rentStroops) + (retryMarginStroops ?? 0n);
  if (pull <= allowanceStroops) return '';
  return promptHtml(
    `One extend at this Extend to pulls about ${exactXlm(pull).xlm}, more than your allowance of ${exactXlm(allowanceStroops).xlm}. Lower Extend to, or sign the larger cap in step 3.`,
  );
}
