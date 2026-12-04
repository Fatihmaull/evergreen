import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { runCli } from '../src/command.js';
import { NetworkMismatchError, resolveNetwork } from '@evergreen-stellar/core';
import { readerFromFixture } from '../../core/test/mock-rpc.js';

const FIXTURE = new URL(
  '../../core/test/fixtures/getLedgerEntries-guinea-pig-a.json',
  import.meta.url,
).pathname;
const recorded = JSON.parse(readFileSync(FIXTURE, 'utf8')) as {
  result: { entries: { key: string }[] };
};
const DATA_KEYS = recorded.result.entries.slice(2).map((r) => r.key);
const A = 'CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L';
function dependencies(file = JSON.stringify({ dataKeys: DATA_KEYS })) {
  return {
    connect: vi.fn(async () => readerFromFixture(FIXTURE)),
    readKeysFile: vi.fn(async () => file),
    now: () => new Date('2026-09-05T00:00:00Z'),
  };
}

describe('scan CLI', () => {
  // `--threshold` is what `evergreen-check` sets in CI, so a repository can fail
  // its build on ITS margin rather than ours. Everything here is a REPORTING
  // change: no flag on `scan` can authorize a write.
  describe('--threshold', () => {
    it('grades against the value given, not the built-in default', async () => {
      const healthy = await runCli(['scan', A, '--no-data-keys', '--json'], dependencies());
      expect(healthy.exitCode).toBe(0);

      // Above every remaining TTL in the fixture, so everything is below it.
      const strict = await runCli(
        ['scan', A, '--no-data-keys', '--threshold', '9999999', '--json'],
        dependencies(),
      );
      expect(strict.exitCode).toBe(1);
      const parsed = JSON.parse(strict.stdout) as { health: { thresholdLedgers: number } };
      expect(parsed.health.thresholdLedgers).toBe(9999999);
    });

    it('carries the threshold into the report rather than only the exit code', async () => {
      const result = await runCli(
        ['scan', A, '--no-data-keys', '--threshold', '120960', '--json'],
        dependencies(),
      );
      const parsed = JSON.parse(result.stdout) as { health: { thresholdLedgers: number } };
      expect(parsed.health.thresholdLedgers).toBe(120960);
    });

    // A silently-ignored bad threshold is the dangerous failure: CI would go
    // green against 17,280 while the repository believed it had asked for a
    // week. Reject rather than fall back.
    it.each([['0'], ['-5'], ['abc'], ['17_280'], ['1.5']])(
      'refuses %s instead of falling back to the default',
      async (value) => {
        const result = await runCli(
          ['scan', A, '--no-data-keys', '--threshold', value],
          dependencies(),
        );
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain('positive whole number of ledgers');
      },
    );

    it('refuses a missing value rather than swallowing the next argument', async () => {
      const result = await runCli(['scan', A, '--no-data-keys', '--threshold'], dependencies());
      expect(result.exitCode).toBe(2);
    });
  });

  it('emits four entry kinds and coverage as valid JSON without human text', async () => {
    const deps = dependencies();
    const result = await runCli(['scan', A, '--keys-file', 'keys.json', '--json'], deps);
    const parsed = JSON.parse(result.stdout) as {
      entries: Record<string, { kind: string }>;
      coverage: { mode: string };
    };
    expect(
      Object.values(parsed.entries)
        .map((e) => e.kind)
        .sort(),
    ).toEqual(['code', 'instance', 'persistent', 'temporary']);
    expect(parsed.coverage.mode).toBe('known-keys');
    expect(result.stderr).toBe('');
    expect(result.exitCode).toBe(1); // The recorded temporary entry is below threshold.
    expect(deps.readKeysFile).toHaveBeenCalledWith('keys.json');
  });

  it('keeps no-file scans visibly limited, but answerable', async () => {
    const deps = dependencies();
    const result = await runCli(['scan', A], deps);
    expect(deps.readKeysFile).not.toHaveBeenCalled();
    // ADR-006 amendment: a bare scan answers what it was asked. The limit is
    // reported in the output every time — it is not carried by the exit code,
    // because a code that fires on every default invocation carries nothing.
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('NOT been fully enumerated');
    expect(result.stdout).toContain('0 explicit data key(s)');
    expect(result.stdout).toContain('further entries are unread');
  });

  it('fails closed on an undeclared scope when the caller asks to be held to it', async () => {
    const deps = dependencies();
    const result = await runCli(['scan', A, '--require-declared-scope'], deps);
    expect(result.exitCode).toBe(3);
    expect(result.stdout).toContain('NOT been fully enumerated');
  });

  it('reaches zero under --require-declared-scope once the author declares emptiness', async () => {
    const result = await runCli(
      ['scan', A, '--no-data-keys', '--require-declared-scope'],
      dependencies(),
    );
    expect(result.exitCode).toBe(0);
  });

  it('returns zero only for healthy supplied keys, while still explaining coverage', async () => {
    const result = await runCli(
      ['scan', A, '--keys-file', 'keys.json'],
      dependencies(JSON.stringify({ dataKeys: [DATA_KEYS[0]] })),
    );
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('known keys only');
  });

  it('accepts caller-declared no data keys and marks the assertion in JSON', async () => {
    const deps = dependencies();
    const output = await runCli(['scan', A, '--no-data-keys', '--json'], deps);
    const parsed = JSON.parse(output.stdout) as {
      coverage: { noDataKeysDeclaredByContract: Record<string, boolean> };
      entries: Record<string, unknown>;
    };
    expect(output.exitCode).toBe(0);
    expect(parsed.coverage.noDataKeysDeclaredByContract[A]).toBe(true);
    expect(Object.keys(parsed.entries)).toHaveLength(2);
    expect(deps.readKeysFile).not.toHaveBeenCalled();
    // The fixture still contains data: this flag is a caller assertion, not proof of absence.
    const human = await runCli(['scan', A, '--no-data-keys'], deps);
    expect(human.stdout).toContain('declared by caller; not independently verified');
  });

  it('does not silently treat an empty keys file as the no-data assertion', async () => {
    // An empty file says "here are my keys: none". Only --no-data-keys says "there
    // are none". Under the amendment that distinction shows up where it matters:
    // the caller who asked to be held to a declared scope.
    const args = ['scan', A, '--keys-file', 'keys.json', '--require-declared-scope'];
    const result = await runCli(args, dependencies('{"dataKeys":[]}'));
    expect(result.exitCode).toBe(3);

    const declared = await runCli(
      ['scan', A, '--no-data-keys', '--require-declared-scope'],
      dependencies(),
    );
    expect(declared.exitCode).toBe(0);
  });

  it.each([['--help'], ['help'], ['--version'], ['scan', '--help']])(
    'help performs no I/O: %j',
    async (...args) => {
      const deps = dependencies();
      const result = await runCli(args, deps);
      expect(result.exitCode).toBe(0);
      expect(deps.connect).not.toHaveBeenCalled();
    },
  );

  it('scan --help documents the scan options', async () => {
    const result = await runCli(['scan', '--help'], dependencies());
    expect(result.stdout).toContain('--keys-file');
  });

  it.each([
    [],
    ['scan'],
    ['scan', A, '--keys-file'],
    ['scan', A, '--keys-file', '--json'],
    ['scan', A, '--wrong'],
    ['scan', A, '--json', '--json'],
    ['scan', A, 'extra'],
    ['scan', A, '--no-data-keys', '--no-data-keys'],
    ['scan', A, '--no-data-keys', '--keys-file', 'keys.json'],
    ['scan', A, '--keys-file', 'keys.json', '--no-data-keys'],
  ])('rejects bad arguments without connection: %j', async (...args) => {
    const deps = dependencies();
    const result = await runCli(args, deps);
    expect(result.exitCode).toBe(2);
    expect(deps.connect).not.toHaveBeenCalled();
  });

  it.each([
    'SECRET not JSON',
    '{}',
    '[]',
    '{"dataKeys":null}',
    '{"dataKeys":[1]}',
    '{"dataKeys":[],"network":"mainnet"}',
  ])('rejects malformed keys file without echoing it', async (file) => {
    const deps = dependencies(file);
    const result = await runCli(['scan', A, '--keys-file', 'keys.json'], deps);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).not.toContain('SECRET');
    expect(deps.connect).not.toHaveBeenCalled();
  });

  it('sanitizes file and connection failures', async () => {
    const deps = dependencies();
    deps.readKeysFile.mockRejectedValue(new Error('SECRET'));
    const missing = await runCli(['scan', A, '--keys-file', 'keys.json'], deps);
    expect(missing.exitCode).toBe(2);
    expect(missing.stderr).not.toContain('SECRET');
    deps.connect.mockRejectedValue(new Error('https://user:SECRET@rpc/'));
    const failed = await runCli(['scan', A], deps);
    expect(failed.exitCode).toBe(2);
    expect(failed.stderr).not.toContain('SECRET');
  });
});

