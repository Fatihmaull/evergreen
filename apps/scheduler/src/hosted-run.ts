/**
 * Stage 2 of PH2-E4-04: the money step of a tick. After the heartbeat and the evaluation, it
 * enqueues one autopilot job per due item and then resumes or starts open jobs, oldest first,
 * through PH2-E4-02's `runHostedJob`. Open jobs include `extend-now` jobs the API queued (Fatih,
 * 2026-11-24, option A): same money path, the item's own budget and `extendToLedgers`, and
 * core's daily limit counted from the database.
 *
 * **Dry-run is the default.** `HOSTED_MODE=live` is honoured only with a valid `ENGINE_SECRET`;
 * otherwise the step counts what it would enqueue and touches neither the database nor the chain.
 * The retry margin has no default: unset, every live preflight fails `margin-unset` and nothing is
 * pulled.
 *
 * **Bounded (DevOps, 2026-11-23).** At most `maxJobs` jobs per tick, and no job starts after
 * `deadlineMs`. A job interrupted by the end of an invocation resumes from persisted state next
 * tick. One engine account signs everything, so jobs run one after another.
 *
 * The summary is counts only: no payer, user, contract or key.
 */
import { Keypair, StrKey } from '@stellar/stellar-sdk';
import {
  runHostedJob,
  type HostedChain,
  type HostedJobCounts,
  type HostedJobOutcome,
  type HostedJobSnapshot,
  hostedJobCounts,
} from '@evergreen/engine/dist/money-path.js';
import { checkBudget, type TenantItem, type TenantPlan } from '@evergreen/engine/dist/tenants.js';
import type { ExtendPlan } from './extend-plan.js';
import {
  autopilotWindow,
  claimJob,
  enqueueAutopilotJobs,
  extendNowUsedToday,
  loadJob,
  openJobs,
  pulledLast24h,
  saveStatements,
  type HostedNetwork,
  type EnqueueItem,
  type Query,
  type Transaction,
} from './hosted-store.js';
import { holdAfterRefusal, lastAutopilotJob } from './refusal-hold.js';

export interface HostedEnv {
  HOSTED_MODE?: string;
  ENGINE_SECRET?: string;
  ALLOWANCE_RETRY_MARGIN_STROOPS?: string;
  HOSTED_MAX_JOBS_PER_TICK?: string;
}

export interface HostedConfig {
  readonly mode: 'dry-run' | 'live';
  /** The network this pass serves; testnet when left out (fase B3c). */
  readonly network?: HostedNetwork;
  /**
   * Mainnet only: hard caps in stroops on what one job may pull and what the pass may pull in a
   * rolling 24 hours, on top of each item's own budget. Both are set whenever mainnet is live.
   */
  readonly maxPullPerJobStroops?: bigint;
  readonly maxPullPerDayStroops?: bigint;
  /** Present only in live mode. */
  readonly engine?: Keypair;
  readonly retryMarginStroops: bigint | undefined;
  readonly maxJobs: number;
  readonly deadlineMs: number;
}

export const DEFAULT_MAX_JOBS_PER_TICK = 3;
export const MONEY_STEP_DEADLINE_MS = 300_000;

/** Reads the money step's settings. Anything malformed falls back to the safe side. */
export function parseHostedConfig(env: HostedEnv): HostedConfig {
  const marginText = env.ALLOWANCE_RETRY_MARGIN_STROOPS;
  const retryMarginStroops =
    marginText !== undefined && /^\d{1,15}$/.test(marginText) ? BigInt(marginText) : undefined;
  const maxText = env.HOSTED_MAX_JOBS_PER_TICK;
  const max = maxText !== undefined && /^\d{1,2}$/.test(maxText) ? Number(maxText) : NaN;
  const maxJobs = max >= 1 && max <= 10 ? max : DEFAULT_MAX_JOBS_PER_TICK;
  const base = { retryMarginStroops, maxJobs, deadlineMs: MONEY_STEP_DEADLINE_MS };
  const secret = env.ENGINE_SECRET;
  if (
    env.HOSTED_MODE !== 'live' ||
    secret === undefined ||
    !StrKey.isValidEd25519SecretSeed(secret)
  )
    return { mode: 'dry-run', ...base };
  return { mode: 'live', engine: Keypair.fromSecret(secret), ...base };
}

