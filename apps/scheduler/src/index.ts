/**
 * The scheduler Worker of PH2-E4-04: Stage 0 heartbeat, Stage 1 dry-run evaluation. See
 * docs/PH2-E4-04-SCHEDULER-DESIGN.md and apps/scheduler/README.md.
 */
import {
  NETWORKS,
  createSimulatingQuoter,
  readStateArchivalSettings,
  scanContracts,
} from '@evergreen-stellar/core';
import type { LedgerEntryTTL } from '@evergreen-stellar/shared-types';
import { IN_FLIGHT_PULLS_SQL } from '@evergreen/engine/dist/float-headroom.js';
import { neon } from '@neondatabase/serverless';
import { rpc as stellarRpc } from '@stellar/stellar-sdk';
import { createFetchReader, rpcPassphraseIs, scanRequest } from './due.js';
import { createHostedChain } from './hosted-chain.js';
import {
  parseHostedConfig,
  parseMainnetHostedConfig,
  runHostedStage,
  runMainnetPass,
  type HostedConfig,
  type HostedStageInput,
  type HostedStageSummary,
} from './hosted-run.js';
import { parseSweepConfig, runSweepTick } from './sweep.js';
import { pgSubmittedStore, type Query } from './hosted-store.js';
import { evaluate } from './evaluate.js';
import { observeAll } from './observe.js';
import { pruneAuthTables } from './prune.js';
import { dryRunTenantPlans } from './tenant-dry-run.js';
import { DEFAULT_RPC_TIMEOUT_MS, TickError, runTick } from './tick.js';

/** The dry-run tenant pass may not hold the tick past this (DevOps, 2026-11-23). */
export const TENANT_RUN_DEADLINE_MS = 120_000;
import { handleFetch, handleScheduled, type Env, type Runtime } from './worker.js';

