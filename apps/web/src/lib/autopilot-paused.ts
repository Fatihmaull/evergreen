/**
 * "Autopilot is paused" (CEF, 2026-12-02, from the CANZ refusals of 1–2 Dec,
 * docs/evidence/2026-12-02-canz-preflight-refusals/). When an item's latest
 * autopilot job was refused at preflight for a reason the user has to fix,
 * the engine holds the item: a `budget` refusal until the cap is raised (or
 * every 6 hours), an `allowance-short` or `balance-short` one retried hourly.
 * Nothing else tells the user, so the item says it, with the one fix.
 *
 * Pure: the page reads `GET /jobs` once and passes what it got. A job list
 * that is not read yet, or holds no autopilot job for this item, shows no
 * banner, which is the same as before this banner existed.
 */
import {
  hostedFeeStroops,
  pullAmountStroops,
  stroopsToXlm,
} from '../../../../packages/core/src/index';
import type { ApiJob } from './activity-view';
import { ALLOWANCE_RETRY_MARGIN_STROOPS } from './allowance-cap';
import { esc, formatCount, short } from './format';
import type { JobsFact } from './overview-view';
import type { WatchItem } from './watchlist-view';

export type PauseReason = 'budget' | 'allowance-short' | 'balance-short';

const REASONS: ReadonlySet<string> = new Set<PauseReason>([
  'budget',
  'allowance-short',
  'balance-short',
]);

export interface Paused {
  readonly reason: PauseReason;
  readonly job: ApiJob;
  /** budget only: the refused job's rent + fee + margin. Undefined when the job carried no rent. */
  readonly neededStroops?: bigint;
  /** budget only: the item's per-job cap, when the API sent it. */
  readonly perJobMaxStroops?: bigint;
}

/** The item's latest autopilot job, by time. Undefined when none was read. */
export function latestAutopilotJob(
  jobs: readonly ApiJob[],
  contractId: string,
): ApiJob | undefined {
  let best: ApiJob | undefined;
  for (const j of jobs) {
    if (j.kind !== 'autopilot' || j.contractId !== contractId) continue;
    if (best === undefined || Date.parse(j.createdAt) > Date.parse(best.createdAt)) best = j;
  }
  return best;
}

const digits = (v: unknown): bigint | undefined =>
  typeof v === 'string' && /^\d+$/.test(v)
    ? BigInt(v)
    : typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
      ? BigInt(v)
      : undefined;

/** The per-job cap `GET /watchlist` sends under `autopilot.budget`. */
export function perJobCapOf(item: WatchItem): bigint | undefined {
  const a = item.autopilot as { budget?: { perJobMaxStroops?: unknown } };
  return digits(a.budget?.perJobMaxStroops);
}

/**
 * Paused, or not. Only while autopilot is on, and only when the refused job
 * was for the payer the item has now: a new payer is retried by the engine.
 */
export function autopilotPause(item: WatchItem, jobs: JobsFact): Paused | undefined {
  if (item.autopilot.enabled !== true || jobs.kind !== 'read') return undefined;
  const job = latestAutopilotJob(jobs.jobs, item.contractId);
  const reason = job?.steps.preflight?.reason;
  if (job === undefined || job.status !== 'preflight-failed' || !REASONS.has(reason ?? ''))
    return undefined;
  const payer = item.autopilot.payerWallet;
  if (typeof payer === 'string' && typeof job.payerWallet === 'string' && payer !== job.payerWallet)
    return undefined;
  if (reason !== 'budget') return { reason: reason as PauseReason, job };
  const rent = digits(job.steps.preflight?.rentStroops);
  const pull =
    rent === undefined
      ? undefined
      : pullAmountStroops({
          simulatedRentStroops: rent,
          retryMarginStroops: ALLOWANCE_RETRY_MARGIN_STROOPS,
        });
  const cap = perJobCapOf(item);
  return {
    reason: 'budget',
    job,
    ...(pull === undefined ? {} : { neededStroops: pull.totalStroops }),
    ...(cap === undefined ? {} : { perJobMaxStroops: cap }),
  };
}

const xlm = (s: bigint): string => stroopsToXlm(s.toString() as `${bigint}`);

export const PAUSE_REASON_TEXT: Record<PauseReason, string> = {
  budget: 'the next extend costs more than its budget',
  'allowance-short': 'the allowance is too low or has expired',
  'balance-short': 'the paying wallet does not hold enough XLM',
};

type Link = (href: string, text: string) => string;
const anchor: Link = (href, text) => `<a href="${esc(href)}">${text}</a>`;
const plain: Link = (_href, text) => text;

/** The one-line fix, as HTML. */
export function pauseFixHtml(p: Paused, contractId: string, payer?: string): string {
  return pauseFix(p, contractId, payer, anchor);
}

/** The same line with no links (the bell's notice body: its title is the link). Still escaped HTML. */
export function pauseFixText(p: Paused, contractId: string, payer?: string): string {
  return pauseFix(p, contractId, payer, plain);
}

function pauseFix(p: Paused, contractId: string, payer: string | undefined, link: Link): string {
  const edit = `/dashboard/allowance/?for=${encodeURIComponent(contractId)}`;
  switch (p.reason) {
    case 'budget': {
      const need = p.neededStroops;
      // Over the per-job cap, or under it: then the 30-day budget is what ran out.
      if (need !== undefined && p.perJobMaxStroops !== undefined && need <= p.perJobMaxStroops)
        return `Raise ${link(edit, 'Per 30 days')}. This month's budget is used up.`;
      if (need === undefined)
        return `Raise ${link(edit, 'Per job')}. The refused estimate was not recorded.`;
      return `Raise ${link(edit, 'Per job')} to at least <span class="mono">${esc(
        xlm(need),
      )}</span> XLM (rent ${esc(breakdown(p))} = <span class="mono">${esc(
        formatCount(need),
      )}</span> stroops). It resumes on the next tick.`;
    }
    case 'allowance-short':
      return `${link(edit, 'Re-approve the allowance')}. Autopilot tries again every hour.`;
    case 'balance-short':
      return `Add XLM to the paying wallet${
        payer === undefined ? '' : ` <span class="mono">${esc(short(payer, 4, 4))}</span>`
      }. Autopilot tries again every hour.`;
  }
}

/** "rent R + fee F + margin M", from the refused job's own rent. */
function breakdown(p: Paused): string {
  const rent = digits(p.job.steps.preflight?.rentStroops);
  if (rent === undefined || ALLOWANCE_RETRY_MARGIN_STROOPS === undefined) return '';
  return `${formatCount(rent)} + fee ${formatCount(hostedFeeStroops(rent))} + margin ${formatCount(
    ALLOWANCE_RETRY_MARGIN_STROOPS,
  )}`;
}

/** The banner on an item. Empty when autopilot is not paused or the jobs were not read. */
export function pausedBannerHtml(item: WatchItem, jobs: JobsFact): string {
  const p = autopilotPause(item, jobs);
  if (p === undefined) return '';
  const payer = item.autopilot.enabled === true ? item.autopilot.payerWallet : undefined;
  return `<div class="paused-banner" role="status"><p><strong>Autopilot is paused:</strong> ${esc(
    PAUSE_REASON_TEXT[p.reason],
  )}.</p><p class="small">${pauseFixHtml(p, item.contractId, payer)}</p></div>`;
}