/**
 * Fase B3c. The mainnet money pass's settings, read from its own variables so nothing of the
 * testnet pass carries over. Live needs all of: `HOSTED_MODE_MAINNET=live`, a valid
 * `MAINNET_ENGINE_SECRET` that is not the testnet `ENGINE_SECRET`, and both caps set within the
 * ceilings below. Anything missing or malformed is dry-run. One job per tick.
 */
export interface MainnetHostedEnv {
  HOSTED_MODE_MAINNET?: string;
  MAINNET_ENGINE_SECRET?: string;
  ENGINE_SECRET?: string;
  MAINNET_ALLOWANCE_RETRY_MARGIN_STROOPS?: string;
  MAINNET_MAX_PULL_PER_JOB_STROOPS?: string;
  MAINNET_MAX_PULL_PER_DAY_STROOPS?: string;
}

/** Code ceilings for the mainnet caps: 1 XLM per job, 5 XLM per 24 hours. Raising them is a code change. */
export const MAINNET_PER_JOB_CEILING_STROOPS = 10_000_000n;
export const MAINNET_PER_DAY_CEILING_STROOPS = 50_000_000n;

function capWithin(text: string | undefined, ceiling: bigint): bigint | undefined {
  if (text === undefined || !/^\d{1,15}$/.test(text)) return undefined;
  const value = BigInt(text);
  return value > 0n && value <= ceiling ? value : undefined;
}

export function parseMainnetHostedConfig(env: MainnetHostedEnv): HostedConfig {
  const marginText = env.MAINNET_ALLOWANCE_RETRY_MARGIN_STROOPS;
  const retryMarginStroops =
    marginText !== undefined && /^\d{1,15}$/.test(marginText) ? BigInt(marginText) : undefined;
  const perJob = capWithin(env.MAINNET_MAX_PULL_PER_JOB_STROOPS, MAINNET_PER_JOB_CEILING_STROOPS);
  const perDay = capWithin(env.MAINNET_MAX_PULL_PER_DAY_STROOPS, MAINNET_PER_DAY_CEILING_STROOPS);
  const base = {
    network: 'mainnet' as const,
    retryMarginStroops,
    maxJobs: 1,
    deadlineMs: MONEY_STEP_DEADLINE_MS,
  };
  const secret = env.MAINNET_ENGINE_SECRET;
  if (
    env.HOSTED_MODE_MAINNET !== 'live' ||
    secret === undefined ||
    !StrKey.isValidEd25519SecretSeed(secret) ||
    secret === env.ENGINE_SECRET ||
    perJob === undefined ||
    perDay === undefined ||
    perJob > perDay
  )
    return { mode: 'dry-run', ...base };
  return {
    mode: 'live',
    engine: Keypair.fromSecret(secret),
    maxPullPerJobStroops: perJob,
    maxPullPerDayStroops: perDay,
    ...base,
  };
}

export interface HostedStageInput {
  readonly observedLedger: number;
  readonly plans: readonly TenantPlan[];
  readonly extendPlan: ExtendPlan;
}

export interface HostedStageDeps {
  readonly config: HostedConfig;
  readonly query: Query;
  readonly transaction: Transaction;
  /** Builds the chain port for one job (live only). Throws if the item's entries cannot be read. */
  readonly chainFor: (job: HostedJobSnapshot, item: TenantItem) => Promise<HostedChain>;
  readonly now?: () => number;
  /**
   * One JSON object per failed job. The default writes it to stderr. The line
   * carries the job id and an error name, never a message (a message can hold
   * an account, a URL or a key).
   */
  readonly log?: (entry: Readonly<Record<string, unknown>>) => void;
}

