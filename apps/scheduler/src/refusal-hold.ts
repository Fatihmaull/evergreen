/**
 * Backoff after a refusal the user has to fix (PH2-E4-04). Without it, a due item whose last job
 * was refused for its budget, allowance or balance gets a new job every 15-minute tick, refused
 * for the same reason. That is one `preflight-failed` row and one chain read per tick, and it
 * says nothing new.
 *
 * On 2026-12-01 fatih's preview contract got 35 such rows in under nine hours: `allowance-short`
 * from 17:00 UTC, then `budget` from 18:30. By then the contract had decayed far enough past its
 * act threshold that the estimate was above its per-job cap.
 *
 * The rule is per (user, contract), read from the pair's latest autopilot job. A held item is not
 * enqueued this tick; nothing else changes.
 *
 * - **`budget`: held while that job's own estimate is still over the item's caps.** The estimate
 *   is the refused job's simulated rent plus fee and margin, the same sum as the engine's
 *   (`pullAmountStroops`). While the contract waits, the extend it needs only grows, so an
 *   estimate that was over the cap stays over until the user raises the cap. Raising it releases
 *   the item on the next tick. After `BUDGET_RECHECK_MS` the item runs once anyway, so the user's
 *   view shows a fresh estimate.
 * - **`allowance-short`, `balance-short`: one try per `CHAIN_REFUSAL_RETRY_MS`.** The chain can
 *   change without the database seeing it (a new approve, a top-up), so the hold is time only.
 * - **Anything else is not held.** That covers a different payer, an engine-side refusal
 *   (`simulation-failed`, `margin-unset`), or a job with no recorded reason (closed as an orphan).
 */
import { pullAmountStroops } from '@evergreen-stellar/core';
import type { Query } from './hosted-store.js';

/** Re-run a budget-held item this often, so its refused estimate stays current. */
export const BUDGET_RECHECK_MS = 6 * 60 * 60 * 1000;
/** Retry an allowance- or balance-short item this often: four ticks. */
export const CHAIN_REFUSAL_RETRY_MS = 60 * 60 * 1000;

export const LAST_AUTOPILOT_JOB_SQL = `SELECT status, payer_account, preflight,
  (extract(epoch from created_at) * 1000)::float8 AS created_ms
FROM jobs
WHERE user_id = $1::uuid AND network = $3::text AND contract_id = $2 AND kind = 'autopilot'
ORDER BY created_at DESC, id DESC
LIMIT 1`;

export interface LastAutopilotJob {
  readonly status: string;
  readonly payerAccount: string;
  readonly reason: string | undefined;
  readonly rentStroops: bigint | undefined;
  readonly createdMs: number;
}

export interface HoldItem {
  readonly payerAccount: string;
  readonly perJobMaxStroops: bigint;
  readonly per30dRemainingStroops: bigint;
}

export type HoldVerdict = 'run' | 'held-budget' | 'held-chain';

export function holdAfterRefusal(
  last: LastAutopilotJob | undefined,
  item: HoldItem,
  retryMarginStroops: bigint | undefined,
  nowMs: number,
): HoldVerdict {
  if (last === undefined || last.status !== 'preflight-failed') return 'run';
  if (last.payerAccount !== item.payerAccount) return 'run';
  const age = nowMs - last.createdMs;
  if (!Number.isFinite(age) || age < 0) return 'run';
  if (last.reason === 'allowance-short' || last.reason === 'balance-short')
    return age < CHAIN_REFUSAL_RETRY_MS ? 'held-chain' : 'run';
  if (last.reason !== 'budget' || age >= BUDGET_RECHECK_MS) return 'run';
  if (last.rentStroops === undefined) return 'run';
  const estimate = pullAmountStroops({
    simulatedRentStroops: last.rentStroops,
    retryMarginStroops,
  })?.totalStroops;
  if (estimate === undefined) return 'run';
  return estimate > item.perJobMaxStroops || estimate > item.per30dRemainingStroops
    ? 'held-budget'
    : 'run';
}

function parseLast(row: Readonly<Record<string, unknown>>): LastAutopilotJob | undefined {
  const status = row['status'];
  const payer = row['payer_account'];
  const created = Number(row['created_ms']);
  if (typeof status !== 'string' || typeof payer !== 'string' || !Number.isFinite(created))
    return undefined;
  const pre = row['preflight'];
  const p = typeof pre === 'string' ? (JSON.parse(pre) as unknown) : pre;
  const obj = p !== null && typeof p === 'object' ? (p as Record<string, unknown>) : {};
  const reason = typeof obj['reason'] === 'string' ? obj['reason'] : undefined;
  const rent = obj['rentStroops'];
  const rentStroops =
    typeof rent === 'string' && /^\d{1,20}$/.test(rent) ? BigInt(rent) : undefined;
  return { status, payerAccount: payer, reason, rentStroops, createdMs: created };
}

export async function lastAutopilotJob(
  query: Query,
  userId: string,
  contractId: string,
  network: 'testnet' | 'mainnet' = 'testnet',
): Promise<LastAutopilotJob | undefined> {
  const rows = await query(LAST_AUTOPILOT_JOB_SQL, [userId, contractId, network]);
  return rows[0] === undefined ? undefined : parseLast(rows[0]);
}
