/**
 * F1/F2 user alerts for autopilot refusals (PH2-E4-05; Fatih, 2026-12-02, DoD-2 option A).
 *
 * The scheduler records an autopilot job refused at pre-flight with its reason, but the
 * scheduler cannot write `alert_outbox` (0011), so nothing told the user. DoD-2 counts these
 * refusals separately, not as failures, on the condition that **the user is alerted**. This
 * cron step does that, from the API Worker, which already owns the outbox and the mailer.
 *
 * - **Which refusals.** For each watched item with autopilot on, the pair's latest autopilot
 *   job. It counts when it was refused for a user-side reason (`budget`, `allowance-short`,
 *   `balance-short`), with the item's current payer, within `REFUSAL_LOOKBACK_SECONDS`.
 * - **One email per episode, not per refused job.** The event id is
 *   `refusal:<contract>:<reason>:<anchor>`, where the anchor is the id of the pair's last
 *   autopilot job that was not refused for this same reason. Later refusals in the same
 *   episode land on the same outbox row, so they cause no second email. A new reason, or a
 *   success followed by a new refusal, starts a new episode.
 * - **Budget detail.** The job records only `budget`; the email names the cap it hit (Per job, or
 *   what is left of Per 30 days, the engine order), judged against the caps when it is built.
 * - **Kinds.** `allowance-short` is `allowance_missing` (F2). `budget` and `balance-short` are
 *   `preflight_failed` (F1). Both are required alerts, and the detail line says what to change.
 * - Same gates as every user alert (`decideAlert`): `ALERTS_SEND` exactly `send`, recipient
 *   in `ALERTS_ALLOWLIST`, user not deactivated. Logs carry counts only.
 */
import { hostedFeeStroops } from '@evergreen-stellar/core';
import type { AlertOutboxStore } from './dispatch.js';
import { dispatchUserAlertEvent, type PlannedDispatchOutcome } from './plan.js';
import type { AlertTransport } from './sender.js';
import type { AlertKind } from './policy.js';

/** Only refusals this recent are announced, so an old episode is not mailed on a first deploy. */
export const REFUSAL_LOOKBACK_SECONDS = 6 * 60 * 60;

export const USER_SIDE_REFUSALS = ['budget', 'allowance-short', 'balance-short'] as const;
export type UserSideRefusal = (typeof USER_SIDE_REFUSALS)[number];

/**
 * Latest autopilot job per (user, contract) with autopilot on, if it is a recent user-side
 * refusal with the current payer, plus the anchor of its episode. `$1` = now (unix seconds),
 * `$2` = lookback seconds.
 */
export const RECENT_REFUSALS_SQL = `SELECT w.user_id::text AS user_id, w.contract_id, u.email,
  w.budget_per_job_max::text AS per_job, w.budget_per_30d_max::text AS per_30d, sp.spent AS spent_30d, sp.missing_pull,
  l.id::text AS job_id, l.preflight->>'reason' AS reason,
  l.preflight->>'rentStroops' AS rent,
  coalesce((SELECT p.id::text FROM jobs p
    WHERE p.user_id = w.user_id AND p.network = w.network AND p.contract_id = w.contract_id
      AND p.kind = 'autopilot' AND p.created_at < l.created_at
      AND NOT (p.status = 'preflight-failed' AND p.preflight->>'reason' = l.preflight->>'reason')
    ORDER BY p.created_at DESC, p.id DESC LIMIT 1), 'none') AS anchor
FROM watch_items w
JOIN users u ON u.id = w.user_id AND u.deactivated_at IS NULL
JOIN LATERAL (
  SELECT j.id, j.status, j.payer_account, j.preflight, j.created_at FROM jobs j
  WHERE j.user_id = w.user_id AND j.network = w.network AND j.contract_id = w.contract_id
    AND j.kind = 'autopilot'
  ORDER BY j.created_at DESC, j.id DESC LIMIT 1
) l ON true
LEFT JOIN LATERAL (
  -- The engine's 30-day spend (packages/engine/src/pg-tenant-store.ts SPENT_LAST_30D_SQL), same
  -- definition: pulled minus refunded, per job that pulled in the last 720 hours. missing_pull
  -- counts pulled jobs with no pull row: then the spend is unknown, as in the engine.
  SELECT coalesce(sum(s.net), 0)::text AS spent,
    count(*) FILTER (WHERE NOT s.has_pull)::text AS missing_pull FROM (
    SELECT j.id,
      coalesce(sum(CASE WHEN f.kind = 'pull' THEN f.amount WHEN f.kind = 'refund' THEN -f.amount END), 0) AS net,
      coalesce(bool_or(f.kind = 'pull'), false) AS has_pull
    FROM jobs j LEFT JOIN fee_ledger f ON f.job_id = j.id AND f.kind IN ('pull', 'refund')
    WHERE j.user_id = w.user_id AND j.network = w.network AND j.contract_id = w.contract_id
      AND j.pulled_at > to_timestamp($1) - interval '720 hours'
    GROUP BY j.id
  ) s
) sp ON true
WHERE w.network = 'testnet' AND w.removed_at IS NULL AND w.autopilot_enabled
  AND l.status = 'preflight-failed' AND l.payer_account = w.payer_account
  AND l.preflight->>'reason' IN ('budget', 'allowance-short', 'balance-short')
  AND l.created_at > to_timestamp($1) - make_interval(secs => $2)`;

