/**
 * 0020_mainnet_network_checks.sql on PGlite, after schema.sql → 0002 … 0006 → 0008 → 0013 → 0015.
 *
 * Fase B3a (docs/ops/mainnet-b3.md): the database accepts mainnet autopilot rows, jobs and
 * ledger facts, keeps every other autopilot condition, and still refuses a network outside
 * the `network_name` domain. Applied twice to show it is idempotent.
 */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const db = (f: string): string =>
  readFileSync(new URL(`../../../apps/api/db/${f}`, import.meta.url), 'utf8');

const NEON_LINE = "       OR pg_has_role(r, 'neon_superuser', 'MEMBER')\n";
const U = '00000000-0000-4000-8000-0000000000a1';
const G = `G${'A'.repeat(55)}`;
const C1 = `C${'A'.repeat(55)}`;
const C2 = `C${'B'.repeat(55)}`;
let pg: PGlite;

const fails = async (sql: string): Promise<boolean> => {
  try {
    await pg.exec(sql);
    return false;
  } catch {
    return true;
  }
};

const autopilotItem = (contract: string, over = '') =>
  `INSERT INTO watch_items (user_id, network, contract_id, scope, autopilot_enabled, payer_network,
     payer_account, threshold_ledgers, extend_to_ledgers, budget_per_job_max, budget_per_30d_max)
   VALUES ('${U}', 'mainnet', '${contract}', '{"noDataKeys":true}', true, 'mainnet', '${G}',
     ${over || '4329, 100000, 5000000, 50000000'})`;

describe('0020 mainnet network checks on PGlite', () => {
  let before: { autopilot: boolean; job: boolean; fact: boolean };

  beforeAll(async () => {
    pg = await PGlite.create({ extensions: { pgcrypto } });
    for (const f of [
      'schema.sql',
      '0002_jobs_daily_limit_per_user.sql',
      '0003_auth_rate_counters_wallet_challenges.sql',
      '0004_users_reactivated_at.sql',
      '0005_scheduler_ticks.sql',
      '0006_jobs_submitted_hashes.sql',
    ])
      await pg.exec(db(f));
    await pg.exec('CREATE ROLE eg_api LOGIN; CREATE ROLE eg_scheduler LOGIN;');
    const s0008 = db('0008_roles_grants.sql');
    if (!s0008.includes(NEON_LINE)) throw new Error('0008 neon_superuser guard line not found');
    await pg.exec(s0008.replace(NEON_LINE, ''));
    await pg.exec(db('0013_schema_migrations.sql'));
    await pg.exec(db('0015_alert_ledger_facts.sql'));
    await pg.exec(`INSERT INTO users (id, email) VALUES ('${U}', 'a@example.invalid')`);
    await pg.exec(
      `INSERT INTO wallets (network, account, user_id) VALUES ('mainnet', '${G}', '${U}')`,
    );

    before = {
      autopilot: await fails(autopilotItem(C1)),
      job: await fails(
        `INSERT INTO jobs (user_id, network, contract_id, kind, payer_account, idempotency_key)
         VALUES ('${U}', 'mainnet', '${C1}', 'extend-now', '${G}', gen_random_uuid())`,
      ),
      fact: await fails(
        `INSERT INTO entry_ttl_facts (network, contract_id, entry_key, entry_kind, end_behavior,
           observed_ledger, live_until_ledger, remaining_ledgers)
         VALUES ('mainnet', '${C1}', 'k', 'persistent', 'archived', 10, 20, 10)`,
      ),
    };
    await pg.exec(db('0020_mainnet_network_checks.sql'));
    await pg.exec(db('0020_mainnet_network_checks.sql'));
  }, 60_000);
  afterAll(async () => {
    await pg?.close();
  });

  it('refused mainnet before 0020', () => {
    expect(before).toEqual({ autopilot: true, job: true, fact: true });
  });

  it('accepts a mainnet autopilot item, job and ledger facts after 0020', async () => {
    await pg.exec(autopilotItem(C1));
    await pg.exec(
      `INSERT INTO jobs (user_id, network, contract_id, kind, payer_account, idempotency_key)
       VALUES ('${U}', 'mainnet', '${C1}', 'extend-now', '${G}', gen_random_uuid())`,
    );
    await pg.exec(
      `INSERT INTO entry_ttl_facts (network, contract_id, entry_key, entry_kind, end_behavior,
         observed_ledger, live_until_ledger, remaining_ledgers)
       VALUES ('mainnet', '${C1}', 'k', 'persistent', 'archived', 10, 20, 10)`,
    );
    await pg.exec(
      `INSERT INTO allowance_expiry_facts (network, account, spender, observed_ledger, live_until_ledger)
       VALUES ('mainnet', '${G}', '${G}', 10, 20)`,
    );
  });

  it('keeps the other autopilot conditions', async () => {
    // extend_to not above threshold
    expect(await fails(autopilotItem(C2, '4329, 4329, 5000000, 50000000'))).toBe(true);
    // no budget
    expect(await fails(autopilotItem(C2, '4329, 100000, NULL, 50000000'))).toBe(true);
  });

  it('still refuses a network outside the domain', async () => {
    expect(
      await fails(
        `INSERT INTO jobs (user_id, network, contract_id, kind, payer_account, idempotency_key)
         VALUES ('${U}', 'futurenet', '${C2}', 'extend-now', '${G}', gen_random_uuid())`,
      ),
    ).toBe(true);
    expect(
      await fails(
        `INSERT INTO entry_ttl_facts (network, contract_id, entry_key, entry_kind, end_behavior,
           observed_ledger, live_until_ledger, remaining_ledgers)
         VALUES ('futurenet', '${C2}', 'k', 'persistent', 'archived', 10, 20, 10)`,
      ),
    ).toBe(true);
  });

  it('records itself, and the re-run bumps apply_count to 2', async () => {
    const { rows } = await pg.query<{ apply_count: number }>(
      `SELECT apply_count FROM schema_migrations WHERE filename = '0020_mainnet_network_checks.sql'`,
    );
    expect(rows).toEqual([{ apply_count: 2 }]);
  });
});
