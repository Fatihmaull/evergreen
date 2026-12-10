/**
 * Fase B1 (2026-12-10): mainnet observations are read-only, need MAINNET_RPC_URL, and need the RPC
 * to prove the mainnet passphrase first. No network: fake RPC and fake database.
 */
import { readFileSync } from 'node:fs';
import { NETWORKS } from '@evergreen-stellar/core';
import { describe, expect, it } from 'vitest';
import { createFetchReader } from '../src/due.js';
import {
  INSERT_OBSERVATION_SQL,
  mainnetRpcCandidates,
  WATCHED_SQL,
  insertObservationSql,
  observeAll,
  watchedSql,
} from '../src/observe.js';
import type { Query } from '../src/hosted-store.js';
import type { FetchLike } from '../src/tick.js';

const A = 'CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L';
const fixture = JSON.parse(
  readFileSync(
    new URL(
      '../../../packages/core/test/fixtures/getLedgerEntries-guinea-pig-a.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as { result: { latestLedger: number; entries: { key: string }[] } };

const TESTNET_RPC = 'https://testnet.example.invalid';
const MAINNET_RPC = 'https://mainnet.example.invalid';

/** Answers getNetwork with `passphrase` and getLedgerEntries from the fixture. Records URLs. */
function fakeRpc(passphrase: string, perUrl: Record<string, string> = {}) {
  const calls: string[] = [];
  const fetch: FetchLike = (url, init) => {
    const body = JSON.parse(String(init.body)) as { method: string; params?: { keys: string[] } };
    calls.push(`${url} ${body.method}`);
    const result =
      body.method === 'getNetwork'
        ? { passphrase: perUrl[url] ?? passphrase }
        : {
            latestLedger: fixture.result.latestLedger,
            entries: fixture.result.entries.filter((e) => body.params!.keys.includes(e.key)),
          };
    return Promise.resolve(new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result })));
  };
  return { fetch, calls };
}

/** Watches A on both networks; records each INSERT with the SQL that ran. */
function fakeDb() {
  const inserts: { sql: string; contract: unknown }[] = [];
  const query: Query = (text, params) => {
    if (text === watchedSql('testnet') || text === watchedSql('mainnet'))
      return Promise.resolve([{ contract_id: A, scope: { noDataKeys: true } }]);
    if (text === insertObservationSql('testnet') || text === insertObservationSql('mainnet')) {
      inserts.push({ sql: text, contract: params[0] });
      return Promise.resolve([]);
    }
    return Promise.reject(new Error(`unexpected SQL: ${text}`));
  };
  return { query, inserts };
}

const testnetReader = (f: FetchLike) =>
  createFetchReader({ rpcUrl: TESTNET_RPC, fetch: f, timeoutMs: 1000 });

describe('mainnet observations', () => {
  it('keeps the testnet SQL byte-identical (0008/0019 grants were checked against it)', () => {
    expect(watchedSql('testnet')).toBe(WATCHED_SQL);
    expect(insertObservationSql('testnet')).toBe(INSERT_OBSERVATION_SQL);
    expect(watchedSql('mainnet')).toContain("network = 'mainnet'");
    expect(insertObservationSql('mainnet')).toContain("VALUES ('mainnet'");
  });

  it('🔴 without MAINNET_RPC_URL only testnet is observed', async () => {
    const db = fakeDb();
    const rpc = fakeRpc(NETWORKS.mainnet.passphrase);
    const s = await observeAll(db.query, testnetReader(rpc.fetch), {}, rpc.fetch, () => {});
    expect(s.written).toBe(1);
    expect(db.inserts.map((i) => i.sql)).toEqual([insertObservationSql('testnet')]);
    expect(rpc.calls.some((c) => c.split(' ')[0] === MAINNET_RPC)).toBe(false);
  });

  it('🔴 with a proven mainnet RPC, mainnet rows are appended as mainnet', async () => {
    const db = fakeDb();
    const rpc = fakeRpc(NETWORKS.mainnet.passphrase);
    const logs: Record<string, unknown>[] = [];
    const s = await observeAll(
      db.query,
      testnetReader(rpc.fetch),
      { MAINNET_RPC_URL: MAINNET_RPC },
      rpc.fetch,
      (e) => logs.push(e),
    );
    expect(s).toEqual({ contracts: 2, written: 2, skipped: 0 });
    expect(db.inserts.map((i) => i.sql)).toEqual([
      insertObservationSql('testnet'),
      insertObservationSql('mainnet'),
    ]);
    expect(rpc.calls).toContain(`${MAINNET_RPC} getNetwork`);
    expect(logs[0]?.['event']).toBe('scheduler.observe_mainnet');
  });

  it('🔴 an RPC that is not on the mainnet passphrase is never read as mainnet', async () => {
    const db = fakeDb();
    const rpc = fakeRpc(NETWORKS.testnet.passphrase);
    const logs: Record<string, unknown>[] = [];
    const s = await observeAll(
      db.query,
      testnetReader(rpc.fetch),
      { MAINNET_RPC_URL: MAINNET_RPC },
      rpc.fetch,
      (e) => logs.push(e),
    );
    expect(s.written).toBe(1);
    expect(db.inserts.map((i) => i.sql)).toEqual([insertObservationSql('testnet')]);
    expect(rpc.calls.filter((c) => c.split(' ')[0] === MAINNET_RPC)).toEqual([
      `${MAINNET_RPC} getNetwork`,
    ]);
    expect(logs).toEqual([
      { event: 'scheduler.observe_mainnet_skipped', reason: 'NETWORK_MISMATCH', candidates: 1 },
    ]);
  });

  it('🔴 falls back to the next candidate when the first is not mainnet', async () => {
    const PUBLIC = 'https://public.example.invalid';
    const db = fakeDb();
    const rpc = fakeRpc(NETWORKS.mainnet.passphrase, {
      [MAINNET_RPC]: NETWORKS.testnet.passphrase,
    });
    const logs: Record<string, unknown>[] = [];
    const s = await observeAll(
      db.query,
      testnetReader(rpc.fetch),
      { MAINNET_RPC_URL: MAINNET_RPC, MAINNET_RPC_URLS: ` ${PUBLIC} ` },
      rpc.fetch,
      (e) => logs.push(e),
    );
    expect(s.written).toBe(2);
    expect(rpc.calls.filter((c) => c.split(' ')[0] === MAINNET_RPC)).toEqual([
      `${MAINNET_RPC} getNetwork`,
    ]);
    expect(rpc.calls).toContain(`${PUBLIC} getLedgerEntries`);
    expect(logs[0]).toMatchObject({ event: 'scheduler.observe_mainnet', rpc: 1 });
  });

  it('keeps only https candidates, secret first, without duplicates', () => {
    expect(
      mainnetRpcCandidates({
        MAINNET_RPC_URL: 'https://a.example.invalid',
        MAINNET_RPC_URLS:
          'https://b.example.invalid, http://c.example.invalid,not a url,,https://a.example.invalid',
      }),
    ).toEqual(['https://a.example.invalid', 'https://b.example.invalid']);
    expect(mainnetRpcCandidates({})).toEqual([]);
  });
});
