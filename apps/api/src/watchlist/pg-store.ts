/**
 * Postgres `WatchlistStore` over apps/api/db/schema.sql (`watch_items`, `jobs`,
 * `observations`), through the same `SqlClient` the auth store uses, so tests
 * swap in a fake with no network.
 *
 * Every statement filters on `user_id`: a user cannot read or change another
 * user's item, whatever the caller passes.
 *
 * Schema facts relied on: `scope` is jsonb; stroops are numeric(39,0), read
 * back as text; a removed item must have autopilot off (CHECK); an enabled
 * item needs a testnet payer, threshold, extend-to and both budgets (CHECK);
 * the payer FK to `wallets` does not say whose wallet it is, so the UPDATE
 * checks that itself.
 */
import type { SqlClient, SqlQuery, SqlRow } from '../auth/pg-store.js';
import { WATCH_ITEMS_PER_USER_MAX, WatchItemCapReached } from './store.js';
import type {
  AddOutcome,
  AutopilotSettings,
  NewWatchItem,
  UpdateResult,
  WatchNetwork,
  WatchPatch,
  WatchRecord,
  WatchScope,
  WatchlistStore,
} from './store.js';

const num = (v: unknown): number => Number(v);

/**
 * The one definition, in this file, of when a wallet may be an item's autopilot
 * payer: it is the caller's own, **and** the account was never reactivated or the
 * wallet was linked strictly after the last reactivation (#385 option 2, migration
 * 0004). A reactivated user signs the wallet challenge again to use a wallet. The
 * condition is the same text as the engine planner's join
 * (`LIST_AUTOPILOT_ITEMS_SQL`), so the API and the engine cannot disagree. `$1`
 * is the user id.
 */
const PAYER_COUNTS_AS_LINKED_SQL = (payerParam: string): string =>
  `SELECT 1 FROM wallets x JOIN users u ON u.id = x.user_id
 WHERE x.network = 'testnet' AND x.account = ${payerParam} AND x.user_id = $1::uuid
 AND (u.reactivated_at IS NULL OR x.linked_at > u.reactivated_at)`;

const SELECT_ITEMS = `SELECT w.network::text AS network, w.contract_id::text AS contract_id, w.label,
  extract(epoch from w.added_at)::int8 AS added_at, w.scope, w.autopilot_enabled,
  w.payer_account::text AS payer_account, w.threshold_ledgers::text AS threshold_ledgers,
  w.extend_to_ledgers::text AS extend_to_ledgers, w.budget_per_job_max::text AS budget_per_job_max,
  w.budget_per_30d_max::text AS budget_per_30d_max,
  u.used_today, u.oldest_use,
  o.observed_at_ledger::text AS observed_at_ledger, extract(epoch from o.observed_at)::int8 AS observed_at,
  o.scan, o.health, sp.spent, sp.missing_pull
FROM watch_items w
LEFT JOIN LATERAL (
  SELECT count(*)::int AS used_today, extract(epoch from min(j.pulled_at))::int8 AS oldest_use
  FROM jobs j
  WHERE j.user_id = w.user_id AND j.network = w.network AND j.contract_id = w.contract_id
    AND j.kind = 'extend-now' AND j.pull_tx_hash IS NOT NULL
    AND j.pulled_at > now() - interval '24 hours'
) u ON true
LEFT JOIN LATERAL (
  SELECT observed_at_ledger, observed_at, scan, health FROM observations ob
  WHERE ob.network = w.network AND ob.contract_id = w.contract_id
  ORDER BY ob.observed_at_ledger DESC LIMIT 1
) o ON true
LEFT JOIN LATERAL (
  -- The engine's 30-day spend (packages/engine/src/pg-tenant-store.ts SPENT_LAST_30D_SQL), same
  -- definition: pulled minus refunded, per job that pulled in the last 720 hours on the
  -- database clock (the same clock as pulled_at), plus a count of
  -- pulled jobs with no pull row, which makes the sum incomplete.
  SELECT coalesce(sum(s.net), 0)::text AS spent,
    count(*) FILTER (WHERE NOT s.has_pull)::int AS missing_pull
  FROM (
    SELECT j.id,
      coalesce(sum(CASE WHEN f.kind = 'pull' THEN f.amount WHEN f.kind = 'refund' THEN -f.amount END), 0) AS net,
      coalesce(bool_or(f.kind = 'pull'), false) AS has_pull
    FROM jobs j LEFT JOIN fee_ledger f ON f.job_id = j.id AND f.kind IN ('pull', 'refund')
    WHERE j.user_id = w.user_id AND j.network = w.network AND j.contract_id = w.contract_id
      AND j.pulled_at > now() - interval '720 hours'
    GROUP BY j.id
  ) s
) sp ON true
WHERE w.user_id = $1::uuid AND w.removed_at IS NULL`;