describe('top-level help, version and unknown commands (DES spec, PH2-E1)', () => {
  it.each([['--help'], ['help']])('%s prints the short screen to stdout, exit 0', async (arg) => {
    const result = await runCli([arg], { ...dependencies(), version: '9.8.7' });
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe('');
    const lines = result.stdout.split('\n');
    expect(lines[0]).toBe(
      'evergreen 9.8.7 — Soroban state TTL, read and extended. Testnet by default.',
    );
    // Fits an 80×24 terminal without scrolling or wrapping: at most 20 lines and 79 columns.
    expect(lines.length).toBeLessThanOrEqual(20);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(79);
    expect(result.stdout).toContain('scan <contract-id>...');
    expect(result.stdout).toContain('extend <contract-id>');
    expect(result.stdout).toContain('518400  simulate adding about 30 days');
    expect(result.stdout).toContain('docs  https://useevergreen.dev/docs/cli/');
    // No colour on this screen.
    expect(result.stdout).not.toContain('\u001b[');
  });

  it('bare evergreen prints the same screen to stderr and exits 2', async () => {
    const result = await runCli([], { ...dependencies(), version: '9.8.7' });
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('usage: evergreen <command> [options]');
  });

  it.each([['--version'], ['-v']])('%s prints the bare version', async (arg) => {
    const result = await runCli([arg], { ...dependencies(), version: '9.8.7' });
    expect(result).toEqual({ stdout: '9.8.7', stderr: '', exitCode: 0 });
  });

  it('names the commands for an unknown one and exits 2', async () => {
    const result = await runCli(['frobnicate'], dependencies());
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toBe(
      'evergreen: unknown command "frobnicate". Commands: scan, extend. See evergreen --help.',
    );
  });

  it('does not reserve tip as a product command', async () => {
    // The dismiss hatch lives in bin.ts (tipHatch), not here. Help stays scan and extend.
    const result = await runCli(['tip'], dependencies());
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toBe(
      'evergreen: unknown command "tip". Commands: scan, extend. See evergreen --help.',
    );
    expect((await runCli(['--help'], dependencies())).stdout).not.toContain('tip --dismiss');
  });

  it('scan --help keeps the full scan reference', async () => {
    const result = await runCli(['scan', '--help'], dependencies());
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('usage: evergreen scan <contract-id>');
    for (const state of ['HEALTHY', 'WARNING', 'CRITICAL', 'UNKNOWN']) {
      expect(result.stdout).toContain(state);
    }
  });
});

