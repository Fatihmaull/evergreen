/**
 * Fase B3b on PGlite (docs/ops/mainnet-b3.md): a mainnet item's autopilot payer.
 *
 * The signed link is the testnet `wallets` row. Turning autopilot on for a mainnet item copies
 * this user's link to a mainnet row (the payer foreign key needs `payer_network = network`).
 * The copy never takes another user's row, follows the reactivation rule, and unlinking removes
 * both rows. Migrations: schema.sql → 0002 … 0006 → 0008 → 0013 → 0015 → 0020.
 */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PgAuthStore, type SqlClient } from '../src/auth/pg-store.js';
import { PgWatchlistStore } from '../src/watchlist/pg-store.js';

const db = (f: string): string => readFileSync(new URL(`../db/${f}`, import.meta.url), 'utf8');
const NEON_LINE = "       OR pg_has_role(r, 'neon_superuser', 'MEMBER')\n";

const G = (c: string): string => `G${c.repeat(55)}`;
const C = (c: string): string => `C${c.repeat(55)}`;
const ON = (payerWallet: string) =>
  ({
    enabled: true,
    payerWallet,
    thresholdLedgers: 1000,
    extendToLedgers: 5000,
    perJobMaxStroops: '100',
    per30DaysMaxStroops: '300',
  }) as const;

let pg: PGlite;
let auth: PgAuthStore;
let watch: PgWatchlistStore;

const sql: SqlClient = {
  query: async (text, params) => (await pg.query<Record<string, unknown>>(text, [...params])).rows,
  transaction: async (queries) =>
    pg.transaction(async (tx) => {
      const out: Record<string, unknown>[][] = [];
      for (const q of queries)
        out.push((await tx.query<Record<string, unknown>>(q.text, [...q.params])).rows);
      return out;
    }),
};

const walletRows = async (account: string) =>
  (
    await pg.query<{ network: string; user_id: string }>(
      `SELECT network::text AS network, user_id::text AS user_id FROM wallets WHERE account = $1 ORDER BY network`,
      [account],
    )
  ).rows;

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
  for (const f of [
    '0013_schema_migrations.sql',
    '0015_alert_ledger_facts.sql',
    '0020_mainnet_network_checks.sql',
  ])
    await pg.exec(db(f));
  auth = new PgAuthStore(sql, () => 0);
  watch = new PgWatchlistStore(sql);
}, 60_000);
afterAll(async () => {
  await pg?.close();
});

const user = async (email: string): Promise<string> =>
  (await auth.upsertUserByEmail(email, 1_000)).id;
const mainnetItem = async (userId: string, contract: string) =>
  watch.add(
    userId,
    { network: 'mainnet', contractId: contract, scope: { noDataKeys: true } },
    1_000,
  );

describe('mainnet autopilot payer (fase B3b)', () => {
  it('copies the testnet link to mainnet and turns autopilot on', async () => {
    const u = await user('a@example.invalid');
    expect(await auth.linkWallet(u, G('A'), 2_000)).toBe('created');
    await mainnetItem(u, C('A'));
    expect(await watch.update(u, 'mainnet', C('A'), { autopilot: ON(G('A')) })).toBe('updated');
    expect(await walletRows(G('A'))).toEqual([
      { network: 'mainnet', user_id: u },
      { network: 'testnet', user_id: u },
    ]);
    const row = (
      await pg.query<{ payer_network: string; autopilot_enabled: boolean }>(
        `SELECT payer_network::text AS payer_network, autopilot_enabled FROM watch_items
          WHERE user_id = $1::uuid AND network = 'mainnet'`,
        [u],
      )
    ).rows[0];
    expect(row).toEqual({ payer_network: 'mainnet', autopilot_enabled: true });
  });

  it('refuses a wallet this user never linked, and copies nothing', async () => {
    const u = await user('b@example.invalid');
    await mainnetItem(u, C('B'));
    expect(await watch.update(u, 'mainnet', C('B'), { autopilot: ON(G('B')) })).toBe(
      'payer-not-linked',
    );
    expect(await walletRows(G('B'))).toEqual([]);
  });

  it("never takes over another user's mainnet row", async () => {
    const owner = await user('c@example.invalid');
    const other = await user('d@example.invalid');
    // Owner links and uses the wallet on mainnet first.
    await auth.linkWallet(owner, G('C'), 2_000);
    await mainnetItem(owner, C('C'));
    expect(await watch.update(owner, 'mainnet', C('C'), { autopilot: ON(G('C')) })).toBe('updated');
    // A stale mainnet row cannot be borrowed: the other user has no testnet link either.
    await mainnetItem(other, C('D'));
    expect(await watch.update(other, 'mainnet', C('D'), { autopilot: ON(G('C')) })).toBe(
      'payer-not-linked',
    );
  });

  it('unlinking removes both rows once no item names the wallet', async () => {
    const u = await user('e@example.invalid');
    await auth.linkWallet(u, G('E'), 2_000);
    await mainnetItem(u, C('E'));
    await watch.update(u, 'mainnet', C('E'), { autopilot: ON(G('E')) });
    expect(await auth.walletPaysForWatchedContract(u, G('E'))).toBe(true);
    await watch.update(u, 'mainnet', C('E'), { autopilot: { enabled: false } });
    expect(await auth.walletPaysForWatchedContract(u, G('E'))).toBe(false);
    expect(await auth.unlinkWallet(u, G('E'))).toBe(true);
    expect(await walletRows(G('E'))).toEqual([]);
  });
});