function recordFromRow(r: SqlRow): WatchRecord {
  const used = num(r['used_today']);
  const label = r['label'];
  const autopilot: AutopilotSettings | undefined =
    r['autopilot_enabled'] === true
      ? {
          payerWallet: String(r['payer_account']),
          thresholdLedgers: num(r['threshold_ledgers']),
          extendToLedgers: num(r['extend_to_ledgers']),
          perJobMaxStroops: String(r['budget_per_job_max']),
          per30DaysMaxStroops: String(r['budget_per_30d_max']),
        }
      : undefined;
  return {
    network: String(r['network']) as WatchNetwork,
    contractId: String(r['contract_id']),
    ...(typeof label === 'string' ? { label } : {}),
    addedAt: num(r['added_at']),
    scope: r['scope'] as WatchScope,
    ...(autopilot === undefined ? {} : { autopilot }),
    extendNow: {
      usedToday: used,
      ...(used === 0 || r['oldest_use'] === null ? {} : { oldestUseAt: num(r['oldest_use']) }),
    },
    ...(typeof r['spent'] === 'string' && num(r['missing_pull']) === 0
      ? { spent30dStroops: r['spent'] }
      : {}),
    lastObservation:
      r['observed_at_ledger'] === null || r['observed_at_ledger'] === undefined
        ? null
        : {
            observedAtLedger: num(r['observed_at_ledger']),
            observedAt: num(r['observed_at']),
            scan: r['scan'],
            health: String(r['health']),
          },
  };
}

export class PgWatchlistStore implements WatchlistStore {
  constructor(private readonly sql: SqlClient) {}

  async list(userId: string, now: number): Promise<readonly WatchRecord[]> {
    // `now` is the memory store's clock. This query uses the database clock,
    // the same one that stamps pulled_at.
    void now;
    const rows = await this.sql.query(`${SELECT_ITEMS} ORDER BY w.added_at, w.contract_id`, [
      userId,
    ]);
    return rows.map(recordFromRow);
  }

  async get(
    userId: string,
    network: WatchNetwork,
    contractId: string,
    now: number,
  ): Promise<WatchRecord | undefined> {
    void now;
    const rows = await this.sql.query(`${SELECT_ITEMS} AND w.network = $2 AND w.contract_id = $3`, [
      userId,
      network,
      contractId,
    ]);
    return rows[0] === undefined ? undefined : recordFromRow(rows[0]);
  }

  /**
   * One statement. A new row is inserted; a removed row is restored with
   * `removed_at = NULL` and nothing else changed (label, scope and budget stay,
   * autopilot is already off); a live row is left untouched. The per-user cap
   * (`WATCH_ITEMS_PER_USER_MAX`, `$7`) is in the same statement: with that many
   * live items, nothing is inserted or restored and the answer is `full`, which
   * throws `WatchItemCapReached`. Re-adding a live item is never refused.
   *
   * Two concurrent adds by the same user at 49 can both pass the count (READ
   * COMMITTED) and leave 51 live rows; the cap is a guard against unbounded
   * rows, not an exact invariant. Undetermined whether that needs a lock.
   */
  async add(userId: string, item: NewWatchItem, now: number): Promise<AddOutcome> {
    const rows = await this.sql.query(
      `WITH prior AS (
  SELECT removed_at IS NOT NULL AS was_removed FROM watch_items
  WHERE user_id = $1::uuid AND network = $2 AND contract_id = $3
), live AS (
  SELECT count(*) >= $7 AS at_cap FROM watch_items WHERE user_id = $1::uuid AND removed_at IS NULL
), ins AS (
  INSERT INTO watch_items (user_id, network, contract_id, label, scope, added_at)
  SELECT $1::uuid, $2, $3, $4, $5::jsonb, to_timestamp($6)
  WHERE NOT (SELECT at_cap FROM live)
  ON CONFLICT (user_id, network, contract_id) DO UPDATE SET removed_at = NULL
    WHERE watch_items.removed_at IS NOT NULL
  RETURNING 1
)
SELECT CASE WHEN EXISTS (SELECT 1 FROM prior WHERE NOT was_removed) THEN 'existing'
  WHEN (SELECT at_cap FROM live) THEN 'full'
  WHEN NOT EXISTS (SELECT 1 FROM prior) THEN 'created'
  ELSE 'restored' END AS outcome`,
      [
        userId,
        item.network,
        item.contractId,
        item.label ?? null,
        JSON.stringify(item.scope),
        now,
        WATCH_ITEMS_PER_USER_MAX,
      ],
    );
    const outcome = rows[0]?.['outcome'];
    if (outcome === 'full') throw new WatchItemCapReached();
    if (outcome === 'created' || outcome === 'restored' || outcome === 'existing') return outcome;
    throw new Error('Unexpected answer to the watch item insert.');
  }

