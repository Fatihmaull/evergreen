/**
 * Stage 2 store on PGlite with schema.sql → 0008, 0012, 0013 and 0016 applied, every statement run
 * **as `eg_scheduler`** under 0008's grants. Test harness only: 0008's neon_superuser guard line is
 * removed (PGlite has no such role), as the other PGlite tests do.
 */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runHostedJob, type HostedChain } from '@evergreen/engine/dist/money-path.js';
import {
  OPEN_JOBS_SQL,
  autopilotWindow,
  enqueueAutopilotJobs,
  extendNowUsedToday,
  loadJob,
  openJobs,
  pgSubmittedStore,
  saveStatements,
  type Query,
  type Transaction,
} from '../src/hosted-store.js';
import {
  parseHostedConfig,
  runHostedStage,
  type HostedConfig,
  type HostedStageDeps,
} from '../src/hosted-run.js';
import { Keypair } from '@stellar/stellar-sdk';
import { lastAutopilotJob } from '../src/refusal-hold.js';

const db = (f: string): string =>
  readFileSync(new URL(`../../api/db/${f}`, import.meta.url), 'utf8');
const NEON_LINE = "       OR pg_has_role(r, 'neon_superuser', 'MEMBER')\n";
const U = '00000000-0000-4000-8000-0000000000f1';
const C = `C${'D'.repeat(55)}`;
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
    '0016_jobs_shortfall_stroops.sql',
  ])
    await pg.exec(db(f));
  await pg.exec(`INSERT INTO users (id, email) VALUES ('${U}', 'store@example.invalid')`);
  await pg.exec(
    `INSERT INTO watch_items (user_id, network, contract_id, scope) VALUES ('${U}', 'testnet', '${C}', '{"noDataKeys":true}')`,
  );
}, 60_000);
afterAll(async () => {
  await pg?.close();
});

