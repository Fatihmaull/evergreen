import {
  Account,
  Networks,
  SorobanDataBuilder,
  Transaction,
  TransactionBuilder,
  xdr,
} from '@stellar/stellar-sdk';
import { describe, expect, it, vi } from 'vitest';
import { instanceKey } from '../src/rpc.js';
import { buildUnsignedExtensions, UNSIGNED_VALIDITY_SECONDS } from '../src/extend-rpc.js';
import { ExtensionBuildError, planExtension, planUnsignedExtension } from '../src/extend.js';
import type { ScanResult } from '@evergreen-stellar/shared-types';

// PH2-E6-02: `extend --build-only` builds UNSIGNED envelopes, on testnet or
// mainnet, for a human to sign. These pin what makes that safe: the envelope is
// exactly the planned extend, carries no signature, names the chosen network,
// and an RPC serving another network is refused.

const CONTRACT = 'CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L';
const SOURCE = 'GDGAWY723FYFB5TNSHLQFYGRXMPITSP4KDEHTK4IRLKVGSX6QSKZMASE';
const KEY = instanceKey(CONTRACT);
const ENTRY = {
  entryKey: KEY,
  kind: 'instance' as const,
  contracts: [CONTRACT],
  before: { observedAtLedger: 1000, endsAtLedger: 1100 },
  extendToLedgers: 120,
  wasCapped: false,
  skip: false,
};

function server(passphrase: string) {
  return {
    getNetwork: vi.fn(async () => ({ passphrase })),
    getAccount: vi.fn(async () => new Account(SOURCE, '41')),
    simulateTransaction: vi.fn(async () => ({
      _parsed: true,
      id: '1',
      latestLedger: 1001,
      events: [],
      minResourceFee: '500',
      transactionData: new SorobanDataBuilder()
        .setReadOnly([xdr.LedgerKey.fromXDR(KEY, 'base64')])
        .setResourceFee('500'),
    })),
  };
}

describe('buildUnsignedExtensions (PH2-E6-02)', () => {
  it.each([
    ['testnet', Networks.TESTNET],
    ['mainnet', Networks.PUBLIC],
  ] as const)(
    'builds an unsigned %s envelope that is exactly the planned extend',
    async (network, passphrase) => {
      const before = Math.floor(Date.now() / 1000);
      const [built] = await buildUnsignedExtensions(server(passphrase), network, [ENTRY], SOURCE);
      expect(built!.network).toBe(network);
      expect(built!.networkPassphrase).toBe(passphrase);
      const tx = TransactionBuilder.fromXDR(built!.transactionXdr, passphrase) as Transaction;
      expect(tx.signatures).toHaveLength(0);
      expect(tx.source).toBe(SOURCE);
      expect(tx.sequence).toBe('42');
      expect(built!.sequence).toBe('42');
      expect(tx.operations).toHaveLength(1);
      expect(tx.operations[0]!.type).toBe('extendFootprintTtl');
      const maxTime = Number(tx.timeBounds!.maxTime);
      expect(maxTime).toBeGreaterThanOrEqual(before + UNSIGNED_VALIDITY_SECONDS);
      expect(maxTime).toBeLessThanOrEqual(before + UNSIGNED_VALIDITY_SECONDS + 5);
      expect(built!.validUntil).toBe(new Date(maxTime * 1000).toISOString());
      // The hash is the one a wallet will show for this network.
      expect(Buffer.from(tx.hash()).toString('hex')).toBe(built!.transactionHash);
    },
  );

  it('gives several entries consecutive sequence numbers', async () => {
    const built = await buildUnsignedExtensions(
      server(Networks.PUBLIC),
      'mainnet',
      [ENTRY, ENTRY],
      SOURCE,
    );
    expect(built.map((b) => b.sequence)).toEqual(['42', '43']);
  });

  it('refuses an RPC that serves another network than the one chosen', async () => {
    await expect(
      buildUnsignedExtensions(server(Networks.TESTNET), 'mainnet', [ENTRY], SOURCE),
    ).rejects.toThrow('another network');
    await expect(
      buildUnsignedExtensions(server(Networks.PUBLIC), 'testnet', [ENTRY], SOURCE),
    ).rejects.toThrow('another network');
  });

  it('refuses a no-op entry and an invalid payer', async () => {
    await expect(
      buildUnsignedExtensions(
        server(Networks.PUBLIC),
        'mainnet',
        [{ ...ENTRY, skip: true }],
        SOURCE,
      ),
    ).rejects.toThrow('no-op');
    await expect(
      buildUnsignedExtensions(server(Networks.PUBLIC), 'mainnet', [ENTRY], 'SNOTAKEY'),
    ).rejects.toThrow('payer');
  });
});