  /**
   * One UPDATE built from the fields present. When autopilot is turned on, the
   * WHERE clause also requires that the payer wallet is one of this user's own
   * (`wallets.user_id`): the FK alone would accept anyone's. Turning it off
   * clears the payer, so the wallet can be unlinked again, and keeps the
   * threshold and budget as stored.
   */
  async update(
    userId: string,
    network: WatchNetwork,
    contractId: string,
    patch: WatchPatch,
  ): Promise<UpdateResult> {
    const params: unknown[] = [userId, network, contractId];
    const p = (value: unknown): string => `$${params.push(value)}`;
    const set: string[] = [];
    const where = ['user_id = $1::uuid', 'network = $2', 'contract_id = $3', 'removed_at IS NULL'];
    if (patch.label !== undefined) set.push(`label = ${p(patch.label)}`);
    if (patch.scope !== undefined) set.push(`scope = ${p(JSON.stringify(patch.scope))}::jsonb`);
    const autopilot = patch.autopilot;
    if (autopilot?.enabled === true && network !== 'testnet') {
      // Fase B3: the signed link is the testnet row; a G-account is the same account on
      // mainnet. Copy this user's link to the item's network so the payer foreign key
      // (payer_network = network) has a row. Only when the testnet link counts (same rule
      // as below); a row another user holds is left alone and the UPDATE then refuses.
      await this.sql.query(
        `INSERT INTO wallets (network, account, user_id, linked_at)
         SELECT $2::text, x.account, x.user_id, x.linked_at FROM wallets x JOIN users u ON u.id = x.user_id
          WHERE x.network = 'testnet' AND x.account = $3 AND x.user_id = $1::uuid
            AND (u.reactivated_at IS NULL OR x.linked_at > u.reactivated_at)
         ON CONFLICT (network, account) DO NOTHING`,
        [userId, network, autopilot.payerWallet],
      );
    }
    if (autopilot?.enabled === true) {
      const payer = p(autopilot.payerWallet);
      set.push(
        'autopilot_enabled = true',
        'payer_network = network',
        `payer_account = ${payer}`,
        `threshold_ledgers = ${p(autopilot.thresholdLedgers)}`,
        `extend_to_ledgers = ${p(autopilot.extendToLedgers)}`,
        `budget_per_job_max = ${p(autopilot.perJobMaxStroops)}::stroops`,
        `budget_per_30d_max = ${p(autopilot.per30DaysMaxStroops)}::stroops`,
      );
      where.push(`EXISTS (${PAYER_COUNTS_AS_LINKED_SQL(payer)})`);
      // The row the foreign key will point at must be this user's own, on the item's network.
      where.push(
        `EXISTS (SELECT 1 FROM wallets y WHERE y.network = $2 AND y.account = ${payer} AND y.user_id = $1::uuid)`,
      );
    } else if (autopilot?.enabled === false) {
      set.push('autopilot_enabled = false', 'payer_network = NULL', 'payer_account = NULL');
    }
    if (set.length === 0) return 'updated'; // nothing to write; the route refuses an empty patch
    const rows = await this.sql.query(
      `UPDATE watch_items SET ${set.join(', ')} WHERE ${where.join(' AND ')} RETURNING 1 AS ok`,
      params,
    );
    if (rows.length > 0) return 'updated';
    // No row: the item is not this user's (or is removed), or the payer is not
    // this user's wallet. One more read tells them apart.
    const found = await this.sql.query(
      `SELECT 1 AS found FROM watch_items WHERE user_id = $1::uuid AND network = $2 AND contract_id = $3 AND removed_at IS NULL`,
      [userId, network, contractId],
    );
    if (found.length === 0) return 'not-found';
    // The item is the user's, so the payer failed the rule. Say which way, since
    // the user's own wallet list shows the wallet as linked in one of them.
    if (autopilot?.enabled === true) {
      const stale = await this.sql.query(
        `SELECT 1 AS found FROM wallets x WHERE x.network = 'testnet' AND x.account = $1 AND x.user_id = $2::uuid`,
        [autopilot.payerWallet, userId],
      );
      if (stale.length > 0) return 'payer-relink-required';
    }
    return 'payer-not-linked';
  }

  /** Atomic: cancel the still-queued jobs, then mark the item removed. */
  async remove(
    userId: string,
    network: WatchNetwork,
    contractId: string,
    now: number,
  ): Promise<boolean> {
    const key = [userId, network, contractId, now];
    const queries: SqlQuery[] = [
      {
        text: `UPDATE jobs SET status = 'cancelled', updated_at = to_timestamp($4)
WHERE user_id = $1::uuid AND network = $2 AND contract_id = $3 AND status = 'queued' AND pull_tx_hash IS NULL
  AND EXISTS (SELECT 1 FROM watch_items WHERE user_id = $1::uuid AND network = $2 AND contract_id = $3 AND removed_at IS NULL)`,
        params: key,
      },
      {
        text: `UPDATE watch_items SET removed_at = to_timestamp($4), autopilot_enabled = false, payer_network = NULL, payer_account = NULL
WHERE user_id = $1::uuid AND network = $2 AND contract_id = $3 AND removed_at IS NULL RETURNING 1 AS ok`,
        params: key,
      },
    ];
    const results = await this.sql.transaction(queries);
    return (results[1]?.length ?? 0) > 0;
  }
}