describe('Stage 2 store as eg_scheduler', () => {
  it('enqueues one job per window and none while one is open', async () => {
    const item = { userId: U, contractId: C, payerAccount: G };
    expect(autopilotWindow(5_652_011)).toBe(31_400n);
    expect(await enqueueAutopilotJobs(asScheduler, [item], 31_400n)).toBe(1);
    expect(await enqueueAutopilotJobs(asScheduler, [item], 31_400n)).toBe(0);
    expect(await enqueueAutopilotJobs(asScheduler, [item], 31_401n)).toBe(0);
    const open = await openJobs(asScheduler, 3);
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ status: 'queued', pullTxHash: null, kind: 'autopilot' });
  });

  it('runs a live job end to end: one transaction per save, ledger balanced', async () => {
    const [job] = await openJobs(asScheduler, 1);
    const chain: HostedChain = {
      simulateRent: () => Promise.resolve(1_000_000n),
      allowanceRemaining: () => Promise.resolve(9_000_000n),
      balance: () => Promise.resolve(9_000_000n),
      pull: () =>
        Promise.resolve({
          hash: 'a'.repeat(64),
          feeDeclaredStroops: 200n,
          feeChargedStroops: 150n,
        }),
      extend: () =>
        Promise.resolve({
          hash: 'b'.repeat(64),
          // The rent is charged inside the fee: 990,000 rent + 8,000 network fee.
          feeDeclaredStroops: 1_200_000n,
          feeChargedStroops: 998_000n,
          succeeded: true,
          transient: false,
          chargedRentStroops: 990_000n,
        }),
      refund: () =>
        Promise.resolve({
          hash: 'c'.repeat(64),
          feeDeclaredStroops: 100n,
          feeChargedStroops: 100n,
        }),
    };
    const outcome = await runHostedJob({
      mode: 'live',
      retryMarginStroops: 10_000n,
      chain,
      budget: () => 'ok',
      extendNowUsedToday: () => Promise.resolve(0),
      load: () => loadJob(asScheduler, job!.id),
      save: (next, rows) => txAsScheduler(saveStatements(next, rows)),
    });
    expect(outcome).toMatchObject({ status: 'extended', submitted: true, refunded: true });
    const saved = await loadJob(asScheduler, job!.id);
    expect(saved).toMatchObject({
      status: 'extended',
      extendRentChargedStroops: 990_000n,
      shortfallStroops: 0n,
    });
    const balance = await asScheduler(
      'SELECT unexplained FROM fee_ledger_job_balance WHERE job_id = $1::uuid',
      [job!.id],
    );
    expect(String(balance[0]?.['unexplained'])).toBe('0');
    // DoD-2 zero subsidy: the extend's rent is not counted again as network fee.
    const subsidy = await pg.query<{ network_fee: string; subsidised: boolean }>(
      'SELECT network_fee, subsidised FROM fee_ledger_job_subsidy WHERE job_id = $1::uuid',
      [job!.id],
    );
    expect(String(subsidy.rows[0]?.network_fee)).toBe(String(150 + 8_000 + 100));
    expect(subsidy.rows[0]?.subsidised).toBe(false);
    const refund = await pg.query<{ refund_amount: string }>(
      'SELECT refund_amount FROM jobs WHERE id = $1::uuid',
      [job!.id],
    );
    // pull 1,035,000 - rent 990,000 - fee 25,000
    expect(String(refund.rows[0]?.refund_amount)).toBe('20000');
    const pre = await pg.query<{ preflight: Record<string, unknown> }>(
      'SELECT preflight FROM jobs WHERE id = $1::uuid',
      [job!.id],
    );
    expect(pre.rows[0]?.preflight).toMatchObject({ ok: true, rentStroops: '1000000' });
    expect(typeof pre.rows[0]?.preflight['at']).toBe('string');
    const kinds = await asScheduler(
      'SELECT kind FROM fee_ledger WHERE job_id = $1::uuid ORDER BY id',
      [job!.id],
    );
    expect(kinds.map((r) => r['kind'])).toEqual([
      'pull',
      'network-fee',
      'network-fee',
      'network-fee',
      'rent',
      'evergreen-fee',
      'refund',
    ]);
  });

  it('a failed save writes nothing: the transaction rolls back', async () => {
    await enqueueAutopilotJobs(
      asScheduler,
      [{ userId: U, contractId: C, payerAccount: G }],
      31_402n,
    );
    const [job] = await openJobs(asScheduler, 1);
    const next = {
      ...job!,
      status: 'pulled' as const,
      pullTxHash: 'd'.repeat(64),
      pullAmountStroops: 5n,
    };
    const bad = {
      jobId: job!.id,
      network: 'testnet' as const,
      wallet: G,
      contractId: C,
      kind: 'rent' as const,
      amountStroops: 1n,
      txHash: 'not-allowed',
    };
    await expect(txAsScheduler(saveStatements(next, [bad]))).rejects.toThrow();
    expect((await loadJob(asScheduler, job!.id)).status).toBe('queued');
  });

  it('a failed preflight records its reason on jobs.preflight', async () => {
    // Its own job (another window), so the queued one the next test reads stays open.
    const inserted = await pg.query<{ id: string }>(
      `INSERT INTO jobs (user_id, network, contract_id, kind, payer_account, autopilot_window)
       VALUES ($1::uuid, 'testnet', $2, 'autopilot', $3, 1) RETURNING id`,
      [U, C, G],
    );
    const id = inserted.rows[0]?.id;
    const job = { id: id! };
    const chain: HostedChain = {
      simulateRent: () => Promise.resolve(1_000_000n),
      allowanceRemaining: () => Promise.resolve(0n),
      balance: () => Promise.resolve(9_000_000n),
      pull: () => Promise.reject(new Error('must not pull')),
      extend: () => Promise.reject(new Error('must not extend')),
      refund: () => Promise.reject(new Error('must not refund')),
    };
    const outcome = await runHostedJob({
      mode: 'live',
      retryMarginStroops: 10_000n,
      chain,
      budget: () => 'ok',
      extendNowUsedToday: () => Promise.resolve(0),
      load: () => loadJob(asScheduler, job!.id),
      save: (next, rows) => txAsScheduler(saveStatements(next, rows)),
    });
    expect(outcome).toMatchObject({
      status: 'preflight-failed',
      preflightReason: 'allowance-short',
    });
    const row = await pg.query<{ status: string; preflight: Record<string, unknown> }>(
      'SELECT status, preflight FROM jobs WHERE id = $1::uuid',
      [job!.id],
    );
    expect(row.rows[0]?.status).toBe('preflight-failed');
    expect(row.rows[0]?.preflight).toMatchObject({
      ok: false,
      reason: 'allowance-short',
      rentStroops: '1000000',
    });
  });

  it('records, reads and clears a submitted hash', async () => {
    const [job] = await openJobs(asScheduler, 1);
    const store = pgSubmittedStore(asScheduler, job!.id);
    expect(await store.read('pull')).toBeNull();
    await store.record('pull', { hash: 'e'.repeat(64), expiresAt: 1_800_000_000 });
    expect(await store.read('pull')).toEqual({ hash: 'e'.repeat(64), expiresAt: 1_800_000_000 });
    await store.clear('pull', 'e'.repeat(64));
    expect(await store.read('pull')).toBeNull();
    await store.record('pull', {
      hash: 'f'.repeat(64),
      expiresAt: 1_800_000_000,
      amountStroops: 42n,
    });
    expect(await store.read('pull')).toEqual({
      hash: 'f'.repeat(64),
      expiresAt: 1_800_000_000,
      amountStroops: 42n,
    });
    const amount = await asScheduler('SELECT pull_amount FROM jobs WHERE id = $1::uuid', [job!.id]);
    expect(String(amount[0]?.['pull_amount'])).toBe('42');
  });
});

