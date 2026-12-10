/**
 * Engine observations: each tick, the scheduler reads the TTL of every watched testnet contract
 * and appends one `observations` row per contract it could read (API `lastObservation`).
 *
 * Until this existed nothing wrote `observations` (0008 left the grant UNDETERMINED), so every
 * dashboard row read "Not checked by the engine yet", even for a contract autopilot had extended.
 *
 * - **Every watched contract, not only autopilot items.** Observations are per contract, not per
 *   user, so one row serves everyone who watches it. Each user's scope becomes a scan request;
 *   core merges requests for the same contract.
 * - **Health on the default tiers** (`DEFAULT_CRITICAL_LEDGERS`, `DEFAULT_WARN_LEDGERS`), the same
 *   tiers `scan` reports with no flags and the dashboard grades with. A user's autopilot threshold
 *   is when to extend, not how healthy the contract is, and one row cannot hold several users'.
 * - **A read failure is `unknown`, never healthy.** Any issue on the contract other than a
 *   coverage caveat or an expired entry makes the row `unknown`.
 * - **No entry, no row.** A contract whose read returned nothing (RPC down) gets no row this tick:
 *   there is no ledger it was observed at. The previous row stays, with its age.
 *
 * Reads go through the read-only wrapper; the one write is the INSERT below (grant: 0019).
 */
import {
  DEFAULT_CRITICAL_LEDGERS,
  NETWORKS,
  assessEntryWithThresholds,
  resolveHealthThresholds,
  scanContracts,
  worstHealth,
  type ContractScanRequest,
  type LedgerEntryReader,
} from '@evergreen-stellar/core';
import type { LedgerEntryTTL, ScanResult } from '@evergreen-stellar/shared-types';
import { createFetchReader, rpcPassphraseIs, scopeRequest } from './due.js';
import { DEFAULT_RPC_TIMEOUT_MS, type FetchLike } from './tick.js';
import { readOnlyQuery } from './evaluate.js';
import type { Query } from './hosted-store.js';

export type ObservedHealth = 'healthy' | 'warning' | 'critical' | 'unknown';

export interface Observation {
  readonly contractId: string;
  readonly observedAtLedger: number;
  /** This contract's slice of the tick's scan, in `scan --json` shape. */
  readonly scan: ScanResult;
  readonly health: ObservedHealth;
}

export interface ObserveSummary {
  /** Distinct watched testnet contracts. */
  readonly contracts: number;
  /** Rows appended. */
  readonly written: number;
  /** Contracts with no row this tick: unreadable scope or nothing came back. */
  readonly skipped: number;
}

/** Column-level grant on watch_items (0008): no user, label or email. */
export const WATCHED_SQL =
  "SELECT contract_id, scope FROM watch_items WHERE network = 'testnet' AND removed_at IS NULL";

export const INSERT_OBSERVATION_SQL =
  "INSERT INTO observations (network, contract_id, observed_at_ledger, observed_at, scan, health) VALUES ('testnet', $1, $2, now(), $3::jsonb, $4)";

/**
 * The networks the scheduler can observe. Mainnet is read-only here: observing writes only
 * `observations`, never a transaction (environments fase B1, 2026-12-10).
 */
export type ObservedNetwork = 'testnet' | 'mainnet';

/** WATCHED_SQL for `network`. The network is a closed literal, never user input. */
export const watchedSql = (network: ObservedNetwork): string =>
  WATCHED_SQL.replace("network = 'testnet'", `network = '${network}'`);

/** INSERT_OBSERVATION_SQL for `network`. */
export const insertObservationSql = (network: ObservedNetwork): string =>
  INSERT_OBSERVATION_SQL.replace("VALUES ('testnet'", `VALUES ('${network}'`);

/** Issue kinds that bound what a read proves without being a failed read (as in due.ts). */
const NON_FAILURE_ISSUES = new Set(['coverage-limited', 'sharing-undetermined', 'entry-expired']);

const THRESHOLDS = resolveHealthThresholds({
  bumpWhenRemainingLedgersBelow: DEFAULT_CRITICAL_LEDGERS,
});

/** One contract's part of a multi-contract scan. Entries keep their full `contracts` list. */
export function sliceScan(scan: ScanResult, contractId: string): ScanResult {
  const entries: Record<string, LedgerEntryTTL> = {};
  for (const [key, entry] of Object.entries(scan.entries))
    if (entry.contracts.includes(contractId)) entries[key] = entry;
  const coverage = scan.coverage;
  const supplied = coverage?.dataKeysSuppliedByContract[contractId];
  const declared = coverage?.noDataKeysDeclaredByContract?.[contractId];
  return {
    network: scan.network,
    contracts: scan.contracts.filter((c) => c.id === contractId),
    entries,
    issues: scan.issues.filter((i) => i.contracts.includes(contractId)),
    ...(coverage === undefined
      ? {}
      : {
          coverage: {
            mode: coverage.mode,
            dataKeysSuppliedByContract: supplied === undefined ? {} : { [contractId]: supplied },
            ...(declared === undefined
              ? {}
              : { noDataKeysDeclaredByContract: { [contractId]: declared } }),
          },
        }),
  };
}