export interface Refusal {
  readonly userId: string;
  readonly contractId: string;
  readonly email: string;
  readonly jobId: string;
  readonly reason: UserSideRefusal;
  readonly anchor: string;
  /**
   * The item's caps and 30-day spend NOW (when the email is built), not at refusal time.
   * The spend is undefined when it is unknown (a pulled job with no pull row), like the engine.
   */
  readonly perJobMaxStroops: bigint | undefined;
  readonly per30dMaxStroops?: bigint | undefined;
  readonly spent30dStroops?: bigint | undefined;
  readonly rentStroops: bigint | undefined;
}

const stroops = (v: unknown): bigint | undefined =>
  typeof v === 'string' && /^\d{1,20}$/.test(v) ? BigInt(v) : undefined;
/** Net spend can be negative (refund larger than pull in the window); read as is. */
const signedStroops = (v: unknown): bigint | undefined =>
  typeof v === 'string' && /^-?\d{1,20}$/.test(v) ? BigInt(v) : undefined;

export function refusalFromRow(row: Readonly<Record<string, unknown>>): Refusal | undefined {
  const reason = row['reason'];
  if (!(USER_SIDE_REFUSALS as readonly unknown[]).includes(reason)) return undefined;
  const text = (k: string) => (typeof row[k] === 'string' ? (row[k] as string) : undefined);
  const userId = text('user_id');
  const contractId = text('contract_id');
  const email = text('email');
  const jobId = text('job_id');
  const anchor = text('anchor');
  if (!userId || !contractId || !email || !jobId || !anchor) return undefined;
  return {
    userId,
    contractId,
    email,
    jobId,
    reason: reason as UserSideRefusal,
    anchor,
    perJobMaxStroops: stroops(row['per_job']),
    per30dMaxStroops: stroops(row['per_30d']),
    spent30dStroops: row['missing_pull'] === '0' ? signedStroops(row['spent_30d']) : undefined,
    rentStroops: stroops(row['rent']),
  };
}

const xlm = (s: bigint): string => {
  const whole = s / 10_000_000n;
  const frac = (s % 10_000_000n).toString().padStart(7, '0').replace(/0+$/, '');
  return frac === '' ? `${whole}` : `${whole}.${frac}`;
};

/** The event id: one per (contract, reason, episode). Never contains `@` or whitespace. */
export function refusalEventId(r: Refusal): string {
  return `refusal:${r.contractId}:${r.reason}:${r.anchor}`;
}

export function refusalKind(reason: UserSideRefusal): Exclude<AlertKind, 'approaching_critical'> {
  return reason === 'allowance-short' ? 'allowance_missing' : 'preflight_failed';
}

/**
 * What is left of Per 30 days, the engine's way (packages/engine `tenants.ts`): a negative spend
 * (more refunded than pulled in the window) counts as 0, and the result is never below 0.
 */
function per30dLeft(cap: bigint, spent: bigint): bigint {
  const left = cap - (spent < 0n ? 0n : spent);
  return left < 0n ? 0n : left;
}

/** Which cap a budget refusal hit, judged NOW with the engine's order (`checkBudget`). */
export type BudgetLimitHit = 'per-job' | 'per-30d' | 'covered-now' | 'unknown';

/**
 * The job records only `budget`, not which cap. Same order as the engine (packages/engine
 * `checkBudget`): over Per job first, then over what is left of Per 30 days. Judged against the
 * caps at the time the email is built, so a cap raised since the refusal reads `covered-now`.
 */
export function budgetLimitHit(r: Refusal, needStroops: bigint | undefined): BudgetLimitHit {
  if (needStroops === undefined || r.perJobMaxStroops === undefined) return 'unknown';
  if (needStroops > r.perJobMaxStroops) return 'per-job';
  if (r.per30dMaxStroops === undefined || r.spent30dStroops === undefined) return 'unknown';
  if (needStroops > per30dLeft(r.per30dMaxStroops, r.spent30dStroops)) return 'per-30d';
  return 'covered-now';
}

/**
 * One line naming the reason and the fix. For `budget`, the amount the refused job needed
 * (rent + fee + margin, the engine's sum, core `pullAmountStroops`) and the cap it hit.
 */