describe('Stage 2 money step (runHostedStage) as eg_scheduler', () => {
  const C2 = `C${'E'.repeat(55)}`;
  const item = {
    userId: U,
    contractId: C2,
    scope: { noDataKeys: true },
    thresholdLedgers: 17_280n,
    extendToLedgers: 535_680n,
    budget: { perJobMax: 5_000_000n, per30dRemaining: 20_000_000n },
  };
  const plans = [{ network: 'testnet' as const, payerAccount: G, items: [item] }];
  const extendPlan = {
    requests: [
      {
        network: 'testnet' as const,
        payerAccount: G,
        items: [
          {
            userId: U,
            contractId: C2,
            scope: item.scope,
            extendToLedgers: 535_680n,
            perJobMaxStroops: 5_000_000n,
          },
        ],
      },
    ],
    skipped: { 'not-due': 0, expired: 0, undetermined: 0, 'no-budget': 0 },
  };
  const chain: HostedChain = {
    simulateRent: () => Promise.resolve(1_000_000n),
    allowanceRemaining: () => Promise.resolve(9_000_000n),
    balance: () => Promise.resolve(9_000_000n),
    pull: () =>
      Promise.resolve({ hash: '1'.repeat(64), feeDeclaredStroops: 200n, feeChargedStroops: 150n }),
    extend: () =>
      Promise.resolve({
        hash: '2'.repeat(64),
        feeDeclaredStroops: 9_000n,
        feeChargedStroops: 8_000n,
        succeeded: true,
        transient: false,
        chargedRentStroops: 1_000_000n,
      }),
    refund: () =>
      Promise.resolve({ hash: '3'.repeat(64), feeDeclaredStroops: 100n, feeChargedStroops: 100n }),
  };
  const deps = (over: Partial<HostedConfig> = {}): HostedStageDeps => ({
    config: { mode: 'live', retryMarginStroops: 10_000n, maxJobs: 3, deadlineMs: 300_000, ...over },
    query: asScheduler,
    transaction: txAsScheduler,
    chainFor: () => Promise.resolve(chain),
  });

  beforeAll(async () => {
    await pg.exec(
      `INSERT INTO watch_items (user_id, network, contract_id, scope) VALUES ('${U}', 'testnet', '${C2}', '{"noDataKeys":true}')`,
    );
    // Close the earlier test's open job so this one is alone in the queue.
    await pg.exec(
      `UPDATE jobs SET status = 'preflight-failed' WHERE status IN ('queued', 'pulled') AND pull_tx_hash IS NULL`,
    );
  });

  it('dry-run counts the due items and writes nothing', async () => {
    const before = (await pg.query<{ n: string }>('SELECT count(*) AS n FROM jobs')).rows[0]?.n;
    const summary = await runHostedStage(
      { observedLedger: 5_700_000, plans, extendPlan },
      {
        ...deps({ mode: 'dry-run' }),
        chainFor: () => Promise.reject(new Error('no chain in dry-run')),
      },
    );
    expect(summary).toMatchObject({ dryRun: true, due: 1, enqueued: 0, jobs: 0 });
    expect((await pg.query<{ n: string }>('SELECT count(*) AS n FROM jobs')).rows[0]?.n).toBe(
      before,
    );
  });

  it('live: enqueues, pulls, extends and settles one job', async () => {
    const summary = await runHostedStage({ observedLedger: 5_700_000, plans, extendPlan }, deps());
    expect(summary).toMatchObject({
      dryRun: false,
      due: 1,
      enqueued: 1,
      jobs: 1,
      submitted: 1,
      refunded: 1,
      shortfall: 0,
      failed: 0,
    });
    const again = await runHostedStage({ observedLedger: 5_700_000, plans, extendPlan }, deps());
    expect(again).toMatchObject({ dryRun: false, enqueued: 0, jobs: 0 });
  });

  it('a queued job whose item left the plan is closed without the chain', async () => {
    await runHostedStage(
      { observedLedger: 5_700_200, plans, extendPlan },
      {
        ...deps(),
        config: { mode: 'live', retryMarginStroops: 10_000n, maxJobs: 3, deadlineMs: 0 },
      },
    );
    const summary = await runHostedStage(
      { observedLedger: 5_700_200, plans: [], extendPlan: { ...extendPlan, requests: [] } },
      { ...deps(), chainFor: () => Promise.reject(new Error('must not be called')) },
    );
    expect(summary).toMatchObject({ jobs: 0, orphaned: 0 });
    expect(await openJobs(asScheduler, 5)).toEqual([]);
  });

  it('does not close an orphan whose pull was already submitted', async () => {
    await runHostedStage({ observedLedger: 5_701_000, plans, extendPlan }, deps({ deadlineMs: 0 }));
    const [job] = await openJobs(asScheduler, 1);
    await asScheduler(
      `UPDATE jobs SET pull_submitted_hash = $2, pull_submitted_expires_at = now() + interval '1 minute' WHERE id = $1::uuid`,
      [job!.id, 'e'.repeat(64)],
    );
    const summary = await runHostedStage(
      { observedLedger: 5_701_000, plans: [], extendPlan: { ...extendPlan, requests: [] } },
      { ...deps(), chainFor: () => Promise.reject(new Error('must not be called')) },
    );
    expect(summary.orphaned).toBe(1);
    expect((await loadJob(asScheduler, job!.id)).status).toBe('queued');
    expect((await loadJob(asScheduler, job!.id)).pullSubmittedHash).toBe('e'.repeat(64));
    // An open job blocks later windows. Close it so the next test can enqueue.
    await asScheduler(
      `UPDATE jobs SET status = 'preflight-failed', pull_submitted_hash = NULL, pull_submitted_expires_at = NULL WHERE id = $1::uuid`,
      [job!.id],
    );
  });

  it('stops starting jobs at the deadline', async () => {
    const summary = await runHostedStage(
      { observedLedger: 5_700_400, plans, extendPlan },
      deps({ deadlineMs: 0 }),
    );
    expect(summary).toMatchObject({ enqueued: 1, jobs: 0, deadlineHit: true });
  });
});

