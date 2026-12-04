/**
 * F1/F2 autopilot-refusal user alerts (src/alerts/refusal-alert.ts), read and written **as
 * `eg_api`** on PGlite with the shipped migrations: the recent-refusal query, one email per
 * episode through the real outbox, and the gates.
 */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SqlClient } from '../src/auth/pg-store.js';
import { PgAlertOutboxStore } from '../src/alerts/pg-store.js';
import {
  RECENT_REFUSALS_SQL,
  REFUSAL_LOOKBACK_SECONDS,
  refusalFromRow,
  runRefusalAlerts,
  type Refusal,
} from '../src/alerts/refusal-alert.js';
import type { AlertNotification } from '../src/alerts/sender.js';

const db = (f: string): string => readFileSync(new URL(`../db/${f}`, import.meta.url), 'utf8');
const NEON_LINE = "       OR pg_has_role(r, 'neon_superuser', 'MEMBER')\n";

const A = '00000000-0000-4000-8000-0000000000a3';
const B = '00000000-0000-4000-8000-0000000000b3';
const CA = `C${'A'.repeat(55)}`;
const CB = `C${'B'.repeat(55)}`;
const GA = `G${'A'.repeat(55)}`;
const GX = `G${'X'.repeat(55)}`;
const EMAIL_A = 'a@example.invalid';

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
  transaction: async (queries) => {
    const out: Record<string, unknown>[][] = [];
    for (const q of queries) out.push([...(await asApi.query(q.text, q.params))]);
    return out;
  },
};

let n = 0;
async function job(
  user: string,
  contract: string,
  minutesAgo: number,
  status: string,
  reason?: string,
  payer = GA,
): Promise<string> {
  n += 1;
  const id = `${String(n).padStart(8, '0')}-0000-4000-8000-000000000001`;
  const pre =
    reason === undefined
      ? 'NULL'
      : `'{"at":"2026-12-01T00:00:00Z","ok":false,"reason":"${reason}","rentStroops":"377364"}'::jsonb`;
  await pg.exec(`INSERT INTO jobs (id, user_id, network, contract_id, kind, payer_account, status,
      autopilot_window, preflight, created_at)
    VALUES ('${id}', '${user}', 'testnet', '${contract}', 'autopilot', '${payer}', '${status}',
      ${n}, ${pre}, now() - interval '${minutesAgo} minutes')`);
  return id;
}

const read = async (): Promise<Refusal[]> =>
  (
    await asApi.query(RECENT_REFUSALS_SQL, [
      Math.floor(Date.now() / 1000),
      REFUSAL_LOOKBACK_SECONDS,
    ])
  ).flatMap((r) => {
    const x = refusalFromRow(r);
    return x === undefined ? [] : [x];
  });

const sent: { notification: AlertNotification; eventId: string; to: string }[] = [];
const deps = () => ({
  refusals: read,
  store: new PgAlertOutboxStore(asApi),
  transportFor: (to: string) => ({
    deliver: (notification: AlertNotification, eventId: string) => {
      sent.push({ notification, eventId, to });
      return Promise.resolve({ id: `re_${sent.length}` });
    },
  }),
  nowSeconds: () => Math.floor(Date.now() / 1000),
});
const SEND = {
  ALERTS_SEND: 'send',
  ALERTS_ALLOWLIST: EMAIL_A,
  DASHBOARD_ORIGIN: 'https://preview.example.invalid',
  ALLOWANCE_RETRY_MARGIN_STROOPS: '100000',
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
    '0011_alert_outbox_and_prefs.sql',
    '0016_jobs_shortfall_stroops.sql',
    '0017_api_fee_ledger_select.sql',
    '0018_api_extend_now.sql',
  ])
    await pg.exec(db(f));
  await pg.exec(
    `INSERT INTO users (id, email) VALUES ('${A}', '${EMAIL_A}'), ('${B}', 'b@example.invalid')`,
  );
  await pg.exec(
    `INSERT INTO wallets (network, account, user_id) VALUES ('testnet', '${GA}', '${A}'), ('testnet', '${GX}', '${B}')`,
  );
  await pg.exec(`INSERT INTO watch_items (user_id, network, contract_id, scope, autopilot_enabled,
      payer_network, payer_account, threshold_ledgers, extend_to_ledgers, budget_per_job_max, budget_per_30d_max)
    VALUES
    ('${A}', 'testnet', '${CA}', '{"noDataKeys":true}', true, 'testnet', '${GA}', 3100000, 3110000, 500000, 37800000),
    ('${A}', 'testnet', '${CB}', '{"noDataKeys":true}', true, 'testnet', '${GA}', 3100000, 3110000, 500000, 37800000),
    ('${B}', 'testnet', '${CA}', '{"noDataKeys":true}', true, 'testnet', '${GX}', 3100000, 3110000, 500000, 37800000)`);
});

