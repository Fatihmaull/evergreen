/**
 * Stage 2 of PH2-E4-04: the Postgres side of the hosted money path, under 0008's
 * `eg_scheduler` grants (plus 0016's `shortfall_stroops`).
 *
 * - **Enqueue.** One autopilot job per due (user, contract) per window, and never a second one
 *   while an earlier job for the same pair is still `queued` or `pulled`. The window is
 *   `floor(observed ledger / 180)`, 180 ledgers being one 15-minute tick (design §7).
 * - **Resume.** Open jobs are read back oldest first, so a job interrupted at any step continues
 *   from what was persisted, never from the start.
 * - **Save.** The job's new state and its ledger rows go to the database **in one transaction**
 *   (`HostedJobPorts.save`), so a crash cannot leave a `pulled` job without its `pull` row or a
 *   half-written settle.
 * - **Submitted hashes** (0006). The chain port records a transaction's hash and expiry before it
 *   sends, so a resumed step asks the chain about that hash instead of sending a second one.
 *
 * Nothing here logs a payer, user or contract.
 */
import type {
  HostedJobSnapshot,
  LedgerWrite,
  PreflightRecord,
} from '@evergreen/engine/dist/money-path.js';

export interface Statement {
  readonly text: string;
  readonly params: readonly unknown[];
}
export type Query = (
  text: string,
  params: readonly unknown[],
) => Promise<readonly Record<string, unknown>[]>;
/** Runs every statement in one transaction, or none of them. */
export type Transaction = (statements: readonly Statement[]) => Promise<void>;

/** Ledgers per 15-minute tick at ~5 s per ledger (design §7). */
export const AUTOPILOT_WINDOW_LEDGERS = 180;

export function autopilotWindow(observedLedger: number): bigint {
  if (!Number.isSafeInteger(observedLedger) || observedLedger < 0)
    throw new RangeError('invalid observed ledger');
  return BigInt(Math.floor(observedLedger / AUTOPILOT_WINDOW_LEDGERS));
}

/** The networks a money pass can serve (fase B3c). Each pass reads and writes only its own. */
export type HostedNetwork = 'testnet' | 'mainnet';

export interface EnqueueItem {
  readonly userId: string;
  readonly contractId: string;
  readonly payerAccount: string;
}

/**
 * At most one job per (user, contract, window) through `jobs_autopilot_uq` (0012), and none while
 * the pair already has an open job from an earlier window.
 */
export const ENQUEUE_SQL = `INSERT INTO jobs (user_id, network, contract_id, kind, payer_account, autopilot_window)
SELECT $1::uuid, $5::text, $2::text, 'autopilot', $3::text, $4::bigint
WHERE NOT EXISTS (
  SELECT 1 FROM jobs
  WHERE user_id = $1::uuid AND network = $5::text AND contract_id = $2::text
    AND status IN ('queued', 'pulled')
)
ON CONFLICT (user_id, network, contract_id, autopilot_window) WHERE kind = 'autopilot' DO NOTHING
RETURNING id`;

export async function enqueueAutopilotJobs(
  query: Query,
  items: readonly EnqueueItem[],
  window: bigint,
  network: HostedNetwork = 'testnet',
): Promise<number> {
  let created = 0;
  for (const item of items) {
    const rows = await query(ENQUEUE_SQL, [
      item.userId,
      item.contractId,
      item.payerAccount,
      window.toString(),
      network,
    ]);
    created += rows.length;
  }
  return created;
}

const JOB_COLUMNS = `id, user_id, network, contract_id, kind, payer_account, status,
  pull_tx_hash, pull_amount, pull_submitted_hash, extend_tx_hash, extend_rent_charged,
  refund_tx_hash, shortfall_stroops`;

/**
 * How long a claim holds a job, in seconds. Cron and `POST /tick` can overlap;
 * the design's queue consumer (`max_concurrency = 1`) is not what runs. A claim
 * is `jobs.attempts` (0 = free, 1 = held) plus `updated_at` as the lease.
 * `attempts` was never written by the money path; it is the claim flag, not a
 * retry count. A save refreshes `updated_at`, so work in progress keeps the
 * lease, and a runner that stops releases it when this many seconds pass.
 */
