/**
 * The scheduler prune call on PGlite, as `eg_scheduler`, after schema.sql → 0002 … 0006 →
 * 0008 → 0013 → 0014 (#421). The statement is the one the tick runs: no argument, so the
 * function's default `interval '1 day'` applies. Direct DELETE on the auth tables stays
 * denied, and a sub-day retention is refused.
 *
 * Test-harness only: the 0008 neon_superuser guard line is removed (PGlite has no such role).
 */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { handleScheduled, type Runtime } from '../src/worker.js';
import { PRUNE_AUTH_TABLES_SQL, pruneAuthTables, type PruneQuery } from '../src/prune.js';

const db = (f: string): string =>
  readFileSync(new URL(`../../api/db/${f}`, import.meta.url), 'utf8');
const NEON_LINE = "       OR pg_has_role(r, 'neon_superuser', 'MEMBER')\n";
const ROLE = 'eg_scheduler';
const SESSION = "decode('aa','hex')";
const HOUR = Date.UTC(2026, 11, 28, 14, 0, 0);

let pg: PGlite;

async function asScheduler<T>(fn: () => Promise<T>): Promise<T> {
  await pg.exec(`SET ROLE ${ROLE}`);
  try {
    return await fn();
  } finally {
    await pg.exec('RESET ROLE');
  }
}

const schedulerQuery: PruneQuery = (text) =>
  asScheduler(async () => (await pg.query<Record<string, unknown>>(text)).rows);

const nowEpoch = async (): Promise<number> =>
  Number((await pg.query<{ n: string }>('SELECT extract(epoch from now())::int8 AS n')).rows[0]!.n);

const keys = async (): Promise<string[]> =>
  (await pg.query<{ key: string }>('SELECT key FROM auth_rate_counters ORDER BY key')).rows.map(
    (r) => r.key,
  );
const challenges = async (): Promise<string[]> =>
  (await pg.query<{ id: string }>('SELECT id FROM wallet_challenges ORDER BY id')).rows.map(
    (r) => r.id,
  );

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
  const grants = db('0008_roles_grants.sql');
  if (!grants.includes(NEON_LINE)) throw new Error('0008 neon_superuser guard line not found');
  await pg.exec(grants.replace(NEON_LINE, ''));
  await pg.exec(db('0013_schema_migrations.sql'));
  await pg.exec(db('0014_prune_auth_tables.sql'));
  await pg.exec(`INSERT INTO users (email) VALUES ('a@example.com')`);
  await pg.exec(`INSERT INTO sessions (id_hash, user_id, csrf_token, idle_expires_at, absolute_expires_at)
    SELECT ${SESSION}, id, 'c', now() + interval '1 day', now() + interval '1 day' FROM users`);
}, 60_000);

afterAll(async () => {
  await pg?.close();
});

beforeEach(async () => {
  await pg.exec('DELETE FROM wallet_challenges; DELETE FROM auth_rate_counters;');
});

describe('the scheduler prune call as eg_scheduler through 0014', () => {
  it('runs the tick statement with no argument and deletes expired rows, keeping live ones', async () => {
    const n = await nowEpoch();
    await pg.exec(`INSERT INTO wallet_challenges VALUES
      ('expired', ${SESSION}, now() - interval '1 second'),
      ('live', ${SESSION}, now() + interval '1 minute')`);
    await pg.exec(`INSERT INTO auth_rate_counters (key, count) VALUES
      ('email:a@x:${n - 86_400 - 1}', 1),
      ('email:a@x:${n - 60}', 1)`);

    const counts = await pruneAuthTables(schedulerQuery);
    expect(counts).toEqual({ challengesDeleted: 1, countersDeleted: 1 });
    expect(await challenges()).toEqual(['live']);
    expect(await keys()).toEqual([`email:a@x:${n - 60}`]);
  });

  it('cannot DELETE the auth tables directly, and cannot pass a 1-hour retention', async () => {
    await expect(asScheduler(() => pg.query('DELETE FROM wallet_challenges'))).rejects.toThrow(
      /permission denied/i,
    );
    await expect(asScheduler(() => pg.query('DELETE FROM auth_rate_counters'))).rejects.toThrow(
      /permission denied/i,
    );
    await expect(
      asScheduler(() => pg.query(`SELECT * FROM prune_auth_tables(interval '1 hour')`)),
    ).rejects.toThrow(/at least 1 day/);
  });

  it('handleScheduled on the hour runs that same statement and logs the counts', async () => {
    const n = await nowEpoch();
    await pg.exec(`INSERT INTO wallet_challenges VALUES
      ('expired', ${SESSION}, now() - interval '1 second')`);
    await pg.exec(`INSERT INTO auth_rate_counters (key, count) VALUES
      ('email:a@x:${n - 86_400 - 1}', 1)`);

    const logs: Record<string, unknown>[] = [];
    const seen: string[] = [];
    const rt: Runtime = {
      runTick: () => Promise.resolve({ observedLedger: 7 }),
      prune: () =>
        pruneAuthTables(async (text) => {
          seen.push(text);
          return schedulerQuery(text);
        }),
      log: (entry) => logs.push({ ...entry }),
    };
    await handleScheduled({ ENVIRONMENT: 'preview' }, rt, HOUR);
    expect(seen).toEqual([PRUNE_AUTH_TABLES_SQL]);
    expect(logs.map((l) => l['event'])).toEqual(['scheduler.tick', 'scheduler.prune']);
    expect(logs[1]).toEqual({
      event: 'scheduler.prune',
      trigger: 'cron',
      environment: 'preview',
      challengesDeleted: 1,
      countersDeleted: 1,
    });
    expect(await challenges()).toEqual([]);
    expect(await keys()).toEqual([]);
  });
});