describe('two runners cannot both submit one job', () => {
  const C4 = `C${'A'.repeat(55)}`;
  const item = {
    userId: U,
    contractId: C4,
    scope: { noDataKeys: true },
    thresholdLedgers: 17_280n,
    extendToLedgers: 535_680n,
    budget: { perJobMax: 5_000_000n, per30dRemaining: 20_000_000n },
  };
  const plans = [{ network: 'testnet' as const, payerAccount: G, items: [item] }];
  const extendPlan = {
    requests: [],
    skipped: { 'not-due': 0, expired: 0, undetermined: 0, 'no-budget': 0 },
  };

  beforeAll(async () => {
    await pg.exec(
      `INSERT INTO watch_items (user_id, network, contract_id, scope) VALUES ('${U}', 'testnet', '${C4}', '{"noDataKeys":true}')`,
    );
  });

  it('a second record of the same step does not replace the hash', async () => {
    await enqueueAutopilotJobs(
      asScheduler,
      [{ userId: U, contractId: C4, payerAccount: G }],
      50_000n,
    );
    const job = (await openJobs(asScheduler, 10)).find((row) => row.contractId === C4);
    const store = pgSubmittedStore(asScheduler, job!.id);
    const first = await store.record('pull', {
      hash: 'a'.repeat(64),
      expiresAt: 1_800_000_060,
      amountStroops: 10n,
    });
    const second = await store.record('pull', {
      hash: 'b'.repeat(64),
      expiresAt: 1_800_000_060,
      amountStroops: 99n,
    });
    expect(first).toBe(true);
    expect(second).toBe(false);
    expect((await store.read('pull'))?.hash).toBe('a'.repeat(64));
    await asScheduler(
      `UPDATE jobs SET status = 'preflight-failed', pull_submitted_hash = NULL, pull_submitted_expires_at = NULL, attempts = 0 WHERE id = $1::uuid`,
      [job!.id],
    );
  });

  it('two concurrent stages submit one pull', async () => {
    await enqueueAutopilotJobs(
      asScheduler,
      [{ userId: U, contractId: C4, payerAccount: G }],
      50_001n,
    );
    let pulls = 0;
    let opened = 0;
    let release = (): void => {};
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    let tail: Promise<unknown> = Promise.resolve();
    const serialized = <T>(fn: () => Promise<T>): Promise<T> => {
      const run = tail.then(fn, fn);
      tail = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    };
    const query: Query = async (sql, params) => {
      if (sql === OPEN_JOBS_SQL) {
        opened += 1;
        if (opened === 2) release();
        await barrier;
      }
      return serialized(() => asScheduler(sql, params));
    };
    const transaction: Transaction = (statements) => serialized(() => txAsScheduler(statements));
    const chain: HostedChain = {
      simulateRent: () => Promise.resolve(1_000_000n),
      allowanceRemaining: () => Promise.resolve(9_000_000n),
      balance: () => Promise.resolve(9_000_000n),
      pull: () => {
        pulls += 1;
        return Promise.resolve({
          hash: '9'.repeat(64),
          feeDeclaredStroops: 200n,
          feeChargedStroops: 150n,
        });
      },
      extend: () =>
        Promise.resolve({
          hash: '8'.repeat(64),
          feeDeclaredStroops: 9_000n,
          feeChargedStroops: 8_000n,
          succeeded: true,
          transient: false,
          chargedRentStroops: 1_000_000n,
        }),
      refund: () =>
        Promise.resolve({
          hash: '7'.repeat(64),
          feeDeclaredStroops: 100n,
          feeChargedStroops: 100n,
        }),
    };
    const stageDeps = (): HostedStageDeps => ({
      config: { mode: 'live', retryMarginStroops: 10_000n, maxJobs: 3, deadlineMs: 300_000 },
      query,
      transaction,
      chainFor: () => Promise.resolve(chain),
    });
    const input = { observedLedger: 9_000_180, plans, extendPlan };
    await Promise.all([runHostedStage(input, stageDeps()), runHostedStage(input, stageDeps())]);
    expect(pulls).toBe(1);
    const open = await openJobs(asScheduler, 5);
    expect(open.filter((job) => job.contractId === C4)).toEqual([]);
  });

  it('a thrown job is logged with its id and without the error text', async () => {
    await enqueueAutopilotJobs(
      asScheduler,
      [{ userId: U, contractId: C4, payerAccount: G }],
      50_002n,
    );
    const logs: Record<string, unknown>[] = [];
    const secret = 'S' + 'E'.repeat(55);
    const summary = await runHostedStage(
      { observedLedger: 9_000_360, plans, extendPlan },
      {
        config: { mode: 'live', retryMarginStroops: 10_000n, maxJobs: 3, deadlineMs: 300_000 },
        query: asScheduler,
        transaction: txAsScheduler,
        log: (entry) => logs.push(entry),
        chainFor: () => Promise.reject(new Error(`engine key ${secret} payer ${G}`)),
      },
    );
    expect(summary.failed).toBe(1);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      event: 'scheduler.hosted_job_failed',
      code: 'INTERNAL',
      errorName: 'Error',
    });
    expect(typeof logs[0]?.['jobId']).toBe('string');
    const line = JSON.stringify(logs);
    expect(line).not.toContain(secret);
    expect(line).not.toContain(G);
    expect(line).not.toContain('engine key');
  });
});

