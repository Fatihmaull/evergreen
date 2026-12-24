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
import { planExtension, planUnsignedExtension } from '../src/extend.js';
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

  it('leaves planExtension, the signing path, testnet-only', () => {
    expect(() => planExtension(scan('mainnet'), options)).toThrow('Testnet');
    expect(planExtension(scan('testnet'), options).entries).toHaveLength(1);
  });
});
