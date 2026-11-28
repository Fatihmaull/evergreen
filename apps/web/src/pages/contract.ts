/**
 * One contract, deep-linked as /dashboard/contract/?c=<id>.
 * Overview and Contracts link here. The side panel on those pages stays a
 * quick look; this page is the gathered view.
 */
import { apiRequest } from '../lib/api';
import { bigChartHtml } from '../lib/decay-view';
import { scanOne, type ScanResult } from '../lib/evergreen';
import { mountExtendNow } from '../lib/extend-now-controller';
import { panelHtml, type JobsFact } from '../lib/overview-view';
import { mountPanel } from '../lib/panel-controller';
import { rememberedScan, rememberScan } from '../lib/scan-share';
import { readRecentJobs } from '../lib/recent-jobs';
import { signedOutDemoHtml } from '../lib/signed-out-demo';
import { rowFor, type Row, type WatchItem } from '../lib/watchlist-view';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

document.body.classList.add('contract-hub');

let items: WatchItem[] = [];
const scans = new Map<string, ScanResult>();
let jobs: JobsFact = { kind: 'reading' };
const rows = (): Row[] => items.map((i) => rowFor(i, new Date(), scans.get(i.contractId)));
const openId = (): string | undefined => new URLSearchParams(location.search).get('c') ?? undefined;

document.addEventListener(
  'click',
  (ev) => {
    const t = ev.target;
    if (!(t instanceof Element) || t.closest('[data-panel-close]') === null) return;
    ev.stopImmediatePropagation();
    location.assign('/dashboard/watchlist/');
  },
  true,
);

const panel = mountPanel({
  rows,
  renderList: () => undefined,
  panelHtml: (r) => panelHtml(r, 'contracts', jobs),
  removed: (id) => {
    items = items.filter((i) => i.contractId !== id);
    location.assign('/dashboard/watchlist/');
  },
  renamed: (id, label) => {
    items = items.map((i) => (i.contractId === id ? { ...i, label } : i));
    panel.render();
  },
  autopilotOff: (id) => {
    items = items.map((i) =>
      i.contractId === id && i.autopilot
        ? { ...i, autopilot: { ...i.autopilot, enabled: false } }
        : i,
    );
    panel.render();
  },
});

mountExtendNow({
  rows,
  queued: () => panel.render(),
});

function drawChart(): void {
  const id = openId();
  const row = id === undefined ? undefined : rows().find((r) => r.item.contractId === id);
  const chart = $('ct-chart');
  if (row === undefined) {
    chart.hidden = true;
    return;
  }
  $('ct-heading').textContent = row.item.label ?? 'Contract';
  chart.innerHTML = bigChartHtml(row);
  chart.hidden = false;
}

async function load(): Promise<void> {
  const id = openId();
  const status = $('ct-status');
  if (id === undefined || id === '') {
    status.innerHTML =
      'Choose a contract from <a href="/dashboard/watchlist/">Contracts</a> or <a href="/dashboard/">Overview</a>.';
    return;
  }
  const outcome = await apiRequest<{ items?: unknown }>('/watchlist', { method: 'GET' }).catch(
    () => ({ kind: 'unavailable', reason: 'network' }) as const,
  );
  if (outcome.kind === 'error' && outcome.code === 'UNAUTHENTICATED') {
    status.innerHTML = signedOutDemoHtml('this contract');
    return;
  }
  if (outcome.kind !== 'ok' || !Array.isArray(outcome.data?.items)) {
    status.textContent =
      'The Evergreen API did not answer, so this contract is not shown. This says nothing about it.';
    return;
  }
  const found = (outcome.data.items as WatchItem[]).find((i) => i.contractId === id);
  if (found === undefined) {
    status.innerHTML = `That contract is not on your watchlist. <a href="/dashboard/watchlist/">Contracts</a>`;
    return;
  }
  items = [found];
  const shared = rememberedScan(id);
  if (shared !== undefined) scans.set(id, shared);
  status.hidden = true;
  panel.render();
  drawChart();
  const ran = readRecentJobs().then((j) => {
    jobs = j;
    panel.render();
  });
  if (found.lastObservation === null && found.network === 'testnet') {
    await scanOne(id, 'dataKeys' in found.scope ? (found.scope.dataKeys as readonly string[]) : [])
      .then((s) => {
        scans.set(id, s);
        rememberScan(id, s);
      })
      .catch(() => undefined);
  }
  await ran;
  panel.render();
  drawChart();
}

void load();