export function refusalDetail(r: Refusal, retryMarginStroops: bigint | undefined): string {
  if (r.reason === 'allowance-short')
    return 'The allowance your payer wallet approved is too small or has expired. Approve a new allowance on the Allowance page. Autopilot retries every hour.';
  if (r.reason === 'balance-short')
    return 'Your payer wallet does not hold enough XLM for the next extend. Add XLM to it. Autopilot retries every hour.';
  const need =
    r.rentStroops === undefined || retryMarginStroops === undefined
      ? undefined
      : r.rentStroops + hostedFeeStroops(r.rentStroops) + retryMarginStroops;
  const hit = budgetLimitHit(r, need);
  if (need === undefined || hit === 'unknown')
    return 'The next extend costs more than your autopilot budget allows: either Per job, or what is left of Per 30 days. Check both in Edit autopilot.';
  const needText = `The next extend needs ${xlm(need)} XLM (rent, fee and the refundable margin).`;
  if (hit === 'per-job')
    return `${needText} Your Per job limit is ${xlm(r.perJobMaxStroops!)} XLM. Raise Per job to at least ${xlm(need)} XLM in Edit autopilot. Autopilot runs again on the next tick after you raise it.`;
  if (hit === 'per-30d') {
    const left = per30dLeft(r.per30dMaxStroops!, r.spent30dStroops!);
    return `${needText} Your Per 30 days limit is ${xlm(r.per30dMaxStroops!)} XLM and ${xlm(left)} XLM of it is left. Raise Per 30 days in Edit autopilot. Autopilot runs again on the next tick after you raise it.`;
  }
  return `${needText} Your limits now cover it (Per job ${xlm(r.perJobMaxStroops!)} XLM), so nothing needs changing: autopilot runs again on the next tick.`;
}

export interface RefusalAlertEnv {
  readonly ALERTS_SEND?: string;
  readonly ALERTS_ALLOWLIST?: string;
  readonly ALERTS_USER_RECIPIENTS?: string;
  readonly DASHBOARD_ORIGIN?: string;
  /** The scheduler's margin, for the budget fix line. Unset: the line names no amount. */
  readonly ALLOWANCE_RETRY_MARGIN_STROOPS?: string;
}

export interface RefusalAlertDeps {
  readonly refusals: () => Promise<readonly Refusal[]>;
  readonly store: AlertOutboxStore;
  readonly transportFor: (to: string) => AlertTransport;
  readonly nowSeconds: () => number;
}

export interface RefusalAlertSummary {
  readonly action: 'checked' | 'read_failed';
  readonly refusals: number;
  readonly sent: number;
  readonly duplicate: number;
  readonly dryRun: number;
  readonly failed: number;
  readonly other: number;
}

export async function runRefusalAlerts(
  env: RefusalAlertEnv,
  deps: RefusalAlertDeps,
): Promise<RefusalAlertSummary> {
  const empty = { refusals: 0, sent: 0, duplicate: 0, dryRun: 0, failed: 0, other: 0 };
  let list: readonly Refusal[];
  try {
    list = await deps.refusals();
  } catch {
    return { action: 'read_failed', ...empty };
  }
  const marginText = env.ALLOWANCE_RETRY_MARGIN_STROOPS;
  const margin =
    marginText !== undefined && /^\d{1,15}$/.test(marginText) ? BigInt(marginText) : undefined;
  const counts = { ...empty, refusals: list.length };
  const origin = env.DASHBOARD_ORIGIN;
  for (const r of list) {
    let outcome: PlannedDispatchOutcome;
    try {
      outcome = await dispatchUserAlertEvent(
        {
          ...(env.ALERTS_SEND === undefined ? {} : { ALERTS_SEND: env.ALERTS_SEND }),
          ...(env.ALERTS_ALLOWLIST === undefined ? {} : { ALERTS_ALLOWLIST: env.ALERTS_ALLOWLIST }),
          ...(env.ALERTS_USER_RECIPIENTS === undefined
            ? {}
            : { ALERTS_USER_RECIPIENTS: env.ALERTS_USER_RECIPIENTS }),
        },
        {
          kind: refusalKind(r.reason),
          userId: r.userId,
          eventId: refusalEventId(r),
          recipient: r.email,
          context: {
            entry: r.contractId,
            network: 'testnet',
            detail: refusalDetail(r, margin),
            ...(origin === undefined
              ? {}
              : { dashboardUrl: `${origin}/dashboard/activity/?j=${r.jobId}` }),
          },
          prefs: {},
          deactivated: false,
          ...(origin === undefined ? {} : { dashboardOrigin: origin }),
          nowSeconds: deps.nowSeconds(),
        },
        { store: deps.store, transportFor: deps.transportFor, nowSeconds: deps.nowSeconds },
      );
    } catch {
      counts.failed += 1;
      continue;
    }
    if (outcome.action === 'sent') counts.sent += 1;
    else if (outcome.action === 'duplicate') counts.duplicate += 1;
    else if (outcome.action === 'dry-run') counts.dryRun += 1;
    else if (outcome.action === 'failed') counts.failed += 1;
    else counts.other += 1;
  }
  return { action: 'checked', ...counts };
}
