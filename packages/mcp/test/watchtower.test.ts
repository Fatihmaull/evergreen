import { describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { WATCHTOWER_CONTRACTS } from '@evergreen-stellar/core';
import type { ScanResult } from '@evergreen-stellar/shared-types';
import { createEvergreenMcpServer, MAX_CONTRACTS_PER_CALL, rankWatchtower } from '../src/server.js';
import type { McpDependencies, WatchtowerListing } from '../src/server.js';
import { readerFromFixture } from '../../core/test/mock-rpc.js';

// PH2-E6-01: `watchtower` ranks the dashboard Watchtower page's own contract
// list by soonest expiry, with the page's rule (apps/web/src/lib/watchtower-view.ts):
// archived first, then the soonest-ending instance or code entry, unreadable last.
// Offline: a recorded fixture or a constructed ScanResult, never the network.

const FIXTURE = new URL(
  '../../core/test/fixtures/getLedgerEntries-guinea-pig-a.json',
  import.meta.url,
).pathname;
const A = 'CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L';
const listing = (id: string, name = id.slice(0, 6)): WatchtowerListing => ({
  id,
  name,
  protocol: 'Test',
  source: 'https://example.org/deployments',
});

function deps(overrides: Partial<McpDependencies> = {}): McpDependencies {
  return {
    network: 'mainnet',
    connect: vi.fn(async () => ({ ...readerFromFixture(FIXTURE), network: 'mainnet' as const })),
    priceExtend: vi.fn(async () => {
      throw new Error('watchtower never prices');
    }),
    watchtower: [listing(A, 'Guinea pig A')],
    ...overrides,
  };
}

async function connected(d: McpDependencies) {
  const server = createEvergreenMcpServer(d);
  const client = new Client({ name: 'test', version: '0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

function text(result: Awaited<ReturnType<Client['callTool']>>): string {
  return (result.content as { text: string }[])[0]!.text;
}

describe('watchtower tool (PH2-E6-01)', () => {
  it('fits the shared list in one read, so no contract is silently dropped', () => {
    expect(WATCHTOWER_CONTRACTS.length).toBeGreaterThan(0);
    expect(WATCHTOWER_CONTRACTS.length).toBeLessThanOrEqual(MAX_CONTRACTS_PER_CALL);
  });

  it('refuses on a testnet server without reading anything', async () => {
    const d = deps({ network: 'testnet' });
    const result = await (await connected(d)).callTool({ name: 'watchtower', arguments: {} });
    expect(result.isError).toBe(true);
    expect(text(result)).toContain('--network mainnet');
    expect(d.connect).not.toHaveBeenCalled();
  });

  it('takes no arguments: an rpcUrl, network or contract list is refused', async () => {
    const d = deps();
    const client = await connected(d);
    for (const args of [{ rpcUrl: 'https://x.invalid' }, { network: 'testnet' }, { ids: [A] }]) {
      const result = await client.callTool({ name: 'watchtower', arguments: args });
      expect(result.isError).toBe(true);
    }
    expect(d.connect).not.toHaveBeenCalled();
  });

  it('reads the list on mainnet and reports the binding entry with ledgers and days', async () => {
    const result = await (await connected(deps())).callTool({ name: 'watchtower', arguments: {} });
    expect(result.isError).toBeFalsy();
    const body = JSON.parse(text(result));
    expect(body.network).toBe('mainnet');
    expect(body.contracts).toHaveLength(1);
    const [row] = body.contracts;
    expect(row.name).toBe('Guinea pig A');
    expect(['instance', 'code']).toContain(row.bindingEntry);
    expect(Number.isSafeInteger(row.remainingLedgers)).toBe(true);
    expect(row.approxDaysLeft).toBe(Math.floor((row.remainingLedgers * 5) / 86_400));
  });

  it('says it could not read rather than inventing numbers when the RPC fails', async () => {
    const d = deps({
      connect: vi.fn(async () => {
        throw new Error('https://rpc.example/key=SECRET down');
      }),
    });
    const result = await (await connected(d)).callTool({ name: 'watchtower', arguments: {} });
    expect(result.isError).toBe(true);
    expect(text(result)).not.toContain('SECRET');
  });
});

describe('rankWatchtower — the page rule', () => {
  const [X, Y, Z, W] = ['CX', 'CY', 'CZ', 'CW'];
  const known = (ends: number, observed = 1000) => ({
    status: 'known' as const,
    endsAtLedger: ends,
    remainingLedgers: ends - observed,
  });
  const entry = (kind: 'instance' | 'code', contracts: string[], ttl: unknown) => ({
    kind,
    contracts,
    observedAtLedger: 1000,
    ttl,
  });
  const scan = {
    network: 'mainnet',
    issues: [],
    entries: {
      xi: entry('instance', [X], known(500_000)),
      xc: entry('code', [X], known(20_000)), // X's code ends first: binding
      yi: entry('instance', [Y], known(2_000_000)),
      zi: entry('instance', [Z], { status: 'expired', endedAtLedger: 900 }),
      zc: entry('code', [Z], known(3_000_000)),
      wi: entry('instance', [W], { status: 'unavailable' }),
    },
  } as unknown as ScanResult;

  const ranked = rankWatchtower(scan, [listing(Y), listing(W), listing(X), listing(Z)]);

  it('puts archived first, then soonest end, then unreadable', () => {
    expect(ranked.contracts.map((c) => c.id)).toEqual([Z, X, Y, W]);
    expect(ranked.contracts[0]!.health).toBe('archived');
    expect(ranked.contracts[3]!.health).toBe('unknown');
  });

  it("uses the contract's soonest-ending entry, here its code", () => {
    const x = ranked.contracts[1] as {
      bindingEntry: string;
      remainingLedgers: number;
      health: string;
    };
    expect(x.bindingEntry).toBe('code');
    expect(x.remainingLedgers).toBe(19_000);
    expect(x.health).toBe('warning');
  });

  it('rounds days down, never up', () => {
    const x = ranked.contracts[1] as { approxDaysLeft: number };
    expect(x.approxDaysLeft).toBe(1); // 19,000 × 5 s = 1.1 days
  });
});