/** The runtime, built lazily so `/health` works with no database configured. */
export function productionRuntime(env: Env): Runtime {
  const databaseUrl = (): string => {
    const url = env.DATABASE_URL;
    if (url === undefined || url === '') throw new TickError('NOT_CONFIGURED');
    return url;
  };
  return {
    log: (entry) => console.log(JSON.stringify(entry)),
    // #421: hourly prune of expired challenges and old rate-limit counters. A write, so it
    // uses sql.query directly rather than readOnlyQuery. Default retention is 1 day.
    prune: async () => {
      const sql = neon(databaseUrl());
      return pruneAuthTables(
        async (text) => (await sql.query(text)) as readonly Record<string, unknown>[],
      );
    },
    // Stage 1, read-only and dry-run (src/evaluate.ts). Only reached after a recorded heartbeat,
    // so DATABASE_URL is present by then.
    evaluate: async () => {
      const sql = neon(databaseUrl());
      const reader = createFetchReader({
        rpcUrl: env.SOROBAN_RPC_URL ?? NETWORKS.testnet.defaultRpcUrl,
        fetch: (url, init) => fetch(url, init),
        timeoutMs: DEFAULT_RPC_TIMEOUT_MS,
      });
      return evaluate(
        async (text, params) =>
          (await sql.query(text, [...params])) as readonly Record<string, unknown>[],
        // Stage 1b: the same RPC the tick just verified as testnet, same per-read timeout.
        reader,
      );
    },
    // PH2-E4-01: dry-run only. No pull estimate, so checkBudget stays undetermined.
    dryRunTenants: (plans) => {
      const reader = createFetchReader({
        rpcUrl: env.SOROBAN_RPC_URL ?? NETWORKS.testnet.defaultRpcUrl,
        fetch: (url, init) => fetch(url, init),
        timeoutMs: DEFAULT_RPC_TIMEOUT_MS,
      });
      return dryRunTenantPlans(plans, reader, `tick-${Date.now()}`, TENANT_RUN_DEADLINE_MS);
    },
    // PH2-E4-03. Dry-run unless SWEEP_MODE=live. The buffer is SWEEP_BUFFER_STROOPS
    // (preview: 20_000_000, #691). Unset, nothing is swept. No treasury key.
    // This runtime does not attach a payment, so live still does not send.
    sweep: async () => {
      const sql = neon(databaseUrl());
      const rows = (await sql.query(IN_FLIGHT_PULLS_SQL)) as readonly Record<string, unknown>[];
      const raw = rows[0]?.['in_flight_stroops'];
      const inFlightStroops = typeof raw === 'string' && /^\d+$/.test(raw) ? BigInt(raw) : 0n;
      return runSweepTick({
        config: parseSweepConfig(env),
        inFlightStroops,
        balanceStroops: undefined,
        send: () => Promise.reject(new Error('SWEEP_SEND_UNWIRED')),
      });
    },
    // Engine observations (src/observe.ts): one row per watched testnet contract, last in the
    // tick so a contract extended this tick is recorded with its new TTL.
    observe: () => {
      const sql = neon(databaseUrl());
      const reader = createFetchReader({
        rpcUrl: env.SOROBAN_RPC_URL ?? NETWORKS.testnet.defaultRpcUrl,
        fetch: (url, init) => fetch(url, init),
        timeoutMs: DEFAULT_RPC_TIMEOUT_MS,
      });
      const query: Query = async (text, params) =>
        (await sql.query(text, [...params])) as readonly Record<string, unknown>[];
      return observeAll(query, reader, env);
    },
    // Stage 2: the money step. Dry-run unless HOSTED_MODE=live with ENGINE_SECRET (hosted-run.ts).
    // Fase B3c: then a separate mainnet pass, which does nothing unless HOSTED_MODE_MAINNET=live
    // with its own MAINNET_ENGINE_SECRET, both caps, and a MAINNET_ENGINE_RPC_URL that proves the
    // mainnet passphrase. A mainnet failure never touches the testnet result.
    hostedJobs: async (input) => {
      const sql = neon(databaseUrl());
      const query: Query = async (text, params) =>
        (await sql.query(text, [...params])) as readonly Record<string, unknown>[];
      const transaction = async (
        statements: readonly { text: string; params: readonly unknown[] }[],
      ) => {
        await sql.transaction(statements.map((s) => sql.query(s.text, [...s.params])));
      };
      const log = (entry: Readonly<Record<string, unknown>>) => console.log(JSON.stringify(entry));
      const stageFor = (config: HostedConfig, rpcUrl: string, stageInput: HostedStageInput) => {
        const network = config.network ?? 'testnet';
        const server = new stellarRpc.Server(rpcUrl);
        const reader = createFetchReader({
          rpcUrl,
          network,
          fetch: (url, init) => fetch(url, init),
          timeoutMs: DEFAULT_RPC_TIMEOUT_MS,
        });
        return runHostedStage(stageInput, {
          config,
          query,
          log,
          transaction,
          chainFor: async (job, item) => {
            const engine = config.engine;
            const request = scanRequest(item);
            if (engine === undefined || request === null) throw new Error('CHAIN_UNAVAILABLE');
            // The entries to extend: every live entry the item watches, read fresh.
            const scan = await scanContracts(reader, [request]);
            const entryKeys = Object.entries(scan.entries)
              .filter(
                ([, e]) =>
                  (e as LedgerEntryTTL).contracts.includes(item.contractId) &&
                  (e as LedgerEntryTTL).ttl.status === 'known',
              )
              .map(([k]) => k);
            if (entryKeys.length === 0) throw new Error('CHAIN_UNAVAILABLE');
            const settings = await readStateArchivalSettings(server);
            const extendTo = Math.min(Number(item.extendToLedgers), settings.maxEntryTtl - 1);
            const quoter = createSimulatingQuoter(server, {
              sourceAccountId: engine.publicKey(),
              networkPassphrase: NETWORKS[network].passphrase,
            });
            return createHostedChain({
              rpc: server,
              engine,
              network,
              payerAccount: job.payerAccount,
              entryKeys,
              extendToLedgers: extendTo,
              submitted: pgSubmittedStore(query, job.id),
              quoteRent: async () => {
                const quotes = await quoter.quoteDetailed({ entryKeys, extendToLedgers: extendTo });
                return quotes.reduce((sum, q) => sum + BigInt(q.estimatedRentStroops), 0n);
              },
            });
          },
        });
      };
      const testnet = await stageFor(
        parseHostedConfig(env),
        env.SOROBAN_RPC_URL ?? NETWORKS.testnet.defaultRpcUrl,
        input,
      );
      let mainnet: HostedStageSummary | undefined;
      try {
        const result = await runMainnetPass({
          config: parseMainnetHostedConfig(env),
          rpcUrl: env.MAINNET_ENGINE_RPC_URL,
          verify: (url) =>
            rpcPassphraseIs(
              url,
              NETWORKS.mainnet.passphrase,
              (u, i) => fetch(u, i),
              DEFAULT_RPC_TIMEOUT_MS,
            ),
          plan: async (url) => {
            const reader = createFetchReader({
              rpcUrl: url,
              network: 'mainnet',
              fetch: (u, i) => fetch(u, i),
              timeoutMs: DEFAULT_RPC_TIMEOUT_MS,
            });
            const evaluation = await evaluate(query, reader, Date.now, 'mainnet');
            const latest = await new stellarRpc.Server(url).getLatestLedger();
            if (evaluation.extendPlan === undefined) throw new Error('MAINNET_PLAN_UNAVAILABLE');
            return {
              observedLedger: latest.sequence,
              plans: evaluation.plans,
              extendPlan: evaluation.extendPlan,
            };
          },
          stage: (url, stageInput) => stageFor(parseMainnetHostedConfig(env), url, stageInput),
        });
        if (result.ran) mainnet = result.summary;
        else if (result.reason !== 'dry-run')
          log({ event: 'scheduler.money_mainnet_skipped', reason: result.reason });
      } catch (error) {
        if (error instanceof TypeError || error instanceof ReferenceError) throw error;
        log({ event: 'scheduler.money_failed', network: 'mainnet', code: 'MONEY_PATH_FAILED' });
      }
      return mainnet === undefined ? testnet : { ...testnet, mainnet };
    },
    runTick: () => {
      const databaseUrl = env.DATABASE_URL;
      if (databaseUrl === undefined || databaseUrl === '') {
        return Promise.reject(new TickError('NOT_CONFIGURED'));
      }
      const sql = neon(databaseUrl);
      return runTick({
        // Testnet only until DoD-2 (PH2-E5-02). A SOROBAN_RPC_URL for another network is
        // refused by the passphrase check, not trusted by its name.
        rpcUrl: env.SOROBAN_RPC_URL ?? NETWORKS.testnet.defaultRpcUrl,
        expectedPassphrase: NETWORKS.testnet.passphrase,
        fetch: (url, init) => fetch(url, init),
        query: (text, params) => sql.query(text, [...params]),
      });
    },
  };
}

