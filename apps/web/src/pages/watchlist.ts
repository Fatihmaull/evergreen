/**
 * Contracts (`/dashboard/contracts/`). One `GET /watchlist`, this browser's
 * chain read for rows the engine has not observed yet, filters in the URL
 * (`?state=`), and the shared side panel (`?c=`). Remove and Turn off live in
 * the panel (`panel-controller.ts`); turning on goes to /dashboard/allowance/, where
 * the wallet signs (components.md § A).
 */
import { chainTimeoutNoteHtml, scanPending, showChainNote } from '../lib/chain-timeout-view';
import { apiRequest } from '../lib/api';
import { signedOutHtml } from '../lib/signed-out';
import { sessionProbe, watchlistAllowed } from '../lib/session-probe';
import type { ScanResult } from '../lib/evergreen';
import { formatCount } from '../lib/format';
import {
  filtersHtml,
  listHtml,
  matchesFilter,
  panelHtml,
  type JobsFact,
  type StateFilter,
} from '../lib/overview-view';
import { readRecentJobs } from '../lib/recent-jobs';
import { mountExtendNow } from '../lib/extend-now-controller';
import { mountPanel, openIdFromUrl } from '../lib/panel-controller';
import { noWatchlistSentence, rowFor, type Row, type WatchItem } from '../lib/watchlist-view';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

let items: WatchItem[] = [];
const scans = new Map<string, ScanResult>();
let jobs: JobsFact = { kind: 'reading' };
const FILTERS: readonly StateFilter[] = ['all', 'at-risk', 'undetermined', 'archived'];

const rows = (): Row[] => items.map((i) => rowFor(i, new Date(), scans.get(i.contractId)));
const filter = (): StateFilter => {
  const f = new URLSearchParams(location.search).get('state');
  return FILTERS.includes(f as StateFilter) ? (f as StateFilter) : 'all';
};
const visible = (): Row[] => {
  const q = $<HTMLInputElement>('cl-q').value;
  return rows().filter((r) => matchesFilter(r, filter(), q));
};

function renderList(open = openIdFromUrl()): void {
  const shown = visible();
  $('cl-list').innerHTML =
    shown.length === 0
      ? '<p class="note">No contract matches this filter.</p>'
      : listHtml(shown, open, { limit: Infinity, wide: true, jobs });
  $('cl-count').textContent =
    `${formatCount(items.length)} ${items.length === 1 ? 'contract' : 'contracts'}. Ordered by what needs attention first.`;
}

function render(): void {
  $('cl-filters').innerHTML = filtersHtml(rows(), filter());
  renderList();
  panel.render();
}

const bumpUsed = (id: string): void => {
  items = items.map((i) =>
    i.contractId === id && i.extendNow
      ? {
          ...i,
          extendNow: {
            ...i.extendNow,
            usedToday: i.extendNow.usedToday + 1,
            resetsAt: new Date(Date.now() + 86_400_000).toISOString(),
          },
        }
      : i,
  );
};

mountExtendNow({
  rows,
  queued: (id) => {
    bumpUsed(id);
    render();
  },
});

const panel = mountPanel({
  rows,
  renderList,
  panelHtml: (r) => panelHtml(r, 'contracts', jobs),
  removed: (id) => {
    items = items.filter((i) => i.contractId !== id);
    render();
  },
  renamed: (id, label) => {
    items = items.map((i) => (i.contractId === id ? { ...i, label } : i));
    render();
  },
  autopilotOff: (id) => {
    items = items.map((i) => (i.contractId === id ? { ...i, autopilot: { enabled: false } } : i));
    render();
  },
});

$('cl-filters').addEventListener('click', (ev) => {
  const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a[data-filter]');
  if (a === null) return;
  ev.preventDefault();
  const url = new URL(location.href);
  const f = a.dataset.filter as StateFilter;
  if (f === 'all') url.searchParams.delete('state');
  else url.searchParams.set('state', f);
  history.replaceState(null, '', url);
  render();
});
$('cl-q').addEventListener('input', () => renderList());

async function load(): Promise<void> {
  // Signed out (the shared /me probe): no watchlist read, same view as its 401.
  const session = await sessionProbe();
  const outcome = !watchlistAllowed(session)
    ? ({ kind: 'error', status: 401, code: 'UNAUTHENTICATED' } as const)
    : await apiRequest<{ items?: unknown }>('/watchlist', { method: 'GET' }).catch(
        () => ({ kind: 'unavailable', reason: 'network' }) as const,
      );
  const status = $('cl-status');
  if (outcome.kind === 'error' && outcome.code === 'UNAUTHENTICATED') {
    status.innerHTML = signedOutHtml('contracts');
    return;
  }
  if (outcome.kind !== 'ok' || !Array.isArray(outcome.data?.items)) {
    status.innerHTML = noWatchlistSentence(outcome);
    return;
  }
  items = outcome.data.items as WatchItem[];
  if (items.length === 0) {
    status.innerHTML = 'Nothing watched yet. <a href="/dashboard/">Add your first contract</a>.';
    return;
  }
  status.hidden = true;
  $('cl-body').hidden = false;
  render();
  void readRecentJobs().then((j) => {
    jobs = j;
    renderList();
    panel.render();
  });
  await scanRows();
}

/** Browser scans for rows the engine has not observed; a timeout says so, with Try again. */
async function scanRows(): Promise<void> {
  const pending = items.filter(
    (i) => i.lastObservation === null && i.network === 'testnet' && !scans.has(i.contractId),
  );
  const timedOut = await scanPending(pending, scans);
  if (scans.size > 0) render();
  showChainNote($('cl-list'), chainTimeoutNoteHtml(timedOut), () => void scanRows());
}

void load();
