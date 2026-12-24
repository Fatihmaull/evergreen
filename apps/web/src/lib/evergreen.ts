/**
 * The one place the web talks to the engine's own code.
 *
 * Everything graded or counted here comes from `@evergreen-stellar/core`, and
 * the verdict and health report come from the CLI's library entry, which
 * imports only core. Nothing about health, thresholds, sharing or blast radius
 * is re-derived here — that is the rule the spec calls "reuse, do not
 * re-derive", and #195 moves the rest of the CLI's presentation rules into core.
 */
import {
  DEFAULT_CRITICAL_LEDGERS,
  assessEntryWithThresholds,
  connectNetwork,
  coverageIssues,
  createSimulatingQuoter,
  estimateEndsAt,
  estimateRent,
  hasExpired,
  isValidContractId,
  readStateArchivalSettings as readArchivalSettings,
  resolveExtendTarget,
  resolveHealthThresholds,
  scanContract,
  scanContracts,
  worstHealth,
} from '../../../../packages/core/src/index';
import type {
  EntryAssessment,
  EntryHealth,
  NetworkChoice,
} from '../../../../packages/core/src/index';
import { exitCodeFor, healthReport } from '../../../../packages/cli/src/index';
import type {
  LedgerEntryTTL,
  ScanIssue,
  ScanResult,
} from '../../../../packages/shared-types/src/index';
import { rpc } from '@stellar/stellar-sdk';
import { NETWORK } from './network';

/** Our own contracts, from `docs/SETUP.md`. No other IDs are hard-coded anywhere. */
export const OUR_CONTRACTS = [
  { id: 'CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L', label: 'guinea-pig A' },
  { id: 'CCYGO7KQ6FCAZBZAUWAPCAX4RBDIPZK4BJR2KGKISEIGARTJPB7KLTTQ', label: 'guinea-pig B' },
  { id: 'CCLW55OIEDHKS5DHDGEA3B2F2ZVOTRXZIOPO36SCMHNQV3VQEGRR33FL', label: 'guinea-pig C' },
] as const;

export { isValidContractId, estimateEndsAt, hasExpired, worstHealth, DEFAULT_CRITICAL_LEDGERS };
export type { EntryAssessment, EntryHealth, LedgerEntryTTL, ScanIssue, ScanResult };

export interface AssessedEntry {
  readonly key: string;
  readonly entry: LedgerEntryTTL;
  readonly assessment: EntryAssessment;
}

export interface ScanReport {
  readonly result: ScanResult;
  /** Issues plus core's caveats, merged exactly as the CLI merges them (command.ts:260). */
  readonly issues: readonly ScanIssue[];
  readonly entries: readonly AssessedEntry[];
  readonly worst: EntryHealth | undefined;
  /** error · incomplete · below-threshold · ok — from the CLI's exit code, not re-derived. */
  readonly verdict: 'error' | 'incomplete' | 'below-threshold' | 'ok';
  readonly partial: boolean;
  readonly thresholds: { readonly warnBelowLedgers: number; readonly criticalBelowLedgers: number };
  readonly observedAtLedger: number | undefined;
}

const VERDICTS = ['ok', 'below-threshold', 'error', 'incomplete'] as const;

export function report(result: ScanResult): ScanReport {
  const issues = [...result.issues, ...coverageIssues(result)];
  const thresholds = resolveHealthThresholds({
    bumpWhenRemainingLedgersBelow: DEFAULT_CRITICAL_LEDGERS,
  });
  const entries = Object.entries(result.entries).map(([key, entry]) => ({
    key,
    entry,
    assessment: assessEntryWithThresholds(entry, thresholds),
  }));
  const ledgers = entries.map((e) => e.entry.observedAtLedger);
  return {
    result,
    issues,
    entries,
    worst: worstHealth(entries.map((e) => e.assessment)),
    verdict: VERDICTS[exitCodeFor(result, DEFAULT_CRITICAL_LEDGERS)] ?? 'error',
    partial: issues.length > 0,
    thresholds,
    observedAtLedger: ledgers.length > 0 ? Math.max(...ledgers) : undefined,
  };
}

