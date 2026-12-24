/**
 * The bell (fatih, 2026-12-02). Loaded by every dashboard page, after
 * `chrome.js`, as its own bundle so `chrome.js` keeps its "no core" promise.
 *
 * Where it sits: the right end of the top bar, the place GitHub, Vercel,
 * Stripe and Linear-style dashboards put it, so it is found without looking.
 * On a phone the top bar stays, so the bell stays in the same place. Signed
 * out, there is no bell: nothing is read, and an empty bell would read as
 * "nothing wrong".
 *
 * - A red dot while any notice is unread. The accessible name carries the
 *   count ("Notifications, 2 unread").
 * - Opening the panel marks what it shows as read; the new ones keep their
 *   highlight until it closes. Escape, a click outside and the bell close it,
 *   and focus goes back to the bell.
 * - Read marks are per browser (localStorage) until the API has a feed.
 */
import { apiRequest } from './lib/api';
import type { ApiJob } from './lib/activity-view';
import {
  allowanceNotice,
  bellLabel,
  noticesFrom,
  noticesPanelHtml,
  sortNotices,
  unreadCount,
  type Notice,
  type NoticesState,
} from './lib/notices';
import type { WatchItem } from './lib/watchlist-view';

const READ_KEY = 'evergreen.notices.read';
const READ_CAP = 300;

function loadRead(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(READ_KEY) ?? '[]') as unknown;
    return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveRead(ids: Set<string>): void {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...ids].slice(-READ_CAP)));
  } catch {
    // Private mode: the dot comes back next load. Nothing else depends on it.
  }
}

const BELL_SVG =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M12 3a6 6 0 0 0-6 6v3.6L4.3 16a.7.7 0 0 0 .6 1h14.2a.7.7 0 0 0 .6-1L18 12.6V9a6 6 0 0 0-6-6Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.8 19.5a2.3 2.3 0 0 0 4.4 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

let state: NoticesState = { kind: 'reading' };
let extra: Notice[] = [];
let read = loadRead();
let fresh = new Set<string>();

const all = (): readonly Notice[] =>
  state.kind === 'read' ? sortNotices([...extra, ...state.notices]) : extra;

function mount(): { bell: HTMLButtonElement; panel: HTMLElement } | undefined {
  const bar = document.querySelector<HTMLElement>('.statusbar');
  if (!bar) return undefined;
  const wrap = document.createElement('div');
  wrap.className = 'notices';
  wrap.innerHTML = `<button type="button" class="bell" aria-haspopup="dialog" aria-expanded="false" aria-controls="notices-panel" aria-label="Notifications">${BELL_SVG}<span class="bell-dot" hidden></span></button>
    <div class="notices-panel" id="notices-panel" role="dialog" aria-labelledby="notices-title" hidden></div>`;
  bar.appendChild(wrap);
  return {
    bell: wrap.querySelector<HTMLButtonElement>('.bell')!,
    panel: wrap.querySelector<HTMLElement>('.notices-panel')!,
  };
}

function paint(ui: { bell: HTMLButtonElement; panel: HTMLElement }): void {
  const list = all();
  const unread = unreadCount(list, read);
  ui.bell.querySelector<HTMLElement>('.bell-dot')!.hidden = unread === 0;
  ui.bell.setAttribute('aria-label', bellLabel(unread));
  if (!ui.panel.hidden) {
    const shown: NoticesState =
      state.kind === 'read'
        ? { kind: 'read', notices: list }
        : extra.length > 0
          ? { kind: 'read', notices: extra }
          : state;
    ui.panel.innerHTML = noticesPanelHtml(shown, fresh);
  }
}

function wire(ui: { bell: HTMLButtonElement; panel: HTMLElement }): void {
  const close = (focusBell: boolean): void => {
    if (ui.panel.hidden) return;
    ui.panel.hidden = true;
    ui.bell.setAttribute('aria-expanded', 'false');
    fresh = new Set();
    if (focusBell) ui.bell.focus();
  };
  const open = (): void => {
    const list = all();
    fresh = new Set(list.filter((n) => !read.has(n.id)).map((n) => n.id));
    for (const n of list) read.add(n.id);
    saveRead(read);
    ui.panel.hidden = false;
    ui.bell.setAttribute('aria-expanded', 'true');
    paint(ui);
  };
  ui.bell.addEventListener('click', () => (ui.panel.hidden ? open() : close(false)));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') close(true);
  });
  document.addEventListener('click', (ev) => {
    const t = ev.target as Node | null;
    if (t && !ui.panel.contains(t) && !ui.bell.contains(t)) close(false);
  });
}

let ui: { bell: HTMLButtonElement; panel: HTMLElement } | undefined;

// A page that read the allowance hands it over (Overview). Listened to from the
// start: the page may finish its read before this script's own reads.
document.addEventListener('evergreen:allowance', (ev) => {
  const d = (ev as CustomEvent).detail as Parameters<typeof allowanceNotice>[0] & {
    autopilotOn: boolean;
  };
  const n = allowanceNotice(d, d.autopilotOn);
  extra = n === undefined ? [] : [n];
  if (ui) paint(ui);
});

async function load(): Promise<void> {
  // Signed out (or no API): no bell, and nothing else is asked. `/me` first so
  // a signed-out page sends only `/me`, never `/watchlist` or `/jobs` (QA).
  const me = await apiRequest<unknown>('/me', { method: 'GET' }).catch(() => undefined);
  if (me?.kind === 'error' && me.code === 'UNAUTHENTICATED') return;
  const [watch, jobs] = await Promise.all([
    apiRequest<{ items?: unknown }>('/watchlist', { method: 'GET' }).catch(() => undefined),
    apiRequest<{ items?: unknown }>('/jobs?limit=100', { method: 'GET' }).catch(() => undefined),
  ]);
  // Signed out (or no API): no bell at all.
  if (watch?.kind === 'error' && watch.code === 'UNAUTHENTICATED') return;
  ui = mount();
  if (!ui) return;
  wire(ui);
  if (
    watch?.kind !== 'ok' ||
    !Array.isArray(watch.data?.items) ||
    jobs?.kind !== 'ok' ||
    !Array.isArray(jobs.data?.items)
  )
    state = { kind: 'unread' };
  else
    state = {
      kind: 'read',
      notices: noticesFrom(watch.data.items as WatchItem[], jobs.data.items as ApiJob[]),
    };
  read = loadRead();
  paint(ui);
}

if (document.body.classList.contains('app')) void load();
