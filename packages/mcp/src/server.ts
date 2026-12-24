import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import {
  assessEntryWithThresholds,
  coverageIssues,
  DEFAULT_THRESHOLDS,
  isValidContractId,
  NetworkConfigError,
  NetworkMismatchError,
} from '@evergreen-stellar/core';
import type { ExtendPrice, LedgerEntryReader } from '@evergreen-stellar/core';
import { scanContracts } from '@evergreen-stellar/core';
import type { NetworkName, ScanResult } from '@evergreen-stellar/shared-types';

/**
 * Evergreen's MCP server (`PH2-E1-07`), in the shape Fatih decided:
 * - **read-only tools only: `scan`, `cost`, and `watchtower`** (added with the
 *   agent kit, `PH2-E6-01`). Nothing here signs, submits or
 *   holds a key. There is no extend tool, and the dependencies below give the
 *   server no way to build one;
 * - **the network is chosen at server start**, never per call;
 * - **the RPC URL comes from the environment only**, never a tool argument,
 *   because tool arguments are visible in chat and a URL can carry a provider key.
 *   The input schemas are strict, so an unknown argument such as `rpcUrl` is
 *   refused rather than ignored.
 */
export const SERVER_NAME = 'evergreen';
export const SERVER_VERSION = '0.1.0';

/** Ceiling on contracts per call, so one tool call cannot fan out into an unbounded read. */
export const MAX_CONTRACTS_PER_CALL = 10;
/** The CLI's default for `--cost --ledgers`: about 30 days at ~5 s a ledger. */
export const DEFAULT_ADDITIONAL_LEDGERS = 518_400;

/** One curated mainnet contract for `watchtower`: core's `WATCHTOWER_CONTRACTS` shape. */
export interface WatchtowerListing {
  readonly id: string;
  readonly name: string;
  readonly protocol: string;
  readonly role?: string;
  readonly source: string;
}

/** Ledgers to an approximate day count, at the ~5 s a ledger the primer uses for display. */
const SECONDS_PER_LEDGER = 5;

export interface McpDependencies {
  /** Fixed at start (`--network` or `EVERGREEN_NETWORK`), reported with every result. */
  readonly network: NetworkName;
  /** A reader verified against the chosen network. */
  connect(): Promise<LedgerEntryReader>;
  /** Simulation-only pricing: core's `priceExtend`. */
  priceExtend(args: {
    readonly scan: ScanResult;
    readonly additionalLedgers: number;
  }): Promise<ExtendPrice>;
  /**
   * The curated mainnet list `watchtower` reads (`PH2-E6-01`): core's
   * `WATCHTOWER_CONTRACTS`, the same module the dashboard's Watchtower page uses,
   * so an agent and the page report the same contracts.
   */
  readonly watchtower?: readonly WatchtowerListing[];
}

const contractId = z
  .string()
  .refine(isValidContractId, { message: 'Not a valid Soroban contract ID (C…, 56 characters).' });

const dataKeys = z
  .array(z.string().min(1))
  .max(200)
  .optional()
  .describe('Optional base64 XDR LedgerKeys for persistent data entries, as in a CLI keys file.');

export const scanInput = z
  .object({
    contractIds: z.array(contractId).min(1).max(MAX_CONTRACTS_PER_CALL),
    dataKeys,
  })
  .strict();

export const watchtowerInput = z.object({}).strict();

export const costInput = z
  .object({
    contractId,
    dataKeys,
    additionalLedgers: z.number().int().positive().max(10_000_000).optional(),
  })
  .strict();

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

function json(value: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
}

function refusal(message: string): CallToolResult {
  return { isError: true, content: [{ type: 'text', text: message }] };
}

/** Never echo the RPC URL: it is server configuration and may carry a key. */
function connectFailure(error: unknown): CallToolResult {
  if (error instanceof NetworkConfigError || error instanceof NetworkMismatchError) {
    return refusal(error.message);
  }
  return refusal(
    'Could not reach the Stellar RPC endpoint configured for this server. Nothing was read.',
  );
}

async function scan(
  deps: McpDependencies,
  ids: readonly string[],
  keys: readonly string[] | undefined,
): Promise<ScanResult | CallToolResult> {
  let reader: LedgerEntryReader;
  try {
    reader = await deps.connect();
  } catch (error) {
    return connectFailure(error);
  }
  const scanned = await scanContracts(
    reader,
    ids.map((id) =>
      keys === undefined ? { contract: { id } } : { contract: { id }, dataKeys: keys },
    ),
  );
  // As the CLI does: a scan that is incomplete must not hand a machine an empty issues array.
  return { ...scanned, issues: [...scanned.issues, ...coverageIssues(scanned)] };
}

function isToolResult(value: ScanResult | CallToolResult): value is CallToolResult {
  return 'content' in value;
}