/** The observation for one contract's slice, or null when nothing came back to observe. */
export function observationOf(slice: ScanResult, contractId: string): Observation | null {
  const entries = Object.values(slice.entries);
  if (entries.length === 0) return null;
  const observedAtLedger = Math.max(...entries.map((e) => e.observedAtLedger));
  if (!Number.isSafeInteger(observedAtLedger) || observedAtLedger <= 0) return null;
  const failed = slice.issues.some((i) => !NON_FAILURE_ISSUES.has(i.kind));
  const worst = worstHealth(entries.map((e) => assessEntryWithThresholds(e, THRESHOLDS)));
  return {
    contractId,
    observedAtLedger,
    scan: slice,
    health: failed || worst === undefined ? 'unknown' : worst,
  };
}

/** Reads every watched testnet contract once and returns what to append. Writes nothing. */
export async function observeWatched(
  query: Query,
  reader: LedgerEntryReader,
  network: ObservedNetwork = 'testnet',
): Promise<{ readonly contracts: number; readonly observations: readonly Observation[] }> {
  const rows = await readOnlyQuery(query)(watchedSql(network), []);
  const requests: ContractScanRequest[] = [];
  const ids = new Set<string>();
  for (const row of rows) {
    const id = row['contract_id'];
    if (typeof id !== 'string') continue;
    ids.add(id);
    const request = scopeRequest(id, row['scope']);
    if (request !== null) requests.push(request);
  }
  if (requests.length === 0) return { contracts: ids.size, observations: [] };
  const scan = await scanContracts(reader, requests);
  const observations: Observation[] = [];
  for (const id of new Set(requests.map((r) => r.contract.id))) {
    const observation = observationOf(sliceScan(scan, id), id);
    if (observation !== null) observations.push(observation);
  }
  return { contracts: ids.size, observations };
}

/** Reads, then appends one row per observed contract. */
export async function recordObservations(
  query: Query,
  reader: LedgerEntryReader,
  network: ObservedNetwork = 'testnet',
): Promise<ObserveSummary> {
  const { contracts, observations } = await observeWatched(query, reader, network);
  for (const o of observations)
    await query(insertObservationSql(network), [
      o.contractId,
      o.observedAtLedger,
      JSON.stringify(o.scan),
      o.health,
    ]);
  return { contracts, written: observations.length, skipped: contracts - observations.length };
}

/**
 * The mainnet RPCs to try, in order: `MAINNET_RPC_URL` (a secret, may carry a provider key) first,
 * then the comma-separated `MAINNET_RPC_URLS` (plain vars, public keyless endpoints). Only
 * `https:` URLs; anything else is dropped. Duplicates are dropped.
 */
export function mainnetRpcCandidates(env: {
  readonly MAINNET_RPC_URL?: string | undefined;
  readonly MAINNET_RPC_URLS?: string | undefined;
}): readonly string[] {
  const raw = [env.MAINNET_RPC_URL ?? '', ...(env.MAINNET_RPC_URLS ?? '').split(',')];
  const out: string[] = [];
  for (const r of raw) {
    const u = r.trim();
    if (u === '' || out.includes(u)) continue;
    try {
      if (new URL(u).protocol === 'https:') out.push(u);
    } catch {
      // not a URL: dropped
    }
  }
  return out;
}

/**
 * Testnet observations, then mainnet ones when a mainnet RPC is configured (environments fase B1,
 * 2026-12-10). Mainnet is read-only: only `observations` rows. The first candidate whose
 * `getNetwork` proves the mainnet passphrase is used; if none does, mainnet is skipped this tick
 * and logged. Logs name the candidate by its position, never its URL (a URL can carry a key).
 */
export async function observeAll(
  query: Query,
  testnetReader: LedgerEntryReader,
  env: {
    readonly MAINNET_RPC_URL?: string | undefined;
    readonly MAINNET_RPC_URLS?: string | undefined;
  },
  doFetch: FetchLike = (url, init) => fetch(url, init),
  log: (entry: Record<string, unknown>) => void = (e) => console.log(JSON.stringify(e)),
): Promise<ObserveSummary> {
  const testnet = await recordObservations(query, testnetReader, 'testnet');
  const candidates = mainnetRpcCandidates(env);
  if (candidates.length === 0) return testnet;
  let rpcUrl: string | undefined;
  let rpcIndex = -1;
  for (const [i, url] of candidates.entries()) {
    if (await rpcPassphraseIs(url, NETWORKS.mainnet.passphrase, doFetch, DEFAULT_RPC_TIMEOUT_MS)) {
      rpcUrl = url;
      rpcIndex = i;
      break;
    }
  }
  if (rpcUrl === undefined) {
    log({
      event: 'scheduler.observe_mainnet_skipped',
      reason: 'NETWORK_MISMATCH',
      candidates: candidates.length,
    });
    return testnet;
  }
  const mainnet = await recordObservations(
    query,
    createFetchReader({
      rpcUrl,
      fetch: doFetch,
      timeoutMs: DEFAULT_RPC_TIMEOUT_MS,
      network: 'mainnet',
    }),
    'mainnet',
  );
  log({ event: 'scheduler.observe_mainnet', rpc: rpcIndex, ...mainnet });
  return {
    contracts: testnet.contracts + mainnet.contracts,
    written: testnet.written + mainnet.written,
    skipped: testnet.skipped + mainnet.skipped,
  };
}