describe('backoff after a user-side refusal (refusal-hold.ts) as eg_scheduler', () => {
  const C3 = `C${'F'.repeat(55)}`;
  const item = {
    userId: U,
    contractId: C3,
    scope: { noDataKeys: true },
    thresholdLedgers: 17_280n,
    extendToLedgers: 535_680n,
    budget: { perJobMax: 500_000n, per30dRemaining: 30_000_000n },
  };
  const planFor = (perJobMax: bigint) => {
    const i = { ...item, budget: { ...item.budget, perJobMax } };
    return {
      plans: [{ network: 'testnet' as const, payerAccount: G, items: [i] }],
      extendPlan: {
        requests: [
          {
            network: 'testnet' as const,
            payerAccount: G,
            items: [
              {
                userId: U,
                contractId: C3,
                scope: i.scope,
                extendToLedgers: i.extendToLedgers,
                perJobMaxStroops: perJobMax,
              },
            ],
          },
        ],
        skipped: { 'not-due': 0, expired: 0, undetermined: 0, 'no-budget': 0 },
      },
    };
  };
  const chain: HostedChain = {
    simulateRent: () => Promise.resolve(377_364n),
    allowanceRemaining: () => Promise.resolve(9_000_000n),
    balance: () => Promise.resolve(9_000_000n),
    pull: () => Promise.reject(new Error('must not pull')),
    extend: () => Promise.reject(new Error('must not extend')),
    refund: () => Promise.reject(new Error('must not refund')),
  };
  const deps: HostedStageDeps = {
    config: { mode: 'live', retryMarginStroops: 100_000n, maxJobs: 3, deadlineMs: 300_000 },
    query: asScheduler,
    transaction: txAsScheduler,
    chainFor: () => Promise.resolve(chain),
  };
  const jobsOf = async () =>
    (await pg.query<{ n: string }>(`SELECT count(*) AS n FROM jobs WHERE contract_id = $1`, [C3]))
      .rows[0]?.n;

  beforeAll(async () => {
    await pg.exec(
      `INSERT INTO watch_items (user_id, network, contract_id, scope) VALUES ('${U}', 'testnet', '${C3}', '{"noDataKeys":true}')`,
    );
  });

  it('one refused job, then no new job each tick until the cap is raised', async () => {
    const tight = planFor(500_000n);
    const first = await runHostedStage({ observedLedger: 5_800_000, ...tight }, deps);
    expect(first).toMatchObject({ enqueued: 1, held: 0, preflightFailed: 1 });
    const last = await lastAutopilotJob(asScheduler, U, C3);
    expect(last).toMatchObject({
      status: 'preflight-failed',
      reason: 'budget',
      rentStroops: 377_364n,
    });

    for (const ledger of [5_800_180, 5_800_360, 5_800_540]) {
      const tick = await runHostedStage({ observedLedger: ledger, ...tight }, deps);
      expect(tick).toMatchObject({ due: 1, enqueued: 0, held: 1, jobs: 0 });
    }
    expect(Number(await jobsOf())).toBe(1);

    const raised = await runHostedStage(
      { observedLedger: 5_800_720, ...planFor(2_000_000n) },
      {
        ...deps,
        chainFor: () =>
          Promise.resolve({ ...chain, allowanceRemaining: () => Promise.resolve(0n) }),
      },
    );
    expect(raised).toMatchObject({ enqueued: 1, held: 0, preflightFailed: 1 });
    expect(await lastAutopilotJob(asScheduler, U, C3)).toMatchObject({ reason: 'allowance-short' });

    // allowance-short: held for an hour of ticks, whatever the caps say.
    const next = await runHostedStage({ observedLedger: 5_800_900, ...planFor(2_000_000n) }, deps);
    expect(next).toMatchObject({ enqueued: 0, held: 1 });
    expect(Number(await jobsOf())).toBe(2);
  });
});

