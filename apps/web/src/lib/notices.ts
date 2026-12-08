/**
 * The dashboard's notification center (fatih, 2026-12-02): a bell in the top
 * bar with a red dot while something is unread, and a short list under it.
 *
 * v1 is derived in the browser from what the API already serves
 * (`GET /watchlist`, `GET /jobs?limit=100`), plus the allowance fact a page
 * that read it hands over. There is no notification API yet. Each notice
 * carries the alert kind of the email for the same event (`ALERT_SPECS`,
 * apps/api/src/alerts/policy.ts), so the email and the notice name one event.
 *
 * Honesty rules held here:
 * - Nothing read means no notices, never "all clear". The panel says what was
 *   not read.
 * - A paused autopilot is one notice per episode (keyed on its first refused
 *   job), not one per hourly retry.
 * - Read state lives in this browser only, and the panel says so.
 */
import type { ApiJob } from './activity-view';
import {
  PAUSE_REASON_TEXT,
  autopilotPause,
  pauseFixHtml,
  type PauseReason,
} from './autopilot-paused';
import { esc, formatCount, short } from './format';
import type { WatchItem } from './watchlist-view';

export type NoticeKind =
  | 'preflight_failed'
  | 'autopilot_not_run'
  | 'extend_succeeded'
  | 'extend_failed_refund'
  | 'allowance_expiring'
  | 'allowance_missing';

export type NoticeTone = 'warn' | 'bad' | 'ok';

export interface Notice {
  /** Stable across reloads: read state is kept by id. */
  readonly id: string;
  readonly kind: NoticeKind;
  readonly tone: NoticeTone;
  /** ISO time the event happened. */
  readonly at: string;
  readonly title: string;
  /** Escaped HTML, no links (the title is the link). */
  readonly body: string;
  readonly href: string;
}

/** How far back finished jobs become notices. */
export const NOTICE_DAYS = 14;
export const NOTICE_LIMIT = 30;

const DAY_MS = 86_400_000;
const USER_SIDE: ReadonlySet<string> = new Set(['budget', 'allowance-short', 'balance-short']);

const contractHref = (id: string): string => `/dashboard/contract/?c=${encodeURIComponent(id)}`;
const jobHref = (id: string): string => `/dashboard/activity/?j=${encodeURIComponent(id)}`;
/**
 * The fix line without its links. The input is our own escaped HTML, so any
 * `<` left after the tags are gone is escaped too: nothing can rebuild a tag.
 */
const stripTags = (html: string): string => html.replace(/<[^>]*>/g, '').replace(/</g, '&lt;');

/**
 * The episode the latest refusal belongs to, keyed as the refusal email is
 * (CEF, #713): `refusal:<contractId>:<reason>:<anchor>`, where anchor is the
 * id of the pair's last autopilot job that was not refused for this reason,
 * or `none`. `first` is the episode's first refused job, for its time. A job
 * list cut at 100 can miss the anchor; the key then says `none` until the
 * older job is in view, which can only show one episode twice, never hide one.
 */
