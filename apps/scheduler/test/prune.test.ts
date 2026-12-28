import { describe, expect, it } from 'vitest';
import {
  PRUNE_AUTH_TABLES_SQL,
  deletedCount,
  pruneAuthTables,
  pruneCountsFromRows,
  shouldRunAuthPrune,
} from '../src/prune.js';

describe('shouldRunAuthPrune', () => {
  it('runs a manual tick at any minute', () => {
    expect(shouldRunAuthPrune('manual', undefined)).toBe(true);
    expect(shouldRunAuthPrune('manual', Date.UTC(2026, 11, 28, 14, 15, 0))).toBe(true);
  });

  it('runs a cron tick only when the UTC minute is 0', () => {
    expect(shouldRunAuthPrune('cron', Date.UTC(2026, 11, 28, 14, 0, 0))).toBe(true);
    expect(shouldRunAuthPrune('cron', Date.UTC(2026, 11, 28, 14, 15, 0))).toBe(false);
    expect(shouldRunAuthPrune('cron', Date.UTC(2026, 11, 28, 14, 30, 0))).toBe(false);
    expect(shouldRunAuthPrune('cron', Date.UTC(2026, 11, 28, 14, 45, 0))).toBe(false);
  });

  it('does not run a cron tick when scheduledTime is missing', () => {
    expect(shouldRunAuthPrune('cron', undefined)).toBe(false);
  });
});

describe('deletedCount', () => {
  it.each([
    [0, 0],
    [3, 3],
    ['0', 0],
    ['12', 12],
    [4n, 4],
  ] as const)('normalises %s to %s', (input, expected) => {
    expect(deletedCount(input)).toBe(expected);
  });

  it.each([undefined, null, -1, 1.5, '-1', '1.0', '1e2', '', {}, Number.NaN])(
    'refuses %s rather than guessing',
    (input) => {
      expect(() => deletedCount(input)).toThrow(/PRUNE_ROW_SHAPE/);
    },
  );
});

describe('pruneAuthTables', () => {
  it('calls the default-retention statement and reads both counts', async () => {
    const seen: string[] = [];
    const counts = await pruneAuthTables(async (text) => {
      seen.push(text);
      return [{ challenges_deleted: '2', counters_deleted: 3 }];
    });
    expect(seen).toEqual([PRUNE_AUTH_TABLES_SQL]);
    expect(PRUNE_AUTH_TABLES_SQL).toBe(
      'SELECT challenges_deleted, counters_deleted FROM public.prune_auth_tables()',
    );
    expect(PRUNE_AUTH_TABLES_SQL).not.toMatch(/interval/i);
    expect(counts).toEqual({ challengesDeleted: 2, countersDeleted: 3 });
  });

  it('refuses an empty result', () => {
    expect(() => pruneCountsFromRows([])).toThrow(/PRUNE_ROW_SHAPE/);
  });
});