describe('parseHostedConfig', () => {
  const secret = Keypair.random().secret();
  it('is dry-run unless live is asked for with a valid engine key', () => {
    expect(parseHostedConfig({}).mode).toBe('dry-run');
    expect(parseHostedConfig({ HOSTED_MODE: 'live' }).mode).toBe('dry-run');
    expect(parseHostedConfig({ HOSTED_MODE: 'live', ENGINE_SECRET: 'nope' }).mode).toBe('dry-run');
    expect(parseHostedConfig({ HOSTED_MODE: 'LIVE', ENGINE_SECRET: secret }).mode).toBe('dry-run');
    const live = parseHostedConfig({ HOSTED_MODE: 'live', ENGINE_SECRET: secret });
    expect(live.mode).toBe('live');
    expect(live.retryMarginStroops).toBeUndefined();
  });
  it('reads the margin and the job cap, falling back on anything malformed', () => {
    expect(parseHostedConfig({ ALLOWANCE_RETRY_MARGIN_STROOPS: '10000' }).retryMarginStroops).toBe(
      10_000n,
    );
    expect(
      parseHostedConfig({ ALLOWANCE_RETRY_MARGIN_STROOPS: '-1' }).retryMarginStroops,
    ).toBeUndefined();
    expect(parseHostedConfig({ HOSTED_MAX_JOBS_PER_TICK: '50' }).maxJobs).toBe(3);
    expect(parseHostedConfig({ HOSTED_MAX_JOBS_PER_TICK: '5' }).maxJobs).toBe(5);
  });
});