// A public RPC is several nodes behind one URL. Two of their answers pass on a
// second try: a node one ledger behind the scan (7 of 90 pairs measured on
// rpc.lightsail.network, 2026-12-25) and a node shedding load. The check that a
// simulation is not older than the scan stays.
describe('buildUnsignedExtensions on a busy or lagging public RPC', () => {
  type Rpc = ReturnType<typeof server>;
  type Answer = Awaited<ReturnType<Rpc['simulateTransaction']>>;
  /** An RPC error answer: no transactionData and no fee, as the SDK parses it. */
  const refused = (error: string) =>
    ({ _parsed: true, id: '1', latestLedger: 1001, events: [], error }) as unknown as Answer;
  const noWait = () => vi.fn<(ms: number) => Promise<void>>(async () => {});
  const build = (s: Rpc, wait: (ms: number) => Promise<void>) =>
    buildUnsignedExtensions(s, 'mainnet', [ENTRY], SOURCE, { wait });
  /** The usable answer `server` gives, with its call not counted. */
  async function usable(s: Rpc): Promise<Answer> {
    const answer = await s.simulateTransaction();
    s.simulateTransaction.mockClear();
    return answer;
  }

  it.each([
    ['a node a ledger behind the scan', (good: Answer) => ({ ...good, latestLedger: 999 })],
    ['a node shedding load', () => refused('preflight queue full; retry later')],
  ])('asks again after %s, and builds the same envelope', async (_label, first) => {
    const s = server(Networks.PUBLIC);
    s.simulateTransaction.mockResolvedValueOnce(first(await usable(s)));
    const wait = noWait();
    const [built] = await build(s, wait);
    expect(s.simulateTransaction).toHaveBeenCalledTimes(2);
    expect(wait.mock.calls).toEqual([[1_000]]);
    // Asking again must not spend a sequence number: 41 on chain, so 42.
    expect(built!.sequence).toBe('42');
    expect(built!.simulatedAtLedger).toBe(1001);
  });

  it('stops after three tries and still refuses a simulation older than the scan', async () => {
    const s = server(Networks.PUBLIC);
    s.simulateTransaction.mockResolvedValue({ ...(await usable(s)), latestLedger: 999 });
    const wait = noWait();
    await expect(build(s, wait)).rejects.toMatchObject({ step: 'simulation' });
    expect(s.simulateTransaction).toHaveBeenCalledTimes(3);
    expect(wait.mock.calls).toEqual([[1_000], [2_000]]);
  });

  it('takes any other simulation error as final', async () => {
    const s = server(Networks.PUBLIC);
    s.simulateTransaction.mockResolvedValue(refused('HostError: Error(Storage, MissingValue)'));
    const wait = noWait();
    await expect(build(s, wait)).rejects.toMatchObject({ step: 'simulation' });
    expect(s.simulateTransaction).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  it("names the step and drops the provider's text, which can carry the endpoint and its key", async () => {
    const leak = new Error('GET https://rpc.example/v1/SECRETKEY failed');
    const noPayer = server(Networks.PUBLIC);
    noPayer.getAccount.mockRejectedValue(leak);
    const noSimulation = server(Networks.PUBLIC);
    noSimulation.simulateTransaction.mockRejectedValue(leak);
    for (const [s, step] of [
      [noPayer, 'payer'],
      [noSimulation, 'simulation'],
    ] as const) {
      const error: unknown = await build(s, noWait()).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ExtensionBuildError);
      expect((error as ExtensionBuildError).step).toBe(step);
      expect(String(error)).not.toContain('SECRETKEY');
    }
  });
});

describe('planUnsignedExtension (PH2-E6-02)', () => {
  const scan = (network: 'testnet' | 'mainnet'): ScanResult =>
    ({
      network,
      scannedAt: '2026-12-24T00:00:00.000Z',
      latestLedger: 1000,
      contracts: [CONTRACT],
      entries: {
        [KEY]: {
          kind: 'instance',
          entryKey: KEY,
          contracts: [CONTRACT],
          observedAtLedger: 1000,
          ttl: { status: 'known', endsAtLedger: 1100, remainingLedgers: 100 },
        },
      },
      issues: [],
    }) as unknown as ScanResult;
  const options = { contractId: CONTRACT, additionalLedgers: 20, maxEntryTtl: 3_110_400 };

  it('plans a mainnet extend for an unsigned build', () => {
    const plan = planUnsignedExtension(scan('mainnet'), options);
    expect(plan.entries).toHaveLength(1);
    expect(plan.entries[0]!.extendToLedgers).toBe(120);
  });

  it('tells an unanswered read apart from an entry that cannot be extended', () => {
    const step = (changed: ScanResult): string => {
      try {
        planUnsignedExtension(changed, options);
        return 'planned';
      } catch (error) {
        return error instanceof ExtensionBuildError ? error.step : 'other';
      }
    };
    const empty = { ...scan('mainnet'), entries: {} };
    expect(step(empty)).toBe('selection');
    const unread = { kind: 'rpc-error' as const, contracts: [CONTRACT], message: 'read failed' };
    expect(step({ ...empty, issues: [unread] })).toBe('rpc');
  });

  it('leaves planExtension, the signing path, testnet-only', () => {
    expect(() => planExtension(scan('mainnet'), options)).toThrow('Testnet');
    expect(planExtension(scan('testnet'), options).entries).toHaveLength(1);
  });
});
