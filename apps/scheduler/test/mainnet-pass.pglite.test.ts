/**
 * Fase B3c: the mainnet money pass on PGlite with schema.sql through 0020, as `eg_scheduler`.
 * Each pass reads and writes only its own network, and the mainnet caps hold. Test harness only:
 * 0008's neon_superuser guard line is removed (PGlite has no such role).
 */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { Keypair } from '@stellar/stellar-sdk';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { HostedChain } from '@evergreen/engine/dist/money-path.js';
import { openJobs, pulledLast24h, type Query, type Transaction } from '../src/hosted-store.js';
import {
  MAINNET_PER_DAY_CEILING_STROOPS,
  MAINNET_PER_JOB_CEILING_STROOPS,
  parseMainnetHostedConfig,
  runHostedStage,
  runMainnetPass,
  type HostedConfig,
  type HostedStageDeps,
  type HostedStageInput,
} from '../src/hosted-run.js';
import { nativeSacFor, NATIVE_SAC } from '../src/hosted-chain.js';

const db = (f: string): string =>
  readFileSync(new URL(`../../api/db/${f}`, import.meta.url), 'utf8');
const NEON_LINE = "       OR pg_has_role(r, 'neon_superuser', 'MEMBER')\n";
const U = '00000000-0000-4000-8000-0000000000b3';
const CM = `C${'M'.repeat(55)}`;
const CT = `C${'T'.repeat(55)}`;
const G = `G${'D'.repeat(55)}`;
let pg: PGlite;

const asScheduler: Query = async (sql, params) => {
  await pg.exec('BEGIN; SET LOCAL ROLE eg_scheduler;');
  try {
    const rows = (await pg.query<Record<string, unknown>>(sql, [...params])).rows;
    await pg.exec('COMMIT');
    return rows;
  } catch (error) {
    await pg.exec('ROLLBACK');
    throw error;
  }
};

const txAsScheduler: Transaction = async (statements) => {
  await pg.exec('BEGIN; SET LOCAL ROLE eg_scheduler;');
  try {
    for (const s of statements) await pg.query(s.text, [...s.params]);
    await pg.exec('COMMIT');
  } catch (error) {
    await pg.exec('ROLLBACK');
    throw error;
  }
};

beforeAll(async () => {
  pg = await PGlite.create({ extensions: { pgcrypto } });
  for (const f of [
    'schema.sql',
    '0002_jobs_daily_limit_per_user.sql',
    '0003_auth_rate_counters_wallet_challenges.sql',
    '0004_users_reactivated_at.sql',
    '0005_scheduler_ticks.sql',
    '0006_jobs_submitted_hashes.sql',
    '0007_fee_ledger_network_fee_evidence.sql',
  ])
    await pg.exec(db(f));
  await pg.exec('CREATE ROLE eg_api LOGIN; CREATE ROLE eg_scheduler LOGIN;');
  const grants = db('0008_roles_grants.sql');
  if (!grants.includes(NEON_LINE)) throw new Error('0008 neon_superuser guard line not found');
  await pg.exec(grants.replace(NEON_LINE, ''));
  for (const f of [
    '0012_jobs_autopilot_uq_per_user.sql',
    '0013_schema_migrations.sql',
    '0015_alert_ledger_facts.sql',
    '0016_jobs_shortfall_stroops.sql',
    '0020_mainnet_network_checks.sql',
  ])
    await pg.exec(db(f));
  await pg.exec(`INSERT INTO users (id, email) VALUES ('${U}', 'b3c@example.invalid')`);
  for (const [network, contract] of [
    ['mainnet', CM],
    ['testnet', CT],
  ])
    await pg.exec(
      `INSERT INTO watch_items (user_id, network, contract_id, scope) VALUES ('${U}', '${network}', '${contract}', '{"noDataKeys":true}')`,
    );
}, 60_000);
afterAll(async () => {
  await pg?.close();
});

const item = (contractId: string) => ({
  userId: U,
  contractId,
  scope: { noDataKeys: true },
  thresholdLedgers: 17_280n,
  extendToLedgers: 535_680n,
  budget: { perJobMax: 50_000_000n, per30dRemaining: 500_000_000n },
});

const input = (network: 'testnet' | 'mainnet', contractId: string): HostedStageInput => ({
  observedLedger: 60_000_000,
  plans: [{ network, payerAccount: G, items: [item(contractId)] }],
  extendPlan: {
    requests: [
      {
        network,
        payerAccount: G,
        items: [
          {
            userId: U,
            contractId,
            scope: { noDataKeys: true },
            extendToLedgers: 535_680n,
            perJobMaxStroops: 50_000_000n,
          },
        ],
      },
    ],
    skipped: { 'not-due': 0, expired: 0, undetermined: 0, 'no-budget': 0 },
  },
});

