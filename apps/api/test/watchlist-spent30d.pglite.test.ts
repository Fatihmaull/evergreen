/**
 * `spent30dStroops` on GET /watchlist items, read **as `eg_api`** through `PgWatchlistStore` on
 * PGlite with the shipped migrations (0008 + 0017 give eg_api SELECT on jobs and fee_ledger).
 *
 * It must be the engine's own 30-day spend (packages/engine/src/pg-tenant-store.ts
 * `SPENT_LAST_30D_SQL`): pulled minus refunded, per job that pulled in the last 720 hours, the
 * caller's jobs only. A pulled job with no pull row makes it unknown, so the field is absent.
 */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SqlClient } from '../src/auth/pg-store.js';
import { PgWatchlistStore } from '../src/watchlist/pg-store.js';

const db = (f: string): string => readFileSync(new URL(`../db/${f}`, import.meta.url), 'utf8');
const NEON_LINE = "       OR pg_has_role(r, 'neon_superuser', 'MEMBER')\n";

const A = '00000000-0000-4000-8000-0000000000a2';
const B = '00000000-0000-4000-8000-0000000000b2';
const CA = `C${'A'.repeat(55)}`;
const CB = `C${'B'.repeat(55)}`;
const CC = `C${'C'.repeat(55)}`;
const GA = `G${'A'.repeat(55)}`;
const GB = `G${'B'.repeat(55)}`;
/**
 * The query's window runs on the database clock (`now()`), which a test cannot freeze, so the
 * fixtures are placed relative to the real clock: fixed dates stopped counting once they were
 * more than 30 days old and this file failed from 2026-12-23. NOW is passed through as before.
 */
const NOW = Math.floor(Date.now() / 1000);
/** A `pulled_at` this many hours before the real clock. */
const ago = (hours: number): string => new Date(Date.now() - hours * 3_600_000).toISOString();

let pg: PGlite;
const asApi: SqlClient = {
  query: async (text, params) => {
    await pg.exec('SET ROLE eg_api');
    try {
      return (await pg.query<Record<string, unknown>>(text, [...params])).rows;
    } finally {
      await pg.exec('RESET ROLE');
    }
  },
  transaction: () => Promise.reject(new Error('reads only')),
};
const store = new PgWatchlistStore(asApi);

let n = 0;
async function job(
  user: string,
  payer: string,
  contract: string,
  pulledAt: string,
  pull: number | null,
  refund = 0,
) {
  n += 1;
  const id = `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
  await pg.exec(`INSERT INTO jobs (id, user_id, network, contract_id, kind, payer_account, status,
      autopilot_window, pull_tx_hash, pulled_at, pull_amount)
    VALUES ('${id}', '${user}', 'testnet', '${contract}', 'autopilot', '${payer}', 'extended',
      ${n}, 'p${n}', '${pulledAt}', ${pull ?? 0})`);
  if (pull !== null)
    await pg.exec(`INSERT INTO fee_ledger (job_id, network, wallet, contract_id, kind, amount, tx_hash)
      VALUES ('${id}', 'testnet', '${payer}', '${contract}', 'pull', ${pull}, 'p${n}')`);
  if (refund > 0)
    await pg.exec(`INSERT INTO fee_ledger (job_id, network, wallet, contract_id, kind, amount, tx_hash)
      VALUES ('${id}', 'testnet', '${payer}', '${contract}', 'refund', ${refund}, 'r${n}')`);
}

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
    '0011_alert_outbox_and_prefs.sql',
    '0016_jobs_shortfall_stroops.sql',
    '0017_api_fee_ledger_select.sql',
    '0018_api_extend_now.sql',
  ])
    await pg.exec(db(f));
  await pg.exec(
    `INSERT INTO users (id, email) VALUES ('${A}', 'a@example.invalid'), ('${B}', 'b@example.invalid')`,
  );
  await pg.exec(
    `INSERT INTO wallets (network, account, user_id) VALUES ('testnet', '${GA}', '${A}'), ('testnet', '${GB}', '${B}')`,
  );
  await pg.exec(`INSERT INTO watch_items (user_id, network, contract_id, scope) VALUES
    ('${A}', 'testnet', '${CA}', '{"noDataKeys":true}'),
    ('${A}', 'testnet', '${CB}', '{"noDataKeys":true}'),
    ('${A}', 'testnet', '${CC}', '{"noDataKeys":true}'),
    ('${B}', 'testnet', '${CA}', '{"noDataKeys":true}')`);
  // A on CA: two jobs in the window (net 11,693,278 - 1,612,299 and 410,752 - 100,000), one
  // 31 days old that no longer counts.
  await job(A, GA, CA, ago(5 * 24 - 1.5), 11_693_278, 1_612_299);
  await job(A, GA, CA, ago(7), 410_752, 100_000);
  await job(A, GA, CA, ago(31 * 24 + 1), 9_999_999);
  // B on CA: someone else's spend never counts for A.
  await job(B, GB, CA, ago(36), 777);
  // A on CC: a pulled job with no pull row makes the sum incomplete.
  await job(A, GA, CC, ago(36), null);
}, 60_000);
afterAll(async () => {
  await pg?.close();
});

describe('spent30dStroops as eg_api', () => {
  it('🔴 is the engine’s net 30-day spend for the caller’s own jobs on that contract', async () => {
    const item = await store.get(A, 'testnet', CA, NOW);
    expect(item?.spent30dStroops).toBe(String(11_693_278 - 1_612_299 + 410_752 - 100_000));
  });

  it('is "0" with no jobs, not absent', async () => {
    expect((await store.get(A, 'testnet', CB, NOW))?.spent30dStroops).toBe('0');
  });

  it('🔴 is absent when a pulled job has no pull row: unknown is never 0', async () => {
    expect((await store.get(A, 'testnet', CC, NOW))?.spent30dStroops).toBeUndefined();
  });

  it('counts only the other user’s own jobs for them', async () => {
    expect((await store.get(B, 'testnet', CA, NOW))?.spent30dStroops).toBe('777');
  });

  it('list carries it too', async () => {
    const items = await store.list(A, NOW);
    expect(items.find((i) => i.contractId === CA)?.spent30dStroops).toBe('10391731');
  });
});
