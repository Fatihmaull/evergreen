/**
 * Watchtower (`/dashboard/watchtower/`). Shows the committed mainnet read
 * first, labelled with its ledger, then one live read of all the contracts
 * together (one scan, so shared code shows across them). Filters and the view
 * live in the URL (`?f=`, `?view=`); the open contract in `?c=`, as on
 * Contracts. Read-only: nothing here signs or submits.
 */
import snapshot from '../../data/watchtower.json';
import { WATCHTOWER_CONTRACTS } from '../../../../packages/core/src/index';
import { isChainTimeout, scanMany, type ScanResult } from '../lib/evergreen';
import { esc, formatCount, stamp } from '../lib/format';
import { networkChoice } from '../lib/network';
import { focusPanel } from '../lib/panel-focus';
import { addOutcomeHtml, addToWatchlist } from '../lib/watchlist';
import {
  filtersHtml,
  longestOf,
  matches,
  panelHtml,
  parseFilter,
  parseView,
  protocolCardsHtml,
  rowsFromScan,
  statsHtml,
  tableHtml,
  viewSwitchHtml,
  type WtRow,
} from '../lib/watchtower-view';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const MAINNET = networkChoice('mainnet');

let rows: WtRow[] = [];
let source: { kind: 'snapshot'; at: string } | { kind: 'live'; at: Date } = {
  kind: 'snapshot',
  at: snapshot.capturedAt,
};

const params = () => new URLSearchParams(location.search);
const openId = (): string | undefined => params().get('c') ?? undefined;

function setParam(name: string, value: string | undefined): void {
  const url = new URL(location.href);
  if (value === undefined) url.searchParams.delete(name);
  else url.searchParams.set(name, value);
  history.replaceState(null, '', url);
}

function renderList(): void {
  const now = new Date();
  const f = parseFilter(params().get('f'));
  const view = parseView(params().get('view'));
  const shown = rows.filter((r) => matches(r, f, now));
  $('wt-filters').innerHTML = filtersHtml(rows, f, now);
  $('wt-views').innerHTML = viewSwitchHtml(view);
  $('wt-list').innerHTML =
    shown.length === 0
      ? '<p class="note">No contract matches this filter.</p>'
      : view === 'protocol'
        ? protocolCardsHtml(shown, openId(), now)
        : tableHtml(shown, openId(), now);
}

function renderPanel(): void {
  const panel = $('side-panel');
  const id = openId();
  const row = id === undefined ? undefined : rows.find((r) => r.contract.id === id);
  if (row === undefined) {
    panel.hidden = true;
    panel.innerHTML = '';
    document.body.classList.remove('panel-open');
    return;
  }
  panel.innerHTML = panelHtml(row, new Date(), longestOf(rows));
  panel.setAttribute('aria-label', row.contract.name);
  panel.hidden = false;
  document.body.classList.add('panel-open');
}

function render(): void {
  $('wt-stats').innerHTML = statsHtml(rows);
  renderList();
  renderPanel();
}

function setOpen(id: string | undefined): void {
  setParam('c', id);
  renderList();
  renderPanel();
  if (id !== undefined) focusPanel($('side-panel'));
}

function readLine(note: string): void {
  const at =
    source.kind === 'live'
      ? `Read live from mainnet by this browser on ${esc(stamp(source.at.toISOString()))}`
      : `Showing the read committed on ${esc(stamp(source.at))}, ledger <span class="mono">${esc(
          formatCount(Math.max(0, ...rows.map((r) => r.observedAtLedger ?? 0))),
        )}</span>`;
  $('wt-read').innerHTML =
    `${at}. ${formatCount(WATCHTOWER_CONTRACTS.length)} contracts, IDs from each protocol's own deployment page. ${note}`;
}

async function readLive(): Promise<void> {
  readLine('Reading mainnet now…');
  try {
    const result = await scanMany(
      WATCHTOWER_CONTRACTS.map((c) => c.id),
      MAINNET,
      { noDataKeys: true },
    );
    rows = rowsFromScan(result);
    source = { kind: 'live', at: new Date() };
    render();
    readLine('');
  } catch (error) {
    const why = isChainTimeout(error)
      ? 'Mainnet did not answer in time'
      : `The live read failed: ${esc((error as Error).message)}`;
    readLine(
      `${why}, so the figures above are that committed read. <button type="button" class="linkish" data-wt-retry>Try again</button>`,
    );
  }
}

document.addEventListener('click', (ev) => {
  const t = ev.target;
  if (!(t instanceof HTMLElement)) return;
  if (t.closest('[data-panel-close]')) return setOpen(undefined);
  const view = t.closest<HTMLAnchorElement>('a[data-wt-view]');
  if (view !== null) {
    ev.preventDefault();
    setParam('view', view.dataset.wtView === 'protocol' ? 'protocol' : undefined);
    return renderList();
  }
  const filter = t.closest<HTMLAnchorElement>('a[data-wt-filter]');
  if (filter !== null) {
    ev.preventDefault();
    setParam('f', filter.dataset.wtFilter === 'all' ? undefined : filter.dataset.wtFilter);
    return renderList();
  }
  if (t.closest('[data-wt-retry]')) return void readLive();
  const add = t.closest<HTMLButtonElement>('button[data-wt-add]');
  if (add !== null && !add.disabled) {
    const id = add.dataset.wtAdd ?? '';
    const out = $('side-panel').querySelector<HTMLElement>('[data-wt-add-result]');
    add.disabled = true;
    add.textContent = 'Adding…';
    const label = WATCHTOWER_CONTRACTS.find((c) => c.id === id)?.name;
    void addToWatchlist({
      network: 'mainnet',
      contractId: id,
      scope: { noDataKeys: true },
      ...(label === undefined ? {} : { label }),
    })
      .catch(() => ({ kind: 'unavailable', reason: 'network' }) as const)
      .then((o) => {
        if (out) out.innerHTML = addOutcomeHtml(o, id, 0);
        add.disabled = false;
        add.textContent = 'Add to my watchlist';
      });
    return;
  }
  const opener = t.closest<HTMLElement>('[data-open]');
  if (opener !== null && t.closest('a') === null) {
    const id = opener.dataset.open ?? '';
    setOpen(openId() === id ? undefined : id);
  }
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && openId() !== undefined) return setOpen(undefined);
  const t = ev.target;
  if ((ev.key === 'Enter' || ev.key === ' ') && t instanceof HTMLElement && t.dataset.open) {
    ev.preventDefault();
    setOpen(openId() === t.dataset.open ? undefined : t.dataset.open);
  }
});

rows = rowsFromScan(snapshot.result as unknown as ScanResult);
$('wt-status').hidden = true;
$('wt-body').hidden = false;
render();
void readLive();
