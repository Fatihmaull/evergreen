import { describe, expect, it, vi } from 'vitest';
import {
  ExtensionBuildError,
  NetworkConfigError,
  NetworkMismatchError,
} from '@evergreen-stellar/core';
import { formatBuildOnly, runExtendCli } from '../src/extend.js';
import type { BuildOnlyReport, BuildOnlyRequest } from '../src/extend.js';

// PH2-E6-02: `extend --build-only` prints an UNSIGNED transaction and stops.
// It is the one extend mode allowed on mainnet, and it takes no secret: every
// option that only means something for a signature is refused, not ignored.

const A = 'CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L';
const G = 'GDGAWY723FYFB5TNSHLQFYGRXMPITSP4KDEHTK4IRLKVGSX6QSKZMASE';

function report(network: string): BuildOnlyReport {
  return {
    mode: 'build-only',
    network,
    plan: { contractId: A, additionalLedgers: 20, entries: [], warnings: [] },
    transactions: [
      {
        entry: {
          entryKey: 'KEY',
          kind: 'instance',
          contracts: [A],
          before: { observedAtLedger: 1000, endsAtLedger: 1100 },
          extendToLedgers: 120,
          wasCapped: false,
          skip: false,
        },
        sourceAccount: G,
        transactionXdr: 'AAAA-unsigned',
        transactionHash: 'b'.repeat(64),
        feeStroops: '1234',
        simulatedAtLedger: 1001,
        network: network as 'testnet' | 'mainnet',
        networkPassphrase: 'p',
        sequence: '42',
        validUntil: '2026-12-24T03:30:00.000Z',
      },
    ],
    skipped: [],
  };
}

function deps(network: string) {
  return {
    sourceAccount: G,
    network: () => network,
    readKeysFile: vi.fn(async () => '{"dataKeys":[]}'),
    run: vi.fn(async () => {
      throw new Error('run must not be called for --build-only');
    }),
    buildOnly: vi.fn<(request: BuildOnlyRequest) => Promise<BuildOnlyReport>>(async () =>
      report(network),
    ),
  };
}

const BUILD = ['extend', A, '--ledgers', '20', '--build-only'];