export const JOB_CLAIM_LEASE_SECONDS = 600;

export const OPEN_JOBS_SQL = `SELECT ${JOB_COLUMNS} FROM jobs
WHERE network = $2::text AND kind IN ('autopilot', 'extend-now') AND status IN ('queued', 'pulled')
  AND (attempts = 0 OR updated_at < now() - make_interval(secs => ${JOB_CLAIM_LEASE_SECONDS}))
ORDER BY created_at, id
LIMIT $1`;

/**
 * Take one open job, or take nothing. Two runners that both read the row
 * serialize on the update: the second sees `attempts = 1` and a fresh
 * `updated_at`, matches zero rows, and must not submit.
 */
export const CLAIM_JOB_SQL = `UPDATE jobs
SET attempts = 1, updated_at = now()
WHERE id = $1::uuid
  AND status IN ('queued', 'pulled')
  AND (attempts = 0 OR updated_at < now() - make_interval(secs => $2::int))
RETURNING id::text AS id`;

export async function claimJob(
  query: Query,
  id: string,
  leaseSeconds = JOB_CLAIM_LEASE_SECONDS,
): Promise<boolean> {
  if (!Number.isSafeInteger(leaseSeconds) || leaseSeconds < 1 || leaseSeconds > 3600) {
    throw new RangeError('invalid claim lease');
  }
  const rows = await query(CLAIM_JOB_SQL, [id, leaseSeconds]);
  return rows.length === 1;
}

/**
 * Other extend-now jobs of this user on this contract that pulled in the rolling 24 hours
 * (core's `EXTEND_NOW_DAILY_LIMIT` counts only jobs that pulled, plan §3.3). `$1` user,
 * `$2` contract, `$3` this job, which is never counted against itself.
 */
export const EXTEND_NOW_USED_SQL = `SELECT count(*)::int AS used FROM jobs
WHERE user_id = $1::uuid AND network = $4::text AND contract_id = $2 AND kind = 'extend-now'
  AND id <> $3::uuid AND pulled_at IS NOT NULL AND pulled_at > now() - interval '24 hours'`;

export async function extendNowUsedToday(query: Query, job: HostedJobSnapshot): Promise<number> {
  const rows = await query(EXTEND_NOW_USED_SQL, [job.userId, job.contractId, job.id, job.network]);
  const used = rows[0]?.['used'];
  const n = typeof used === 'string' ? Number(used) : used;
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) throw new Error('JOB_ROW_SHAPE');
  return n;
}

/**
 * Stroops pulled on one network in the rolling 24 hours (fase B3c, the mainnet daily cap). Counts
 * every confirmed pull, refunded or not: the cap bounds what the engine may move, not what it keeps.
 */
export const PULLED_LAST_24H_SQL = `SELECT coalesce(sum(pull_amount), 0)::text AS pulled
FROM jobs
WHERE network = $1::text AND pull_tx_hash IS NOT NULL AND pulled_at > now() - interval '24 hours'`;

export async function pulledLast24h(query: Query, network: HostedNetwork): Promise<bigint> {
  const rows = await query(PULLED_LAST_24H_SQL, [network]);
  const raw = rows[0]?.['pulled'];
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) throw new Error('JOB_ROW_SHAPE');
  return BigInt(raw);
}

export const LOAD_JOB_SQL = `SELECT ${JOB_COLUMNS} FROM jobs WHERE id = $1::uuid`;

const text = (v: unknown): string => {
  if (typeof v !== 'string') throw new Error('JOB_ROW_SHAPE');
  return v;
};
const textOrNull = (v: unknown): string | null => (v === null ? null : text(v));
const stroopsOrNull = (v: unknown): bigint | null => {
  if (v === null) return null;
  if (typeof v === 'number' && Number.isSafeInteger(v)) return BigInt(v);
  if (typeof v === 'string' && /^\d+$/.test(v)) return BigInt(v);
  throw new Error('JOB_ROW_SHAPE');
};
const STATUSES = new Set([
  'queued',
  'preflight-failed',
  'pulled',
  'extended',
  'refunded',
  'failed',
]);