export interface HostedStageSummary extends HostedJobCounts {
  /** Due items with budget that this tick would hand to the money path. */
  readonly due: number;
  readonly enqueued: number;
  /** Due items not enqueued because their last job was refused for the same user-side reason. */
  readonly held: number;
  /** Open jobs skipped because their item is no longer in the plan. Needs an operator. */
  readonly orphaned: number;
  readonly deadlineHit: boolean;
  /** Mainnet only: the pass stopped because the 24-hour pull cap was reached. */
  readonly capHit?: boolean;
  /** Fase B3c: the mainnet pass's own counts, present only when that pass ran live. */
  readonly mainnet?: HostedStageSummary;
}

const key = (userId: string, contractId: string): string => `${userId}\u0000${contractId}`;

export async function runHostedStage(
  input: HostedStageInput,
  deps: HostedStageDeps,
): Promise<HostedStageSummary> {
  const { config } = deps;
  const network: HostedNetwork = config.network ?? 'testnet';
  const now = deps.now ?? Date.now;
  const started = now();
  const due: EnqueueItem[] = input.extendPlan.requests.flatMap((request) =>
    request.items.map((item) => ({
      userId: item.userId,
      contractId: item.contractId,
      payerAccount: request.payerAccount,
    })),
  );
  const empty = { due: due.length, enqueued: 0, held: 0, orphaned: 0, deadlineHit: false };
  if (config.mode !== 'live') return { ...hostedJobCounts([]), ...empty };
  const perJobCap = config.maxPullPerJobStroops;
  const perDayCap = config.maxPullPerDayStroops;
  // Mainnet live always has both caps (parseMainnetHostedConfig). Refuse rather than run uncapped.
  if (network === 'mainnet' && (perJobCap === undefined || perDayCap === undefined))
    return { ...hostedJobCounts([]), ...empty };
  let capHit = false;

  const items = new Map<string, TenantItem>();
  for (const plan of input.plans)
    for (const item of plan.items) items.set(key(item.userId, item.contractId), item);

  // Backoff after a user-side refusal (refusal-hold.ts): no new job each tick for the same reason.
  const toEnqueue: EnqueueItem[] = [];
  let held = 0;
  for (const d of due) {
    const item = items.get(key(d.userId, d.contractId));
    const last = await lastAutopilotJob(deps.query, d.userId, d.contractId, network);
    const verdict =
      item === undefined
        ? 'run'
        : holdAfterRefusal(
            last,
            {
              payerAccount: d.payerAccount,
              perJobMaxStroops: item.budget.perJobMax,
              per30dRemainingStroops: item.budget.per30dRemaining,
            },
            config.retryMarginStroops,
            now(),
          );
    if (verdict === 'run') toEnqueue.push(d);
    else held += 1;
  }
  const enqueued = await enqueueAutopilotJobs(
    deps.query,
    toEnqueue,
    autopilotWindow(input.observedLedger),
    network,
  );

  const outcomes: HostedJobOutcome[] = [];
  let orphaned = 0;
  let deadlineHit = false;
  const log =
    deps.log ??
    ((entry: Readonly<Record<string, unknown>>) => {
      console.error(JSON.stringify(entry));
    });
  for (const job of await openJobs(deps.query, config.maxJobs, network)) {
    if (now() - started >= config.deadlineMs) {
      deadlineHit = true;
      break;
    }
    // The 24-hour cap stops new pulls only. A job that already pulled (or signed a pull) still
    // finishes, so its extend and refund are never held back by the cap.
    let pulledToday = 0n;
    if (perDayCap !== undefined && job.pullTxHash === null && job.pullSubmittedHash === null) {
      pulledToday = await pulledLast24h(deps.query, network);
      if (pulledToday >= perDayCap) {
        capHit = true;
        break;
      }
    }
    // One runner. A second tick that also saw this row gets no row back and skips it.
    if (!(await claimJob(deps.query, job.id))) continue;
    const item = items.get(key(job.userId, job.contractId));
    if (item === undefined) {
      // Autopilot was turned off or the item removed. A queued job never pulled, so it is
      // closed without touching the chain; a pulled one needs its money back by an operator.
      // A submitted pull may already have landed. Closing it here would drop the
      // refund. It is orphaned, same as a confirmed pull, until an operator finishes it.
      if (job.pullTxHash === null && job.pullSubmittedHash === null) {
        await deps.transaction(saveStatements({ ...job, status: 'preflight-failed' }, []));
      } else orphaned += 1;
      continue;
    }
    try {
      const chain = await deps.chainFor(job, item);
      outcomes.push(
        await runHostedJob({
          mode: 'live',
          network,
          retryMarginStroops: config.retryMarginStroops,
          chain,
          budget: (estimate) => {
            // Mainnet caps first: an estimate over either one is refused as a budget limit.
            if (
              estimate !== undefined &&
              ((perJobCap !== undefined && estimate > perJobCap) ||
                (perDayCap !== undefined && pulledToday + estimate > perDayCap))
            )
              return 'over-per-job';
            return checkBudget(item, estimate);
          },
          extendNowUsedToday: () => extendNowUsedToday(deps.query, job),
          load: () => loadJob(deps.query, job.id),
          save: (next, rows) => deps.transaction(saveStatements(next, rows)),
        }),
      );
    } catch (error) {
      const errorName =
        error instanceof Error && /^[A-Za-z][A-Za-z0-9_]{0,40}$/.test(error.name)
          ? error.name
          : 'Error';
      log({ event: 'scheduler.hosted_job_failed', jobId: job.id, code: 'INTERNAL', errorName });
      outcomes.push({
        jobId: job.id,
        mode: 'live',
        status: 'failed',
        submitted: false,
        refunded: false,
        shortfallStroops: 0n,
        code: 'INTERNAL',
        userNotice: null,
        operatorAlert: null,
      });
    }
  }
  return {
    ...hostedJobCounts(outcomes),
    dryRun: false,
    due: due.length,
    enqueued,
    held,
    orphaned,
    deadlineHit,
    ...(network === 'mainnet' ? { capHit } : {}),
  };
}

