/**
 * TTL decay (`/dashboard/decay/`). One `GET /watchlist`; this browser reads
 * the chain for rows the engine has not observed yet, as Overview does. The
 * charted row is `?c=` (else the one needing attention first).
 */
import { chainTimeoutNoteHtml, scanPending, showChainNote } from '../lib/chain-timeout-view';
import { apiRequest } from '../lib/api';
import { signedOutHtml } from '../lib/signed-out';
import { bigChartHtml, selectedRow, stripsHtml } from '../lib/decay-view';
import type { ScanResult } from '../lib/evergreen';
import { noWatchlistSentence, rowFor, type Row, type WatchItem } from '../lib/watchlist-view';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

let items: WatchItem[] = [];
const scans = new Map<string, ScanResult>();
const rows = (): Row[] => items.map((i) => rowFor(i, new Date(), scans.get(i.contractId)));
const openId = (): string | undefined => new URLSearchParams(location.search).get('c') ?? undefined;

function render(): void {
  const all = rows();
  const sel = selectedRow(all, openId());
  if (sel === undefined) return;
  $('td-chart').innerHTML = bigChartHtml(sel);
  $('td-chart').hidden = false;
  $('td-strips').innerHTML = stripsHtml(all, sel.item.contractId);
  $('td-all').hidden = false;
}

function select(id: string): void {
  const url = new URL(location.href);
  url.searchParams.set('c', id);
  history.replaceState(null, '', url);
  render();
}

async function load(): Promise<void> {
  const outcome = await apiRequest<{ items?: unknown }>('/watchlist', { method: 'GET' }).catch(
    () => ({ kind: 'unavailable', reason: 'network' }) as const,
  );
  const status = $('td-status');
  if (outcome.kind === 'error' && outcome.code === 'UNAUTHENTICATED') {
    status.innerHTML = signedOutHtml('contracts charted by time left');
    return;
  }
  if (outcome.kind !== 'ok' || !Array.isArray(outcome.data?.items)) {
    status.innerHTML = noWatchlistSentence(outcome);
    return;
  }
  items = (outcome.data.items as WatchItem[]).filter((i) => i.network === 'testnet');
  if (items.length === 0) {
    status.innerHTML =
      'Nothing watched yet. <a href="/dashboard/?add=1">Add a contract</a> to chart how its TTL runs down.';
    return;
  }
  status.hidden = true;
  render();
  await scanRows();
}

/** Browser scans for rows the engine has not observed; a timeout says so, with Try again. */
async function scanRows(): Promise<void> {
  const pending = items.filter((i) => i.lastObservation === null && !scans.has(i.contractId));
  if (pending.length === 0) return;
  const timedOut = await scanPending(pending, scans);
  render();
  showChainNote($('td-chart'), chainTimeoutNoteHtml(timedOut), () => void scanRows());
}

document.addEventListener('click', (ev) => {
  const t = ev.target;
  if (!(t instanceof Element)) return;
  const row = t.closest<HTMLElement>('li[data-open]');
  if (row !== null && t.closest('a') === null) select(row.dataset.open ?? '');
});

document.addEventListener('keydown', (ev) => {
  const t = ev.target;
  if (
    (ev.key === 'Enter' || ev.key === ' ') &&
    t instanceof HTMLElement &&
    t.matches('li[data-open]')
  ) {
    ev.preventDefault();
    select(t.dataset.open ?? '');
  }
});

void load();