/** The health block the CLI puts in `--json`, for the JSON panel. */
export function health(result: ScanResult): unknown {
  return healthReport(result, DEFAULT_CRITICAL_LEDGERS);
}

/**
 * An `rpc.Server` whose network has been checked, for every live read.
 *
 * `connectNetwork` compares the RPC's reported passphrase, so `reader()` was
 * safe — but `archivalSettings()` and `quoteRent()` built their own
 * `new rpc.Server(NETWORK.rpcUrl)` and compared nothing. Rakha found that on
 * #345: point the build at another network's endpoint and those two would
 * read it and render the answer, on a page whose footer says "Testnet only".
 * A URL that says testnet proves nothing about what it serves; the passphrase
 * is the only thing that does.
 *
 * Verified ONCE and memoised, including the rejection. Three live panels on
 * one page must not mean three `getNetwork` round trips, and a failed check
 * must not be retried into a success by the next caller.
 */
const verified = new Map<string, Promise<rpc.Server>>();

/**
 * `net` defaults to the build's network. The allowance screen and the Extend
 * now dialog pass mainnet for a mainnet wallet or row (fase B3d); the check is
 * the same, memoised per network and endpoint.
 */
export function verifiedServer(net: NetworkChoice = NETWORK): Promise<rpc.Server> {
  const memo = `${net.name} ${net.rpcUrl}`;
  let found = verified.get(memo);
  if (found === undefined) {
    found = (async () => {
      const server = new rpc.Server(net.rpcUrl);
      const { passphrase } = await server.getNetwork();
      if (passphrase !== net.passphrase) {
        throw new Error(
          `Refusing to read: this page is reading ${net.name}, but ${net.rpcUrl} reports ` +
            `"${passphrase}". Nothing on this page may show data from another network.`,
        );
      }
      return server;
    })();
    verified.set(memo, found);
  }
  return found;
}

/** Test seam: forget the memoised verification. Not used by the site. */
export function forgetVerifiedServer(): void {
  verified.clear();
}

export async function reader(
  net: NetworkChoice = NETWORK,
): Promise<Awaited<ReturnType<typeof connectNetwork>>> {
  return connectNetwork(net, await verifiedServer(net));
}

/** The network's own archival configuration, read live — never hard-coded. */
export async function archivalSettings(): Promise<
  Awaited<ReturnType<typeof readArchivalSettings>>
> {
  return readArchivalSettings(await verifiedServer());
}

/**
 * How long a chain read may take before the page says so (plan v2 #19, Rakha's
 * audit 2 Dec: Blast radius sat on "Reading 1 contract…" with no end). The RPC
 * client has no timeout of its own, so a request that never settles held the
 * page forever.
 */
export const CHAIN_TIMEOUT_MS = 20_000;

/** A chain read that did not answer in time. It says nothing about the contract. */
export class ChainTimeoutError extends Error {
  constructor(readonly ms: number) {
    super(`The chain did not answer within ${Math.round(ms / 1000)} s.`);
    this.name = 'ChainTimeoutError';
  }
}

/**
 * `work`, or a `ChainTimeoutError` after `ms`. The request itself is not
 * cancelled (the SDK takes no signal); its late answer is ignored. A timeout
 * also forgets the memoised network check, so Try again checks afresh rather
 * than waiting on the same stuck request.
 */
export function withChainTimeout<T>(work: Promise<T>, ms = CHAIN_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      verified.clear();
      reject(new ChainTimeoutError(ms));
    }, ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

export const isChainTimeout = (e: unknown): e is ChainTimeoutError =>
  e instanceof ChainTimeoutError;