export function refusalEpisode(
  jobs: readonly ApiJob[],
  contractId: string,
  reason: string,
): { readonly eventId: string; readonly first: ApiJob } | undefined {
  const mine = jobs
    .filter((j) => j.kind === 'autopilot' && j.contractId === contractId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (mine.length === 0) return undefined;
  let first = mine[0]!;
  let anchor = 'none';
  for (const j of mine) {
    if (j.status !== 'preflight-failed' || j.steps.preflight?.reason !== reason) {
      anchor = j.id;
      break;
    }
    first = j;
  }
  return { eventId: `refusal:${contractId}:${reason}:${anchor}`, first };
}

/** The email kind of a user-side refusal (CEF, 2 Dec): allowance-short is allowance_missing. */
export const refusalKind = (reason: PauseReason): NoticeKind =>
  reason === 'allowance-short' ? 'allowance_missing' : 'preflight_failed';

/** Notices from the watchlist and the jobs, newest first. */
export function noticesFrom(
  items: readonly WatchItem[],
  jobs: readonly ApiJob[],
  now = new Date(),
): Notice[] {
  const byId = new Map(items.map((i) => [i.contractId, i]));
  const name = (id: string): string => byId.get(id)?.label ?? short(id, 4, 4);
  const out: Notice[] = [];
  const read = { kind: 'read', jobs, complete: true } as const;

  for (const item of items) {
    const p = autopilotPause(item, read);
    if (p !== undefined) {
      const ep = refusalEpisode(jobs, item.contractId, p.reason)!;
      const first = ep.first;
      const payer = item.autopilot.enabled === true ? item.autopilot.payerWallet : undefined;
      out.push({
        id: ep.eventId,
        kind: refusalKind(p.reason),
        tone: 'warn',
        at: first.createdAt,
        title: `Autopilot paused: ${name(item.contractId)}`,
        body: `${esc(capital(PAUSE_REASON_TEXT[p.reason as PauseReason]))}. ${stripTags(
          pauseFixHtml(p, item.contractId, payer),
        )}`,
        href: contractHref(item.contractId),
      });
    }
  }

  const since = now.getTime() - NOTICE_DAYS * DAY_MS;
  const latestAuto = new Map<string, ApiJob>();
  for (const j of jobs)
    if (j.kind === 'autopilot') {
      const seen = latestAuto.get(j.contractId);
      if (seen === undefined || Date.parse(j.createdAt) > Date.parse(seen.createdAt))
        latestAuto.set(j.contractId, j);
    }

  for (const j of jobs) {
    if (Date.parse(j.createdAt) < since) continue;
    const who = name(j.contractId);
    const what = j.kind === 'autopilot' ? 'Autopilot extend' : 'Extend now';
    if (j.status === 'extended') {
      const rent = j.steps.extendTx?.rentChargedStroops;
      out.push({
        id: `job:${j.id}`,
        kind: 'extend_succeeded',
        tone: 'ok',
        at: j.createdAt,
        title: `Extended: ${who}`,
        body: `${what} succeeded.${
          typeof rent === 'string' && /^\d+$/.test(rent)
            ? ` Rent ${esc(formatCount(BigInt(rent)))} stroops.`
            : ''
        }`,
        href: jobHref(j.id),
      });
    } else if (j.status === 'refunded' || j.status === 'failed') {
      out.push({
        id: `job:${j.id}`,
        kind: 'extend_failed_refund',
        tone: 'bad',
        at: j.createdAt,
        title: `Extend failed: ${who}`,
        body:
          j.status === 'refunded'
            ? `${what} failed. The whole pull, fee included, went back.`
            : `${what} failed. Open it in Activity for what happened.`,
        href: jobHref(j.id),
      });
    } else if (
      j.status === 'preflight-failed' &&
      j.kind === 'autopilot' &&
      latestAuto.get(j.contractId) === j &&
      !USER_SIDE.has(j.steps.preflight?.reason ?? '')
    ) {
      // Engine-side: nothing for the user to fix, and nothing was pulled.
      out.push({
        id: `job:${j.id}`,
        kind: 'autopilot_not_run',
        tone: 'warn',
        at: j.createdAt,
        title: `Autopilot could not run: ${who}`,
        body: `Evergreen's own check stopped it${
          j.steps.preflight?.reason ? ` (${esc(j.steps.preflight.reason)})` : ''
        }. Nothing was pulled. It tries again on the next tick.`,
        href: jobHref(j.id),
      });
    }
  }
  return sortNotices(out).slice(0, NOTICE_LIMIT);
}

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const sortNotices = (list: readonly Notice[]): Notice[] =>
  [...list].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

/** Reminder marks before an allowance's expiry, in days (plan §3.3). */
const MARKS = [1, 7, 30] as const;

/**
 * The allowance notice, from a read a page already made: expiring at the
 * 30/7/1-day marks, or missing while some autopilot is on. One id per mark,
 * so each reminder is unread once.
 */
export function allowanceNotice(
  fact:
    | { readonly kind: 'live'; readonly liveUntilLedger: number; readonly daysLeft: number }
    | { readonly kind: 'none'; readonly wallet: string },
  autopilotOn: boolean,
  now = new Date(),
): Notice | undefined {
  if (fact.kind === 'none') {
    if (!autopilotOn) return undefined;
    return {
      id: `allowance-missing:${fact.wallet}`,
      kind: 'allowance_missing',
      tone: 'bad',
      at: now.toISOString(),
      title: 'No allowance for autopilot',
      body: `Wallet ${esc(short(fact.wallet, 4, 4))} has no live allowance, so autopilot cannot pay. Approve one.`,
      href: '/dashboard/allowance/',
    };
  }
  const mark = MARKS.find((m) => fact.daysLeft <= m);
  if (mark === undefined) return undefined;
  const days = Math.max(0, Math.floor(fact.daysLeft));
  return {
    id: `allowance-expiring:${fact.liveUntilLedger}:${mark}`,
    kind: 'allowance_expiring',
    tone: 'warn',
    at: now.toISOString(),
    title: `Allowance ends in ${days === 0 ? 'under a day' : `about ${days} ${days === 1 ? 'day' : 'days'}`}`,
    body: `It is live until ledger ${esc(formatCount(fact.liveUntilLedger))}. Re-approve before then, or autopilot stops.`,
    href: '/dashboard/allowance/',
  };
}

export function ago(iso: string, now = new Date()): string {
  const s = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 1000));
  if (!Number.isFinite(s)) return '';
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86_400)} d ago`;
}

export const unreadCount = (list: readonly Notice[], read: ReadonlySet<string>): number =>
  list.filter((n) => !read.has(n.id)).length;

export type NoticesState =
  | { readonly kind: 'reading' }
  | { readonly kind: 'unread' }
  | { readonly kind: 'read'; readonly notices: readonly Notice[] };

/** The panel's list. `fresh` ids keep their highlight while the panel is open. */
export function noticesPanelHtml(
  state: NoticesState,
  fresh: ReadonlySet<string>,
  now = new Date(),
): string {
  const head = `<div class="notices-head"><p class="notices-title" id="notices-title">Notifications</p><a class="small" href="/dashboard/alerts/">Email alerts</a></div>`;
  const foot = `<p class="notices-foot small muted">Read marks are kept in this browser. <a href="/dashboard/activity/">All activity</a></p>`;
  if (state.kind === 'reading') return `${head}<p class="note notices-empty">reading…</p>`;
  if (state.kind === 'unread')
    return `${head}<p class="note notices-empty unavailable">Not available right now: the Evergreen API did not answer.</p>${foot}`;
  if (state.notices.length === 0)
    return `${head}<p class="note notices-empty">Nothing yet. Autopilot runs, refusals and allowance reminders show here.</p>${foot}`;
  return `${head}<ul class="notices-list">${state.notices
    .map(
      (n) => `<li class="notice tone-${n.tone}${fresh.has(n.id) ? ' is-new' : ''}">
        <span class="notice-dot" aria-hidden="true"></span>
        <div><a class="notice-title" href="${esc(n.href)}">${esc(n.title)}</a>${
          fresh.has(n.id) ? '<span class="skip"> (new)</span>' : ''
        }<p class="notice-body">${n.body}</p><p class="notice-when">${esc(ago(n.at, now))}</p></div>
      </li>`,
    )
    .join('')}</ul>${foot}`;
}

/** The bell's accessible name, with the count when there is one. */
export const bellLabel = (unread: number): string =>
  unread === 0 ? 'Notifications' : `Notifications, ${unread} unread`;