describe('extend-now jobs (Fatih, 2026-11-24, option A)', () => {
  const insertExtendNow = async (pulledHoursAgo: number | null, status = 'queued') => {
    const pulled = pulledHoursAgo === null ? null : `now() - interval '${pulledHoursAgo} hours'`;
    const r = await pg.query<{ id: string }>(
      `INSERT INTO jobs (user_id, network, contract_id, kind, payer_account, idempotency_key,
         status, pull_tx_hash, pulled_at)
       VALUES ($1::uuid, 'testnet', $2, 'extend-now', $3, gen_random_uuid(), $4::job_status,
         ${pulled === null ? 'NULL' : `'h-' || gen_random_uuid()`}, ${pulled ?? 'NULL'})
       RETURNING id`,
      [U, C, G, status],
    );
    return r.rows[0]!.id;
  };

  it('the money step opens them, and the daily limit (1 per 24 h) counts only other pulled ones', async () => {
    const id = await insertExtendNow(null);
    const open = await openJobs(asScheduler, 10);
    const job = open.find((j) => j.id === id);
    expect(job).toMatchObject({ kind: 'extend-now', status: 'queued' });
    expect(await extendNowUsedToday(asScheduler, job!)).toBe(0);
    await insertExtendNow(25, 'extended'); // outside the rolling 24 hours
    expect(await extendNowUsedToday(asScheduler, job!)).toBe(0);
    await insertExtendNow(1, 'extended');
    expect(await extendNowUsedToday(asScheduler, job!)).toBe(1);

    const chain: HostedChain = {
      simulateRent: () => Promise.resolve(1_000_000n),
      allowanceRemaining: () => Promise.resolve(9_000_000n),
      balance: () => Promise.resolve(9_000_000n),
      pull: () => Promise.reject(new Error('must not pull')),
      extend: () => Promise.reject(new Error('must not extend')),
      refund: () => Promise.reject(new Error('must not refund')),
    };
    const outcome = await runHostedJob({
      mode: 'live',
      retryMarginStroops: 10_000n,
      chain,
      budget: () => 'ok',
      extendNowUsedToday: () => extendNowUsedToday(asScheduler, job!),
      load: () => loadJob(asScheduler, id),
      save: (next, rows) => txAsScheduler(saveStatements(next, rows)),
    });
    expect(outcome).toMatchObject({ status: 'preflight-failed', submitted: false });
    const row = await pg.query<{ preflight: { ok: boolean; reason: string } }>(
      'SELECT preflight FROM jobs WHERE id = $1::uuid',
      [id],
    );
    expect(row.rows[0]?.preflight).toMatchObject({ ok: false, reason: 'daily-limit' });
  });
});