describe('extend --build-only (PH2-E6-02)', () => {
  it.each(['testnet', 'mainnet'])(
    'builds unsigned on %s and never calls the signing path',
    async (network) => {
      const d = deps(network);
      const result = await runExtendCli(BUILD, d);
      expect(result.exitCode).toBe(0);
      expect(d.run).not.toHaveBeenCalled();
      expect(d.buildOnly).toHaveBeenCalledWith({
        contractId: A,
        additionalLedgers: 20,
        sourceAccount: G,
        dataKeys: [],
        includeCode: false,
      });
      expect(result.stdout).toContain(`build-only on ${network}. Nothing was signed or sent.`);
      expect(result.stdout).toContain('AAAA-unsigned');
      expect(result.stdout).toContain('Valid until: 2026-12-24T03:30:00.000Z');
    },
  );

  it('prints the report as JSON with --json', async () => {
    const result = await runExtendCli([...BUILD, '--json'], deps('mainnet'));
    const parsed = JSON.parse(result.stdout);
    expect(parsed.mode).toBe('build-only');
    expect(parsed.transactions[0].transactionXdr).toBe('AAAA-unsigned');
  });

  it.each([
    ['--submit', ['--submit']],
    ['--dry-run', ['--dry-run']],
    ['--secret-env', ['--secret-env', 'PAYER_SECRET']],
    ['--max-fee-stroops', ['--max-fee-stroops', '1000']],
    ['--max-fee-stroops=', ['--max-fee-stroops=1000']],
  ])('refuses %s together with --build-only', async (_label, extra) => {
    for (const network of ['testnet', 'mainnet']) {
      const d = deps(network);
      const result = await runExtendCli([...BUILD, ...extra], d);
      expect(result.exitCode).toBe(2);
      expect(result.stderr).toContain('--build-only cannot be combined');
      expect(d.buildOnly).not.toHaveBeenCalled();
      expect(d.run).not.toHaveBeenCalled();
    }
  });

  it('still refuses mainnet without --build-only, and names --build-only as the way', async () => {
    const d = deps('mainnet');
    const result = await runExtendCli(['extend', A, '--ledgers', '20'], d);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain('extend is testnet-only');
    expect(result.stderr).toContain('--build-only');
    expect(d.run).not.toHaveBeenCalled();
  });

  it('refuses a network that is neither testnet nor mainnet, even with --build-only', async () => {
    const d = deps('futurenet');
    const result = await runExtendCli(BUILD, d);
    expect(result.exitCode).toBe(2);
    expect(d.buildOnly).not.toHaveBeenCalled();
  });

  it('still needs a public payer and a positive ledger count', async () => {
    const noPayer = { ...deps('mainnet'), sourceAccount: undefined };
    expect((await runExtendCli(BUILD, noPayer)).exitCode).toBe(2);
    const bad = await runExtendCli(
      ['extend', A, '--ledgers', '0', '--build-only'],
      deps('mainnet'),
    );
    expect(bad.exitCode).toBe(2);
  });

  it('reports a failed build without provider details and says nothing was sent', async () => {
    const d = deps('mainnet');
    d.buildOnly.mockRejectedValueOnce(new Error('https://rpc.example/key=SECRET'));
    const result = await runExtendCli(BUILD, d);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain('Nothing was signed or sent');
    expect(result.stderr).not.toContain('SECRET');
  });

  // One message used to cover every failure, so when a mainnet build failed on a
  // user's machine (2026-12-25) with a good payer, keys and RPC, its output could
  // not say which step had stopped.
  it.each([
    ['rpc', 'did not answer a read', 'run the same command again'],
    ['simulation', 'no usable simulation', 'run the same command again'],
    ['payer', 'payer account could not be loaded', G],
    ['selection', 'a selected entry is expired', `evergreen scan ${A} --network mainnet`],
  ] as const)('names the %s step and what to do about it', async (step, what, next) => {
    const d = deps('mainnet');
    d.buildOnly.mockRejectedValueOnce(new ExtensionBuildError(step, 'a selected entry is expired'));
    const result = await runExtendCli(BUILD, d);
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(what);
    expect(result.stderr).toContain(next);
    expect(result.stderr).toContain('Nothing was signed or sent');
  });

  it('prints a network choice problem as it is: it already names the fix', async () => {
    for (const error of [
      new NetworkConfigError('mainnet has no default RPC endpoint. Set SOROBAN_RPC_URL'),
      new NetworkMismatchError('mainnet', 'Test SDF Network ; September 2015'),
    ]) {
      const d = deps('mainnet');
      d.buildOnly.mockRejectedValueOnce(error);
      expect((await runExtendCli(BUILD, d)).stderr).toContain(error.message);
    }
  });

  it('tells a human to submit several transactions in order', () => {
    const r = report('mainnet');
    const two = {
      ...r,
      transactions: [r.transactions[0]!, { ...r.transactions[0]!, sequence: '43' }],
    };
    expect(formatBuildOnly(two)).toContain('in the order above');
    expect(formatBuildOnly(two)).toContain('Transaction 2 of 2');
  });

  it('says Stellar Lab needs an RPC URL on mainnet, and only there', () => {
    expect(formatBuildOnly(report('mainnet'))).toContain('Stellar Lab first needs an RPC URL');
    expect(formatBuildOnly(report('testnet'))).not.toContain('first needs an RPC URL');
  });

  it('documents the mode in extend --help', async () => {
    const result = await runExtendCli(['extend', '--help'], deps('testnet'));
    expect(result.stdout).toContain('--build-only');
    expect(result.stdout).toContain('UNSIGNED');
  });
});
