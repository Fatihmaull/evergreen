import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The one test that runs the ARTIFACT rather than the source.
 *
 * `vitest.config.ts` aliases `@evergreen-stellar/core` to `src`, which makes
 * staleness impossible and takes the build out of the inner loop — but it means
 * every other test exercises source that is not what ships. This covers the
 * gap: the built binary, spawned as a user spawns it.
 *
 * Offline on purpose. Network behaviour is covered by fixtures and by the
 * recorded evidence runs; what needs proving here is that the compiled entry
 * point loads, resolves its imports, and behaves — the class of failure a
 * source-aliased suite is structurally blind to.
 */

const BIN = new URL('../dist/bin.js', import.meta.url).pathname;
const PACKAGE_VERSION = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

function run(args: string[]): { stdout: string; stderr: string; status: number } {
  try {
    const stdout = execFileSync('node', [BIN, ...args], {
      encoding: 'utf8',
      env: { ...process.env, NO_COLOR: '1' },
      timeout: 20_000,
    });
    return { stdout, stderr: '', status: 0 };
  } catch (error) {
    const e = error as { stdout?: string; stderr?: string; status?: number };
    return { stdout: e.stdout ?? '', stderr: e.stderr ?? '', status: e.status ?? -1 };
  }
}

describe.skipIf(!existsSync(BIN))('the built artifact runs', () => {
  it('loads and prints help — proves the compiled import graph resolves', () => {
    // A source-aliased suite cannot catch a broken build, a missing export in
    // `dist`, or an ESM specifier that only works under the bundler.
    const { stdout, status } = run(['--help']);
    expect(status).toBe(0);
    expect(stdout).toContain('usage: evergreen <command>');
  });

  it('prints the version from the shipped package.json', () => {
    const { stdout, status } = run(['--version']);
    expect(status).toBe(0);
    expect(stdout.trim()).toBe(PACKAGE_VERSION);
    expect(run(['--help']).stdout.split('\n')[0]).toContain(`evergreen ${PACKAGE_VERSION} `);
  });

  it('rejects a malformed contract ID without touching the network', () => {
    const { stderr, status } = run(['scan', 'NOT_A_CONTRACT_ID']);
    expect(status).toBe(2);
    expect(stderr).toContain('Not a Stellar contract ID');
  });

  it('emits no stack trace from the compiled binary', () => {
    // The no-raw-traces rule is about what a USER sees, and a user sees dist.
    const { stderr } = run(['scan', 'NOT_A_CONTRACT_ID']);
    expect(stderr).not.toMatch(/\n\s+at /);
    expect(stderr).not.toContain('node:internal');
  });

  it('documents the four health states in its own help output', () => {
    // Keeps the shipped help honest about the states the shipped code emits.
    const { stdout } = run(['scan', '--help']);
    for (const state of ['HEALTHY', 'WARNING', 'CRITICAL', 'UNKNOWN']) {
      expect(stdout).toContain(state);
    }
  });
});

// PH2-E1-04: the mainnet refusal depends on bin.ts handing extend the chosen
// network's name, which only the built entry point shows. Offline: the refusal
// comes before any RPC is resolved, so no SOROBAN_RPC_URL is needed.
describe.skipIf(!existsSync(BIN))('the built artifact refuses extend on mainnet', () => {
  const A = 'CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L';
  const G = 'GDGAWY723FYFB5TNSHLQFYGRXMPITSP4KDEHTK4IRLKVGSX6QSKZMASE';
  function runWith(args: string[], env: Record<string, string>) {
    try {
      execFileSync('node', [BIN, ...args], {
        encoding: 'utf8',
        env: { ...process.env, NO_COLOR: '1', EVERGREEN_NETWORK: '', SOROBAN_RPC_URL: '', ...env },
        timeout: 20_000,
      });
      return { stderr: '', status: 0 };
    } catch (error) {
      const e = error as { stderr?: string; status?: number };
      return { stderr: e.stderr ?? '', status: e.status ?? -1 };
    }
  }
  const EXTEND = ['extend', A, '--ledgers', '20', '--source-account', G];

  it('with --network mainnet', () => {
    const { stderr, status } = runWith(['--network', 'mainnet', ...EXTEND], {});
    expect(status).toBe(2);
    expect(stderr).toContain('extend is testnet-only');
    expect(stderr).toContain(
      'extend is testnet-only in the CLI, and the chosen network is mainnet',
    );
  });

  it('with EVERGREEN_NETWORK=mainnet', () => {
    const { stderr, status } = runWith(EXTEND, { EVERGREEN_NETWORK: 'mainnet' });
    expect(status).toBe(2);
    expect(stderr).toContain('extend is testnet-only');
  });

  it('with --network mainnet even when EVERGREEN_NETWORK=testnet, because the flag wins', () => {
    const { stderr, status } = runWith(['--network', 'mainnet', ...EXTEND], {
      EVERGREEN_NETWORK: 'testnet',
    });
    expect(status).toBe(2);
    expect(stderr).toContain('extend is testnet-only');
  });

  it('not when EVERGREEN_NETWORK is empty and no flag is given: an empty value means testnet', () => {
    // An invalid payer is checked after the network, so reaching its offline
    // error proves the network check let the run through.
    const args = ['extend', A, '--ledgers', '20', '--source-account', 'GBAD'];
    const { stderr, status } = runWith(args, { EVERGREEN_NETWORK: '' });
    expect(status).toBe(2);
    expect(stderr).not.toContain('extend is testnet-only');
    expect(stderr).toContain('A valid public payer is required');
  });
});

// PH2-E6-03: `stellar evergreen …` runs `stellar-evergreen` from PATH. The
// plugin name is a second bin pointing at the SAME bundle, so its answers are
// the CLI's by construction; this pins that mapping and that the bundle runs
// under the plugin's name.
describe('the Stellar CLI plugin name', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    bin: Record<string, string>;
  };

  it('maps stellar-evergreen to the same bundle as evergreen', () => {
    expect(pkg.bin['stellar-evergreen']).toBe(pkg.bin.evergreen);
    expect(Object.keys(pkg.bin).sort()).toEqual(['evergreen', 'stellar-evergreen']);
  });
});