export function rowToSnapshot(row: Readonly<Record<string, unknown>>): HostedJobSnapshot {
  const status = text(row['status']);
  const kind = text(row['kind']);
  if (!STATUSES.has(status) || (kind !== 'autopilot' && kind !== 'extend-now'))
    throw new Error('JOB_ROW_SHAPE');
  return {
    id: text(row['id']),
    userId: text(row['user_id']),
    network: text(row['network']),
    contractId: text(row['contract_id']),
    kind,
    payerAccount: text(row['payer_account']),
    status: status as HostedJobSnapshot['status'],
    pullTxHash: textOrNull(row['pull_tx_hash']),
    pullAmountStroops: stroopsOrNull(row['pull_amount']),
    pullSubmittedHash: textOrNull(row['pull_submitted_hash']),
    extendTxHash: textOrNull(row['extend_tx_hash']),
    extendRentChargedStroops: stroopsOrNull(row['extend_rent_charged']),
    refundTxHash: textOrNull(row['refund_tx_hash']),
    shortfallStroops: stroopsOrNull(row['shortfall_stroops']),
  };
}

export async function openJobs(
  query: Query,
  limit: number,
  network: HostedNetwork = 'testnet',
): Promise<HostedJobSnapshot[]> {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('invalid job limit');
  return (await query(OPEN_JOBS_SQL, [limit, network])).map(rowToSnapshot);
}

export async function loadJob(query: Query, id: string): Promise<HostedJobSnapshot> {
  const rows = await query(LOAD_JOB_SQL, [id]);
  if (rows.length !== 1) throw new Error('JOB_NOT_FOUND');
  return rowToSnapshot(rows[0]!);
}

const dec = (v: bigint | null): string | null => (v === null ? null : v.toString(10));

/**
 * The job's new state. `pulled_at` is set once, with the pull hash (schema CHECK pairs them),
 * and only the columns 0008/0016 grant to `eg_scheduler` are written.
 */
/** `jobs.preflight` as JSON text, or null to keep the stored value. Stroops as decimal strings. */
function preflightJson(record: PreflightRecord | null | undefined): string | null {
  if (record === undefined || record === null) return null;
  return JSON.stringify({
    ok: record.ok,
    ...(record.reason === undefined ? {} : { reason: record.reason }),
    ...(record.rentStroops === undefined ? {} : { rentStroops: record.rentStroops.toString(10) }),
  });
}

export function saveStatements(next: HostedJobSnapshot, rows: readonly LedgerWrite[]): Statement[] {
  const update: Statement = {
    text: `UPDATE jobs SET
  status = $2::job_status,
  updated_at = now(),
  pull_tx_hash = $3,
  pulled_at = CASE WHEN $3::text IS NULL THEN NULL ELSE coalesce(pulled_at, now()) END,
  pull_amount = $4::numeric,
  extend_tx_hash = $5,
  extend_rent_charged = $6::numeric,
  refund_tx_hash = $7,
  shortfall_stroops = $8::numeric,
  preflight = CASE WHEN $9::jsonb IS NULL THEN preflight
                   ELSE $9::jsonb || jsonb_build_object('at', now()) END,
  refund_amount = coalesce($10::numeric, refund_amount)
WHERE id = $1::uuid AND status IN ('queued', 'pulled')`,
    params: [
      next.id,
      next.status,
      next.pullTxHash,
      dec(next.pullAmountStroops),
      next.extendTxHash,
      dec(next.extendRentChargedStroops),
      next.refundTxHash,
      dec(next.shortfallStroops),
      preflightJson(next.preflight),
      dec(next.refundAmountStroops ?? null),
    ],
  };
  const inserts = rows.map((row): Statement => ({
    text: `INSERT INTO fee_ledger (job_id, network, wallet, contract_id, kind, amount, tx_hash)
SELECT $1::uuid, $2, $3, $4, $5::ledger_kind, $6::numeric, $7
WHERE EXISTS (SELECT 1 FROM jobs WHERE id = $1::uuid AND status = $8::job_status)`,
    params: [
      row.jobId,
      row.network,
      row.wallet,
      row.contractId,
      row.kind,
      row.amountStroops.toString(10),
      row.txHash,
      next.status,
    ],
  }));
  return [update, ...inserts];
}