describe('scan on a chosen network (PH2-E1-03)', () => {
  it('reports the network the reader was verified against in --json', async () => {
    const deps = dependencies();
    deps.connect.mockImplementation(async () => ({
      ...(await readerFromFixture(FIXTURE)),
      network: 'mainnet' as const,
    }));
    const result = await runCli(['scan', A, '--no-data-keys', '--json'], deps);
    expect(JSON.parse(result.stdout).network).toBe('mainnet');
  });

  it('prints the exact fix when mainnet has no RPC, not "could not reach"', async () => {
    const deps = dependencies();
    deps.connect.mockImplementation(async () => resolveNetwork({ flag: 'mainnet' }) as never);
    const result = await runCli(['scan', A, '--no-data-keys'], deps);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toMatch(/SOROBAN_RPC_URL/);
    expect(result.stderr).not.toMatch(/Could not reach/);
  });

  it('names both networks when the RPC serves a different one', async () => {
    const deps = dependencies();
    deps.connect.mockRejectedValue(
      new NetworkMismatchError('mainnet', 'Test SDF Network ; September 2015'),
    );
    const result = await runCli(['scan', A, '--no-data-keys'], deps);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain('chosen network is mainnet');
    expect(result.stderr).toContain('Test SDF Network');
  });

  it('documents --network and the mainnet RPC requirement in scan --help', async () => {
    const result = await runCli(['scan', '--help'], dependencies());
    expect(result.stdout).toContain('[--network testnet|mainnet]');
    expect(result.stdout).toContain('EVERGREEN_NETWORK');
    expect(result.stdout).toContain('Mainnet has no default RPC');
  });
});