afterAll(async () => {
  await pg.close();
});

describe('autopilot refusal alerts as eg_api', () => {
  it('reads only the latest job, user-side, recent, same payer', async () => {
    const ok = await job(A, CA, 600, 'extended');
    await job(A, CA, 120, 'preflight-failed', 'allowance-short');
    await job(A, CA, 60, 'preflight-failed', 'budget');
    await job(A, CA, 45, 'preflight-failed', 'budget');
    // CB: refused for an engine-side reason, never announced.
    await job(A, CB, 30, 'preflight-failed', 'simulation-failed');
    // B on CA: refused, but with an old payer; then too old anyway.
    await job(B, CA, 30, 'preflight-failed', 'budget', GA);
    const list = await read();
    expect(list).toHaveLength(1);
    const allowanceJob = (
      await pg.query<{ id: string }>(
        `SELECT id::text FROM jobs WHERE preflight->>'reason' = 'allowance-short'`,
      )
    ).rows[0]!.id;
    expect(list[0]).toMatchObject({
      userId: A,
      contractId: CA,
      email: EMAIL_A,
      reason: 'budget',
      anchor: allowanceJob,
      perJobMaxStroops: 500_000n,
      per30dMaxStroops: 37_800_000n,
      spent30dStroops: 0n,
      rentStroops: 377_364n,
    });
    expect(ok).not.toBe(allowanceJob);
  });

  it('sends one email per episode, with the fix, and only when sending is on', async () => {
    const off = await runRefusalAlerts({ ...SEND, ALERTS_SEND: undefined }, deps());
    expect(off).toMatchObject({ action: 'checked', refusals: 1, dryRun: 1, sent: 0 });
    expect(sent).toHaveLength(0);

    const first = await runRefusalAlerts(SEND, deps());
    expect(first).toMatchObject({ refusals: 1, sent: 1 });
    expect(sent[0]!.to).toBe(EMAIL_A);
    expect(sent[0]!.eventId).toMatch(new RegExp(`^refusal:${CA}:budget:`));
    // 377,364 + 25,000 + 100,000 = 502,364 stroops.
    expect(sent[0]!.notification.body).toContain('0.0502364 XLM');
    expect(sent[0]!.notification.body).toContain('Raise Per job to at least 0.0502364 XLM');
    expect(sent[0]!.notification.subject).toContain('Autopilot did not run');

    // A later refusal in the same episode: same row, no second email.
    await job(A, CA, 1, 'preflight-failed', 'budget');
    const again = await runRefusalAlerts(SEND, deps());
    expect(again).toMatchObject({ refusals: 1, duplicate: 1, sent: 0 });
    expect(sent).toHaveLength(1);
  });

  it('a new reason starts a new episode (allowance_missing)', async () => {
    await job(A, CA, 0, 'preflight-failed', 'allowance-short');
    const r = await runRefusalAlerts(SEND, deps());
    expect(r).toMatchObject({ sent: 1 });
    expect(sent.at(-1)!.eventId).toMatch(new RegExp(`^refusal:${CA}:allowance-short:`));
    expect(sent.at(-1)!.notification.subject).toContain('allowance missing');
  });

  it('a read failure is reported, not thrown', async () => {
    const r = await runRefusalAlerts(SEND, {
      ...deps(),
      refusals: () => Promise.reject(new Error('down')),
    });
    expect(r).toMatchObject({ action: 'read_failed', refusals: 0 });
  });
});