export async function scanOne(
  id: string,
  dataKeys: readonly string[] = [],
  net: NetworkChoice = NETWORK,
): Promise<ScanResult> {
  return withChainTimeout((async () => scanContract(await reader(net), { id }, dataKeys))());
}

/**
 * `noDataKeys` declares that no data keys are passed for any contract, so the
 * coverage says "none declared" instead of "none supplied" (the Watchtower
 * reads third-party contracts whose storage keys it cannot know).
 */
export async function scanMany(
  ids: readonly string[],
  net: NetworkChoice = NETWORK,
  opts: { readonly noDataKeys?: boolean } = {},
): Promise<ScanResult> {
  return withChainTimeout(
    (async () =>
      scanContracts(
        await reader(net),
        ids.map((id) => ({ contract: { id }, ...(opts.noDataKeys ? { noDataKeys: true } : {}) })),
      ))(),
  );
}

export interface RentQuote {
  readonly totalRentStroops: string;
  readonly byEntry: Readonly<Record<string, string>>;
  readonly pricedAtLedger: number;
  readonly additionalLedgers: number;
  readonly cappedEntries: number;
  /**
   * Entries core deliberately left out of the quote, with its own reason.
   * `rent.ts` says of this list: "Never silently dropped." The web dropped it
   * silently anyway, so an archived entry vanished from the bill with no word
   * about why it could not be priced.
   */
  readonly excluded: readonly {
    readonly entryKey: string;
    readonly reason: string;
    readonly detail: string;
  }[];
}

/**
 * Rent only, priced by simulation. The CLI's total also carries the
 * non-refundable resource and base fees, and that assembly lives in its `bin.ts`
 * where the browser cannot reach it (#195) — so this panel says "rent", never
 * "total".
 */
export async function quoteRent(
  scan: ScanResult,
  additionalLedgers: number,
  net: NetworkChoice = NETWORK,
  /**
   * `by`: each entry gets `additionalLedgers` more (the Scanner's question).
   * `to`: each entry is raised to `additionalLedgers` ledgers from now, the way the
   * engine's `ExtendFootprintTTL { extendTo }` does it; an entry already past that is
   * left alone and costs nothing (Extend now, 23 Dec 2026).
   */
  semantics: 'by' | 'to' = 'by',
): Promise<RentQuote> {
  const server = await verifiedServer(net);
  const settings = await readArchivalSettings(server);
  const targets: Record<string, number> = {};
  let cappedEntries = 0;
  for (const [key, entry] of Object.entries(scan.entries)) {
    if (entry.ttl.status !== 'known') continue;
    // `extendTTL` cannot reach an entry past its final live ledger; core
    // excludes those itself. Asking for a target for one is meaningless, and
    // `hasExpired` is core's boundary rather than a local `< 0`.
    if (hasExpired(entry.ttl.remainingLedgers)) continue;
    if (semantics === 'to') {
      const target = Math.min(additionalLedgers, settings.maxEntryTtl - 1);
      if (target < additionalLedgers) cappedEntries += 1;
      // The simulation prices an entry already past the floor at 0, as the chain does.
      targets[key] = target;
      continue;
    }
    const resolved = resolveExtendTarget({
      currentRemainingLedgers: entry.ttl.remainingLedgers,
      additionalLedgers,
      maxEntryTtl: settings.maxEntryTtl,
    });
    if (resolved.wasCapped) cappedEntries += 1;
    targets[key] = resolved.extendToLedgers;
  }
  const quoter = createSimulatingQuoter(server, { networkPassphrase: net.passphrase });
  const { estimate, excluded } = await estimateRent(scan, { extendToLedgers: targets }, quoter);
  return {
    totalRentStroops: estimate.totalEstimatedRentStroops,
    byEntry: estimate.estimatedRentStroopsByEntry,
    pricedAtLedger: settings.observedAtLedger,
    additionalLedgers,
    cappedEntries,
    excluded: excluded.map((x) => ({ entryKey: x.entryKey, reason: x.reason, detail: x.detail })),
  };
}