/** Fase B3c: what one mainnet money pass needs, injected so it can be tested without a chain. */
export interface MainnetPassDeps {
  readonly config: HostedConfig;
  /** `MAINNET_ENGINE_RPC_URL`, a secret (a keyed provider). Never the public read-only RPCs. */
  readonly rpcUrl: string | undefined;
  /** True only when the RPC reports the mainnet passphrase. */
  readonly verify: (rpcUrl: string) => Promise<boolean>;
  /** The mainnet plan and the latest mainnet ledger, read through `rpcUrl`. */
  readonly plan: (rpcUrl: string) => Promise<HostedStageInput>;
  /** `runHostedStage` with the mainnet chain port for `rpcUrl`. */
  readonly stage: (rpcUrl: string, input: HostedStageInput) => Promise<HostedStageSummary>;
}

export type MainnetPassResult =
  | { readonly ran: false; readonly reason: 'dry-run' | 'rpc-unset' | 'rpc-not-mainnet' }
  | { readonly ran: true; readonly summary: HostedStageSummary };

/**
 * Runs after the testnet pass, never instead of it. Does nothing (and reads nothing) unless the
 * mainnet config is live, and then only through an `https:` RPC that proves the mainnet passphrase.
 */
function isHttpsUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export async function runMainnetPass(deps: MainnetPassDeps): Promise<MainnetPassResult> {
  if (deps.config.mode !== 'live' || deps.config.network !== 'mainnet')
    return { ran: false, reason: 'dry-run' };
  const url = deps.rpcUrl?.trim();
  if (url === undefined || !isHttpsUrl(url)) return { ran: false, reason: 'rpc-unset' };
  if (!(await deps.verify(url))) return { ran: false, reason: 'rpc-not-mainnet' };
  const input = await deps.plan(url);
  return { ran: true, summary: await deps.stage(url, input) };
}