// The one default export allowed: the Workers runtime requires a module Worker's
// handler object as the default export.
// eslint-disable-next-line no-restricted-syntax
export default {
  scheduled(controller: { cron: string; scheduledTime: number }, env: Env): Promise<void> {
    return handleScheduled(env, productionRuntime(env), controller.scheduledTime);
  },
  fetch(request: Request, env: Env): Promise<Response> {
    return handleFetch(request, env, productionRuntime(env));
  },
};

export { handleFetch, handleScheduled, deployedCommit, tokenMatches, SERVICE } from './worker.js';
export type { Env, Runtime } from './worker.js';
export {
  EvaluationError,
  evaluate,
  isReadOnlyStatement,
  readOnlyQuery,
  summarise,
} from './evaluate.js';
export {
  countDue,
  countVerdicts,
  createFetchReader,
  dueVerdicts,
  scanRequest,
  scopeRequest,
  verdict,
} from './due.js';
export {
  INSERT_OBSERVATION_SQL,
  WATCHED_SQL,
  insertObservationSql,
  mainnetRpcCandidates,
  observationOf,
  observeAll,
  observeWatched,
  recordObservations,
  watchedSql,
  sliceScan,
} from './observe.js';
export type { Observation, ObserveSummary, ObservedHealth, ObservedNetwork } from './observe.js';
export {
  dryRunSubmitter,
  planExtendRequests,
  submitPlan,
  summariseWouldSubmit,
} from './extend-plan.js';
export type {
  ExtendItem,
  ExtendPlan,
  ExtendRequest,
  ExtendSubmitter,
  SkipReason,
  SubmitOutcome,
  WouldSubmitSummary,
} from './extend-plan.js';
export type { DueCounts, DueVerdict, FetchReaderOptions } from './due.js';
export type { EvaluationErrorCode, EvaluationSummary } from './evaluate.js';
export { INSERT_TICK_SQL, TickError, runTick } from './tick.js';
export type { FetchLike, TickDeps, TickErrorCode } from './tick.js';
export {
  PRUNE_AUTH_TABLES_SQL,
  pruneAuthTables,
  pruneCountsFromRows,
  shouldRunAuthPrune,
} from './prune.js';
export type { PruneCounts, PruneQuery } from './prune.js';
