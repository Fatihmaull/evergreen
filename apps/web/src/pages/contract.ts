/**
 * One contract, deep-linked as /dashboard/contract/?c=<id> (Rakha, #697).
 * The side panels on Overview and Contracts stay the quick look and link
 * here with "Open page →". Rename, Remove and Turn off reuse the panel
 * controller on this page's body; Extend now reuses its controller.
 */
import { apiRequest } from '../lib/api';
import { contractPageHtml } from '../lib/contract-view';
import { scanOne, type ScanResult } from '../lib/evergreen';
import { mountExtendNow } from '../lib/extend-now-controller';
import type { JobsFact } from '../lib/overview-view';
import { mountPanel, openIdFromUrl } from '../lib/panel-controller';
import { readRecentJobs } from '../lib/recent-jobs';
import { signedOutHtml } from '../lib/signed-out';
import { noWatchlistSentence, rowFor, type Row, type WatchItem } from '../lib/watchlist-view';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

let items: WatchItem[] = [];
const scans = new Map<string, ScanResult>();
let jobs: JobsFact = { kind: 'reading' };
const rows = (): Row[] => items.map((i) => rowFor(i, new Date(), scans.get(i.contractId)));

const page = mountPanel(
  {
    rows,
    renderList: () => undefined,
    panelHtml: (r) => contractPageHtml(r, jobs),
    removed: () => location.assign('/dashboard/contracts/'),
    renamed: (id, label) => {
      items = items.map((i) => (i.contractId === id ? { ...i, label } : i));
      draw();
    },
    autopilotOff: (id) => {
      items = items.map((i) =>
        i.contractId === id && i.autopilot
          ? { ...i, autopilot: { ...i.autopilot, enabled: false } }
          : i,
      );
      draw();
    },
  },
  { elementId: 'ct-body', asPanel: false },
);

mountExtendNow({
  rows,
  queued: (id) => {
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
    draw();
  },
});

function draw(): void {
  page.render();
  const item = items[0];
  if (item !== undefined) document.title = `${item.label ?? 'Contract'} — Evergreen`;
}

async function load(): Promise<void> {
  const id = openIdFromUrl();
  const status = $('ct-status');
  if (id === undefined || id === '') {
    status.innerHTML =
      'No contract chosen. Open one from <a href="/dashboard/contracts/">Contracts</a>.';
    return;
  }
  const outcome = await apiRequest<{ items?: unknown }>('/watchlist', { method: 'GET' }).catch(
    () => ({ kind: 'unavailable', reason: 'network' }) as const,
  );
  if (outcome.kind === 'error' && outcome.code === 'UNAUTHENTICATED') {
    status.innerHTML = signedOutHtml('contract');
    return;
  }
  if (outcome.kind !== 'ok' || !Array.isArray(outcome.data?.items)) {
    status.innerHTML = noWatchlistSentence(outcome);
    return;
  }
  const found = (outcome.data.items as WatchItem[]).find((i) => i.contractId === id);
  if (found === undefined) {
    status.innerHTML =
      'That contract is not on your watchlist. <a href="/dashboard/contracts/">Contracts</a>';
    return;
  }
  items = [found];
  status.hidden = true;
  draw();
  const ran = readRecentJobs().then((j) => {
    jobs = j;
    draw();
  });
  if (found.lastObservation === null && found.network === 'testnet') {
    await scanOne(id, 'dataKeys' in found.scope ? (found.scope.dataKeys as readonly string[]) : [])
      .then((s) => void scans.set(id, s))
      .catch(() => undefined);
    draw();
  }
  await ran;
}

void load();