function chain(rent: bigint): HostedChain & { pulls: number } {
  const c = {
    pulls: 0,
    simulateRent: () => Promise.resolve(rent),
    allowanceRemaining: () => Promise.resolve(900_000_000n),
    balance: () => Promise.resolve(900_000_000n),
    pull: (amount: bigint) => {
      c.pulls += 1;
      return Promise.resolve({
        hash: `${c.pulls}`.padStart(64, 'a'),
        feeDeclaredStroops: 200n,
        feeChargedStroops: 150n,
        amountStroops: amount,
      });
    },
    extend: () =>
      Promise.resolve({
        hash: `${c.pulls}`.padStart(64, 'b'),
        feeDeclaredStroops: rent + 9_000n,
        feeChargedStroops: rent + 8_000n,
        succeeded: true,
        transient: false,
        chargedRentStroops: rent,
      }),
    refund: () =>
      Promise.resolve({
        hash: `${c.pulls}`.padStart(64, 'c'),
        feeDeclaredStroops: 100n,
        feeChargedStroops: 100n,
      }),
  };
  return c;
}

const mainnetConfig = (over: Partial<HostedConfig> = {}): HostedConfig => ({
  mode: 'live',
  network: 'mainnet',
  engine: Keypair.random(),
  retryMarginStroops: 100_000n,
  maxJobs: 1,
  deadlineMs: 300_000,
  maxPullPerJobStroops: 5_000_000n,
  maxPullPerDayStroops: 7_000_000n,
  ...over,
});

const deps = (config: HostedConfig, c: HostedChain): HostedStageDeps => ({
  config,
  query: asScheduler,
  transaction: txAsScheduler,
  chainFor: () => Promise.resolve(c),
  log: () => undefined,
});

describe('mainnet money pass as eg_scheduler (fase B3c)', () => {
  beforeEach(async () => {
    await pg.exec(
      `UPDATE jobs SET status = 'preflight-failed' WHERE status IN ('queued', 'pulled') AND pull_tx_hash IS NULL`,
    );
  });

  it('enqueues, pulls and books a mainnet job on mainnet only', async () => {
    const c = chain(1_000_000n);
    const summary = await runHostedStage(input('mainnet', CM), deps(mainnetConfig(), c));
    expect(summary).toMatchObject({
      dryRun: false,
      enqueued: 1,
      jobs: 1,
      submitted: 1,
      capHit: false,
    });
    const jobs = (
      await pg.query<{ network: string; status: string }>(
        `SELECT network::text AS network, status::text AS status FROM jobs WHERE contract_id = '${CM}'`,
      )
    ).rows;
    expect(jobs).toEqual([{ network: 'mainnet', status: 'extended' }]);
    const ledger = (
      await pg.query<{ network: string }>(
        `SELECT DISTINCT network::text AS network FROM fee_ledger WHERE contract_id = '${CM}'`,
      )
    ).rows;
    expect(ledger).toEqual([{ network: 'mainnet' }]);
    expect(await pulledLast24h(asScheduler, 'mainnet')).toBeGreaterThan(0n);
    expect(await pulledLast24h(asScheduler, 'testnet')).toBe(0n);
  });

  it('the testnet pass never opens a mainnet job, and the reverse', async () => {
    await pg.exec(
      `INSERT INTO jobs (user_id, network, contract_id, kind, payer_account, autopilot_window)
       VALUES ('${U}', 'mainnet', '${CM}', 'autopilot', '${G}', 1)`,
    );
    expect(await openJobs(asScheduler, 10, 'testnet')).toEqual([]);
    const open = await openJobs(asScheduler, 10, 'mainnet');
    expect(open.map((j) => j.network)).toEqual(['mainnet']);
  });

  it('refuses a job whose estimate is over the per-job cap, before any pull', async () => {
    const c = chain(6_000_000n);
    const summary = await runHostedStage(
      { ...input('mainnet', CM), observedLedger: 60_000_180 },
      deps(mainnetConfig(), c),
    );
    expect(summary).toMatchObject({ jobs: 1, submitted: 0, preflightFailed: 1 });
    expect(c.pulls).toBe(0);
  });

  it('stops new pulls once the 24-hour cap is reached', async () => {
    const pulled = await pulledLast24h(asScheduler, 'mainnet');
    const c = chain(1_000_000n);
    const summary = await runHostedStage(
      { ...input('mainnet', CM), observedLedger: 60_000_360 },
      deps(mainnetConfig({ maxPullPerDayStroops: pulled }), c),
    );
    expect(summary).toMatchObject({ jobs: 0, submitted: 0, capHit: true });
    expect(c.pulls).toBe(0);
  });

  it('refuses to run live without both caps', async () => {
    const c = chain(1_000_000n);
    const summary = await runHostedStage(
      { ...input('mainnet', CM), observedLedger: 60_000_540 },
      deps(mainnetConfig({ maxPullPerDayStroops: undefined }), c),
    );
    expect(summary).toMatchObject({ jobs: 0, enqueued: 0 });
    expect(c.pulls).toBe(0);
  });
});

