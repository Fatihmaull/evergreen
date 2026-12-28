/**
 * Hourly prune of expired wallet challenges and old auth rate-limit counters (#421).
 *
 * The scheduler calls `public.prune_auth_tables()` with no argument, so the function's
 * default retention of one day applies. `eg_scheduler` has EXECUTE on that function and
 * no grant on the auth tables themselves (migration 0014). This is a write, so it must
 * not go through `readOnlyQuery`.
 */

/** The statement the tick runs. No argument: the SQL default is `interval '1 day'`. */
export const PRUNE_AUTH_TABLES_SQL =
  'SELECT challenges_deleted, counters_deleted FROM public.prune_auth_tables()';

export interface PruneCounts {
  readonly challengesDeleted: number;
  readonly countersDeleted: number;
}

export type PruneQuery = (text: string) => Promise<readonly Record<string, unknown>[]>;

/**
 * Cron ticks run every 15 minutes; a prune every tick buys nothing against the 1-day
 * floor. Manual `POST /tick` always prunes.
 */
export function shouldRunAuthPrune(
  trigger: 'cron' | 'manual',
  scheduledTime: number | undefined,
): boolean {
  if (trigger === 'manual') return true;
  if (typeof scheduledTime !== 'number' || !Number.isFinite(scheduledTime)) return false;
  return new Date(scheduledTime).getUTCMinutes() === 0;
}

/**
 * PGlite and Neon can return a `bigint` as a string, a number, or a bigint. Counts that
 * are not a non-negative safe integer are refused rather than logged as a guess.
 */
export function deletedCount(value: unknown): number {
  if (typeof value === 'bigint') {
    if (value < 0n || value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('PRUNE_ROW_SHAPE');
    return Number(value);
  }
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('PRUNE_ROW_SHAPE');
    return value;
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const n = Number(value);
    if (!Number.isSafeInteger(n)) throw new Error('PRUNE_ROW_SHAPE');
    return n;
  }
  throw new Error('PRUNE_ROW_SHAPE');
}

export function pruneCountsFromRows(rows: readonly Record<string, unknown>[]): PruneCounts {
  const row = rows[0];
  if (row === undefined) throw new Error('PRUNE_ROW_SHAPE');
  return {
    challengesDeleted: deletedCount(row['challenges_deleted']),
    countersDeleted: deletedCount(row['counters_deleted']),
  };
}

/** Runs the prune statement and returns the two counts. Database errors propagate. */
export async function pruneAuthTables(query: PruneQuery): Promise<PruneCounts> {
  return pruneCountsFromRows(await query(PRUNE_AUTH_TABLES_SQL));
}