export type SubmitStep = 'pull' | 'extend' | 'refund';

export interface SubmittedTx {
  readonly hash: string;
  /** Unix seconds: the transaction's `maxTime`. After it the hash can never be included. */
  readonly expiresAt: number;
  /** Pull only: stroops the envelope moves. Kept in `pull_amount` (no new column). */
  readonly amountStroops?: bigint;
}

/** Where the chain port keeps a step's submitted hash (0006 columns). */
export interface SubmittedStore {
  read(step: SubmitStep): Promise<SubmittedTx | null>;
  /**
   * Writes the hash only while the column is still null. `false` means another
   * runner already recorded one: the caller must not send.
   */
  record(step: SubmitStep, tx: SubmittedTx): Promise<boolean>;
  /** Clears the hash only when it is still `hash`, so one runner cannot drop another's. */
  clear(step: SubmitStep, hash: string): Promise<void>;
}

const STEP_COLUMNS: Record<SubmitStep, readonly [string, string]> = {
  pull: ['pull_submitted_hash', 'pull_submitted_expires_at'],
  extend: ['extend_submitted_hash', 'extend_submitted_expires_at'],
  refund: ['refund_submitted_hash', 'refund_submitted_expires_at'],
};

export function pgSubmittedStore(query: Query, jobId: string): SubmittedStore {
  return {
    async read(step) {
      const [hash, expires] = STEP_COLUMNS[step];
      const amount = step === 'pull' ? ', pull_amount AS amount' : '';
      const rows = await query(
        `SELECT ${hash} AS hash, extract(epoch FROM ${expires})::bigint AS expires${amount} FROM jobs WHERE id = $1::uuid`,
        [jobId],
      );
      const row = rows[0];
      if (row === undefined || row['hash'] === null) return null;
      const expiresAt = Number(row['expires']);
      if (!Number.isSafeInteger(expiresAt)) throw new Error('JOB_ROW_SHAPE');
      const amountStroops = step === 'pull' ? stroopsOrNull(row['amount']) : null;
      return {
        hash: text(row['hash']),
        expiresAt,
        ...(amountStroops === null ? {} : { amountStroops }),
      };
    },
    async record(step, tx) {
      const [hash, expires] = STEP_COLUMNS[step];
      const rows =
        step === 'pull' && tx.amountStroops !== undefined
          ? await query(
              `UPDATE jobs SET ${hash} = $2, ${expires} = to_timestamp($3), pull_amount = $4::numeric, updated_at = now()
WHERE id = $1::uuid AND ${hash} IS NULL AND status IN ('queued', 'pulled')
RETURNING id`,
              [jobId, tx.hash, tx.expiresAt, tx.amountStroops.toString(10)],
            )
          : await query(
              `UPDATE jobs SET ${hash} = $2, ${expires} = to_timestamp($3), updated_at = now()
WHERE id = $1::uuid AND ${hash} IS NULL AND status IN ('queued', 'pulled')
RETURNING id`,
              [jobId, tx.hash, tx.expiresAt],
            );
      return rows.length === 1;
    },
    async clear(step, hash) {
      const [column, expires] = STEP_COLUMNS[step];
      await query(
        `UPDATE jobs SET ${column} = NULL, ${expires} = NULL, updated_at = now()
WHERE id = $1::uuid AND ${column} = $2`,
        [jobId, hash],
      );
    },
  };
}