describe('parseMainnetHostedConfig', () => {
  const secret = Keypair.random().secret();
  const live = {
    HOSTED_MODE_MAINNET: 'live',
    MAINNET_ENGINE_SECRET: secret,
    MAINNET_MAX_PULL_PER_JOB_STROOPS: '5000000',
    MAINNET_MAX_PULL_PER_DAY_STROOPS: '20000000',
  };
  it('is live only with the mode, its own key and both caps', () => {
    const config = parseMainnetHostedConfig(live);
    expect(config).toMatchObject({
      mode: 'live',
      network: 'mainnet',
      maxJobs: 1,
      maxPullPerJobStroops: 5_000_000n,
      maxPullPerDayStroops: 20_000_000n,
    });
    expect(parseMainnetHostedConfig({}).mode).toBe('dry-run');
    expect(parseMainnetHostedConfig({ ...live, HOSTED_MODE_MAINNET: 'LIVE' }).mode).toBe('dry-run');
    expect(parseMainnetHostedConfig({ ...live, MAINNET_ENGINE_SECRET: 'nope' }).mode).toBe(
      'dry-run',
    );
    // The testnet engine key is never reused on mainnet.
    expect(parseMainnetHostedConfig({ ...live, ENGINE_SECRET: secret }).mode).toBe('dry-run');
    expect(
      parseMainnetHostedConfig({ ...live, MAINNET_MAX_PULL_PER_DAY_STROOPS: undefined }).mode,
    ).toBe('dry-run');
    // Per job above per day makes no sense: dry-run.
    expect(
      parseMainnetHostedConfig({ ...live, MAINNET_MAX_PULL_PER_DAY_STROOPS: '1000000' }).mode,
    ).toBe('dry-run');
  });
  it('refuses caps above the code ceilings or at zero', () => {
    const over = (MAINNET_PER_JOB_CEILING_STROOPS + 1n).toString();
    expect(parseMainnetHostedConfig({ ...live, MAINNET_MAX_PULL_PER_JOB_STROOPS: over }).mode).toBe(
      'dry-run',
    );
    const overDay = (MAINNET_PER_DAY_CEILING_STROOPS + 1n).toString();
    expect(
      parseMainnetHostedConfig({ ...live, MAINNET_MAX_PULL_PER_DAY_STROOPS: overDay }).mode,
    ).toBe('dry-run');
    expect(parseMainnetHostedConfig({ ...live, MAINNET_MAX_PULL_PER_JOB_STROOPS: '0' }).mode).toBe(
      'dry-run',
    );
  });
});

describe('runMainnetPass', () => {
  const never = () => Promise.reject(new Error('must not be called'));
  it('reads nothing in dry-run', async () => {
    expect(
      await runMainnetPass({
        config: { ...mainnetConfig(), mode: 'dry-run' },
        rpcUrl: 'https://rpc.example',
        verify: never,
        plan: never,
        stage: never,
      }),
    ).toEqual({ ran: false, reason: 'dry-run' });
  });
  it('needs an https RPC that proves the mainnet passphrase', async () => {
    const base = { config: mainnetConfig(), plan: never, stage: never };
    expect(await runMainnetPass({ ...base, rpcUrl: undefined, verify: never })).toEqual({
      ran: false,
      reason: 'rpc-unset',
    });
    expect(await runMainnetPass({ ...base, rpcUrl: 'http://rpc.example', verify: never })).toEqual({
      ran: false,
      reason: 'rpc-unset',
    });
    expect(
      await runMainnetPass({
        ...base,
        rpcUrl: 'https://rpc.example',
        verify: () => Promise.resolve(false),
      }),
    ).toEqual({ ran: false, reason: 'rpc-not-mainnet' });
  });
  it('plans and runs the stage through the verified RPC', async () => {
    const seen: string[] = [];
    const result = await runMainnetPass({
      config: mainnetConfig(),
      rpcUrl: ' https://rpc.example ',
      verify: (url) => {
        seen.push(`verify ${url}`);
        return Promise.resolve(true);
      },
      plan: (url) => {
        seen.push(`plan ${url}`);
        return Promise.resolve(input('mainnet', CM));
      },
      stage: (url) => {
        seen.push(`stage ${url}`);
        return Promise.resolve({
          dryRun: false,
          jobs: 0,
          submitted: 0,
          refunded: 0,
          shortfall: 0,
          preflightFailed: 0,
          failed: 0,
          due: 1,
          enqueued: 0,
          held: 0,
          orphaned: 0,
          deadlineHit: false,
        });
      },
    });
    expect(result.ran).toBe(true);
    expect(seen).toEqual([
      'verify https://rpc.example',
      'plan https://rpc.example',
      'stage https://rpc.example',
    ]);
  });
});

describe('native XLM SAC per network', () => {
  it('differs between testnet and mainnet', () => {
    expect(nativeSacFor('testnet')).toBe(NATIVE_SAC);
    expect(nativeSacFor('mainnet')).not.toBe(NATIVE_SAC);
    expect(nativeSacFor('mainnet')).toBe(
      'CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA',
    );
  });
});