export function createEvergreenMcpServer(deps: McpDependencies): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });

  server.registerTool(
    'scan',
    {
      title: 'Scan contract TTL',
      description:
        `Read the TTL of Soroban contracts on ${deps.network} (instance, code, and any data keys given). ` +
        'Returns the same ScanResult shape as `evergreen scan --json`. Read-only: never signs or submits.',
      inputSchema: scanInput,
      annotations: READ_ONLY,
    },
    async ({ contractIds, dataKeys: keys }) => {
      const result = await scan(deps, contractIds, keys);
      return isToolResult(result) ? result : json(result);
    },
  );

  server.registerTool(
    'cost',
    {
      title: 'Price an extend',
      description:
        `Estimate what extending one contract's entries on ${deps.network} would cost, by simulation. ` +
        'An estimate to budget against, not a quoted price. Read-only: never signs or submits.',
      inputSchema: costInput,
      annotations: READ_ONLY,
    },
    async ({ contractId: id, dataKeys: keys, additionalLedgers }) => {
      const result = await scan(deps, [id], keys);
      if (isToolResult(result)) return result;
      try {
        const price = await deps.priceExtend({
          scan: result,
          additionalLedgers: additionalLedgers ?? DEFAULT_ADDITIONAL_LEDGERS,
        });
        return json({ network: result.network, contractId: id, estimate: price });
      } catch {
        return refusal('Could not price the extend by simulation. Nothing was submitted.');
      }
    },
  );

  server.registerTool(
    'watchtower',
    {
      title: 'Which big mainnet DeFi contract expires first',
      description:
        'Read the TTL of a curated list of the largest Stellar DeFi contracts on mainnet (the list on ' +
        "useevergreen.dev's Watchtower page) and rank them by the soonest expiry of each contract's " +
        'instance or code entry. Needs the server started with --network mainnet. Read-only: never signs or submits.',
      inputSchema: watchtowerInput,
      annotations: READ_ONLY,
    },
    async () => watchtower(deps),
  );

  return server;
}

async function watchtower(deps: McpDependencies): Promise<CallToolResult> {
  const listed = deps.watchtower ?? [];
  if (deps.network !== 'mainnet')
    return refusal(
      `watchtower reads mainnet contracts, but this server was started on ${deps.network}. ` +
        'Start it with --network mainnet and a mainnet SOROBAN_RPC_URL. Nothing was read.',
    );
  if (listed.length === 0)
    return refusal('No watchtower contracts are configured. Nothing was read.');
  if (listed.length > MAX_CONTRACTS_PER_CALL)
    return refusal('The watchtower list is longer than one read allows. Nothing was read.');
  const result = await scan(
    deps,
    listed.map((c) => c.id),
    undefined,
  );
  if (isToolResult(result)) return result;
  return json(rankWatchtower(result, listed));
}

/**
 * Rank a scan of the watchtower list. Exported for tests; pure.
 *
 * The same rule as the dashboard's Watchtower page (apps/web/src/lib/
 * watchtower-view.ts, its bindingEntry): per contract, an EXPIRED instance or
 * code entry wins and ranks first; otherwise the live entry that ends soonest;
 * a contract with nothing readable ranks last.
 */
export interface WatchtowerBoard {
  readonly network: ScanResult['network'];
  readonly rankedBy: string;
  readonly daysAre: string;
  readonly contracts: readonly ({
    readonly id: string;
    readonly name: string;
    readonly protocol: string;
    readonly source: string;
    readonly health: string;
  } & Record<string, unknown>)[];
  readonly issues: ScanResult['issues'];
}

export function rankWatchtower(
  result: ScanResult,
  listed: readonly WatchtowerListing[],
): WatchtowerBoard {
  const rows = listed.map((listing) => {
    const own = Object.values(result.entries).filter(
      (e) => (e.kind === 'instance' || e.kind === 'code') && e.contracts.includes(listing.id),
    );
    const base = {
      id: listing.id,
      name: listing.name,
      protocol: listing.protocol,
      ...(listing.role === undefined ? {} : { role: listing.role }),
      source: listing.source,
    };
    const expired = own.find((e) => e.ttl.status === 'expired');
    if (expired !== undefined)
      return {
        rank: 0,
        sortKey: 0,
        row: {
          ...base,
          health: 'archived',
          bindingEntry: expired.kind,
          note: 'Archived: the contract fails until this entry is restored.',
        },
      };
    const live = own.filter((e) => e.ttl.status === 'known').sort((a, b) => endsAt(a) - endsAt(b));
    const soonest = live[0];
    if (soonest === undefined || soonest.ttl.status !== 'known')
      return {
        rank: 2,
        sortKey: 0,
        row: { ...base, health: 'unknown', note: 'No instance or code TTL could be read.' },
      };
    const left = soonest.ttl.remainingLedgers;
    return {
      rank: 1,
      sortKey: soonest.ttl.endsAtLedger,
      row: {
        ...base,
        health: assessEntryWithThresholds(soonest, DEFAULT_THRESHOLDS).health,
        bindingEntry: soonest.kind,
        remainingLedgers: left,
        endsAtLedger: soonest.ttl.endsAtLedger,
        approxDaysLeft: Math.floor((left * SECONDS_PER_LEDGER) / 86_400),
        sharedCode: own.some((e) => e.kind === 'code' && e.contracts.length > 1),
      },
    };
  });
  rows.sort((a, b) => a.rank - b.rank || a.sortKey - b.sortKey);
  return {
    network: result.network,
    rankedBy:
      'archived first, then the soonest-ending instance or code entry of each contract; unreadable last',
    daysAre: `approximate and rounded down, at ${SECONDS_PER_LEDGER} s a ledger; ledgers are exact`,
    contracts: rows.map((r) => r.row),
    issues: result.issues,
  };
}

function endsAt(entry: ScanResult['entries'][string]): number {
  return entry.ttl.status === 'known' ? entry.ttl.endsAtLedger : Number.POSITIVE_INFINITY;
}
