/**
 * The bell (fatih, 2026-12-02), keyed like the refusal email (CEF, #713).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { ApiJob } from '../src/lib/activity-view';
import {
  allowanceNotice,
  bellLabel,
  noticesFrom,
  noticesPanelHtml,
  refusalEpisode,
  unreadCount,
} from '../src/lib/notices';
import type { WatchItem } from '../src/lib/watchlist-view';
import { A, B, item } from './fixtures/watchlist-example';

const PAYER = 'GAHVRI6PCPCZ4EFXDHGVGZGZUSCXFQDQZME7XULLRI6FIYD3DIVFHLD3';
const NOW = new Date('2026-12-02T02:00:00Z');

const on = (id = A): WatchItem =>
  item(id, {
    label: 'testing v1',
    autopilot: {
      enabled: true,
      payerWallet: PAYER,
      thresholdLedgers: 3_100_000,
      extendToLedgers: 3_110_000,
      budget: { perJobMaxStroops: '500000', per30DaysMaxStroops: '5000000' },
    } as WatchItem['autopilot'],
  });

let n = 0;
function job(
  at: string,
  status: ApiJob['status'],
  extra: Partial<ApiJob> & { reason?: string } = {},
): ApiJob {
  const { reason, ...rest } = extra;
  return {
    id: `j${++n}`,
    contractId: A,
    kind: 'autopilot',
    payerWallet: PAYER,
    createdAt: at,
    status,
    steps:
      reason === undefined ? {} : { preflight: { at, ok: false, reason, rentStroops: '546636' } },
    ...rest,
  };
}

describe('notices from jobs', () => {
  test('🔴 a paused episode is ONE notice, keyed refusal:<contract>:<reason>:<anchor>', () => {
    const ok = job('2026-12-01T03:00:00Z', 'extended');
    const r1 = job('2026-12-01T18:30:00Z', 'preflight-failed', { reason: 'budget' });
    const r2 = job('2026-12-01T19:30:00Z', 'preflight-failed', { reason: 'budget' });
    const r3 = job('2026-12-02T01:30:00Z', 'preflight-failed', { reason: 'budget' });
    const list = noticesFrom([on()], [r3, r2, r1, ok], NOW);
    const paused = list.filter((x) => x.kind === 'preflight_failed');
    expect(paused).toHaveLength(1);
    expect(paused[0]!.id).toBe(`refusal:${A}:budget:${ok.id}`);
    // Time of the episode's first refusal, not the latest retry.
    expect(paused[0]!.at).toBe(r1.createdAt);
    expect(paused[0]!.title).toBe('Autopilot paused: testing v1');
    expect(paused[0]!.body).toContain('671,636');
    expect(paused[0]!.body).not.toContain('<a');
    expect(paused[0]!.href).toBe(`/dashboard/contract/?c=${A}`);
  });
  test('🔴 no job before the refusals: anchor "none"; a new reason is a new episode', () => {
    const a = job('2026-12-01T17:00:00Z', 'preflight-failed', { reason: 'allowance-short' });
    const b = job('2026-12-01T18:30:00Z', 'preflight-failed', { reason: 'budget' });
    expect(refusalEpisode([a], A, 'allowance-short')!.eventId).toBe(
      `refusal:${A}:allowance-short:none`,
    );
    expect(refusalEpisode([b, a], A, 'budget')!.eventId).toBe(`refusal:${A}:budget:${a.id}`);
  });
  test('🔴 allowance-short is allowance_missing, as the email (CEF)', () => {
    const a = job('2026-12-01T17:00:00Z', 'preflight-failed', { reason: 'allowance-short' });
    expect(noticesFrom([on()], [a], NOW)[0]!.kind).toBe('allowance_missing');
    const c = job('2026-12-01T17:00:00Z', 'preflight-failed', { reason: 'balance-short' });
    expect(noticesFrom([on()], [c], NOW)[0]!.kind).toBe('preflight_failed');
  });
  test('🔴 success and failure, with links to the job', () => {
    const ok = job('2026-12-01T03:00:00Z', 'extended', {
      steps: { extendTx: { txHash: 'h', rentChargedStroops: '312000' } },
    });
    const bad = job('2026-12-01T04:00:00Z', 'refunded', { contractId: B });
    const list = noticesFrom([on(), on(B)], [bad, ok], NOW);
    expect(list.map((x) => x.kind)).toEqual(['extend_failed_refund', 'extend_succeeded']);
    expect(list[1]!.body).toContain('Rent 312,000 stroops');
    expect(list[0]!.body).toContain('fee included, went back');
    expect(list[0]!.href).toBe(`/dashboard/activity/?j=${bad.id}`);
  });
  test('🔴 an engine-side refusal says nothing was pulled, only while it is the latest', () => {
    const e = job('2026-12-01T05:00:00Z', 'preflight-failed', { reason: 'simulation-failed' });
    expect(noticesFrom([on()], [e], NOW)[0]!.kind).toBe('autopilot_not_run');
    const later = job('2026-12-01T06:00:00Z', 'extended');
    expect(noticesFrom([on()], [later, e], NOW).map((x) => x.kind)).toEqual(['extend_succeeded']);
  });
  test('older than 14 days is not a notice', () => {
    expect(noticesFrom([on()], [job('2026-11-01T00:00:00Z', 'extended')], NOW)).toEqual([]);
  });
});

describe('allowance reminders', () => {
  test('🔴 one notice per 30/7/1-day mark', () => {
    const at = (d: number) =>
      allowanceNotice({ kind: 'live', liveUntilLedger: 9_000_000, daysLeft: d }, true, NOW);
    expect(at(45)).toBeUndefined();
    expect(at(20)!.id).toBe('allowance-expiring:9000000:30');
    expect(at(5)!.id).toBe('allowance-expiring:9000000:7');
    expect(at(0.5)!.title).toBe('Allowance ends in under a day');
  });
  test('🔴 missing only matters while autopilot is on', () => {
    expect(allowanceNotice({ kind: 'none', wallet: PAYER }, false, NOW)).toBeUndefined();
    expect(allowanceNotice({ kind: 'none', wallet: PAYER }, true, NOW)!.kind).toBe(
      'allowance_missing',
    );
  });
});

describe('the bell and its panel', () => {
  const list = noticesFrom(
    [on()],
    [job('2026-12-01T18:30:00Z', 'preflight-failed', { reason: 'budget' })],
    NOW,
  );
  test('🔴 unread count and the accessible name', () => {
    expect(unreadCount(list, new Set())).toBe(1);
    expect(unreadCount(list, new Set([list[0]!.id]))).toBe(0);
    expect(bellLabel(2)).toBe('Notifications, 2 unread');
    expect(bellLabel(0)).toBe('Notifications');
  });
  test('🔴 unread API is "not available", never an empty all-clear', () => {
    const html = noticesPanelHtml({ kind: 'unread' }, new Set());
    expect(html).toContain('Not available');
    expect(html).not.toContain('Nothing yet');
  });
  test('new items are marked for screen readers too', () => {
    const html = noticesPanelHtml({ kind: 'read', notices: list }, new Set([list[0]!.id]), NOW);
    expect(html).toContain('is-new');
    expect(html).toContain('(new)');
    expect(html).toContain('kept in this browser');
  });
  test('🔴 every dashboard page loads the bell after chrome.js', () => {
    const src = readFileSync(new URL('../src/chrome.mjs', import.meta.url), 'utf8');
    // Both are deferred classic scripts (head.mjs `scriptTag`), so they run in this order.
    expect(src).toMatch(
      /scriptTag\('\/assets\/chrome\.js'\)\}\s*\$\{scriptTag\('\/assets\/notices\.js'\)\}/,
    );
  });
});
