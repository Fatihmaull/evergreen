/**
 * Overview (components.md § "Dashboard revamp"). One `GET /watchlist` picks
 * the state: signed out, signed in with nothing watched, or the summary.
 * Then, for the summary, this browser reads the chain for rows the engine
 * has not observed yet, and the allowance of the payer (or the first linked
 * wallet) to the engine. The side panel is driven by `?c=<contractId>`.
 */
import { chainTimeoutNoteHtml, scanPending, showChainNote } from '../lib/chain-timeout-view';
import { SECONDS_PER_LEDGER } from '../../../../packages/core/src/index';
import type { NetworkName } from '../../../../packages/shared-types/src/index';
import { readAllowance, type ReadResult } from '../lib/allowance';
import { apiRequest } from '../lib/api';
import { NETWORK, networkChoice } from '../lib/network';
import { sessionProbe, watchlistAllowed } from '../lib/session-probe';
import { isValidContractId, type ScanResult } from '../lib/evergreen';
import { readSession } from '../lib/login';
import {
  factsHtml,
  listHtml,
  nextHtml,
  panelHtml,
  recentActivityHtml,
  setupStepsHtml,
  type AllowanceFact,
  type JobsFact,
} from '../lib/overview-view';
import { namesOf, readRecentJobs } from '../lib/recent-jobs';
import { mountExtendNow } from '../lib/extend-now-controller';
import { mountPanel, openIdFromUrl } from '../lib/panel-controller';
import { addOutcomeHtml, addToWatchlist } from '../lib/watchlist';
import { noWatchlistSentence, rowFor, type Row, type WatchItem } from '../lib/watchlist-view';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

let items: WatchItem[] = [];
const scans = new Map<string, ScanResult>();
let allowance: AllowanceFact = { kind: 'reading' };
let jobs: JobsFact = { kind: 'reading' };

const rows = (): Row[] => items.map((i) => rowFor(i, new Date(), scans.get(i.contractId)));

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
    renderSummary();
  },
});

const panel = mountPanel({
  rows,
  renderList: (open) => ($('ov-list').innerHTML = listHtml(rows(), open, { jobs })),
  panelHtml: (r) => panelHtml(r, 'overview', jobs),
  removed: (id) => {
    items = items.filter((i) => i.contractId !== id);
    if (items.length === 0) {
      $('ov-actions').hidden = true;
      showEmpty();
    } else renderSummary();
  },
  // Not offered on the Overview panel; Contracts has it.
  renamed: (id, label) => {
    items = items.map((i) => (i.contractId === id ? { ...i, label } : i));
    renderSummary();
  },
  autopilotOff: () => undefined,
});

function show(id: 'ov-signed-out' | 'ov-add' | 'ov-summary' | undefined): void {
  for (const s of ['ov-signed-out', 'ov-add', 'ov-summary'] as const) $(s).hidden = s !== id;
}

/** Signed in with nothing watched: the setup list sits under the Add form. */
function showEmpty(): void {
  $('ov-add-setup').innerHTML = setupStepsHtml({
    contracts: 0,
    allowance,
    autopilotOn: 0,
  });
  show('ov-add');
}

function renderSummary(): void {
  const all = rows();
  const setup = setupStepsHtml({
    contracts: all.length,
    allowance,
    autopilotOn: all.filter((r) => r.item.autopilot?.enabled === true).length,
  });
  $('ov-setup').hidden = setup === '';
  $('ov-setup').innerHTML = setup;
  $('ov-next').innerHTML = nextHtml(all);
  $('ov-facts').innerHTML = factsHtml(all, allowance, new Date(), jobs);
  $('ov-activity').innerHTML = recentActivityHtml(jobs, namesOf(items));
  $('ov-list').innerHTML = listHtml(all, openIdFromUrl(), { jobs });
  panel.render();
}

/** Browser scans for rows the engine has not observed; a timeout says so, with Try again. */
async function scanRows(paint = true): Promise<void> {
  const pending = items.filter(
    (i) => i.lastObservation === null && i.network === 'testnet' && !scans.has(i.contractId),
  );
  if (pending.length === 0) return;
  const timedOut = await scanPending(pending, scans);
  if (paint) renderSummary();
  showChainNote($('ov-next'), chainTimeoutNoteHtml(timedOut), () => void scanRows());
}

function fromRead(wallet: string, network: NetworkName, read: ReadResult): AllowanceFact {
  if (read.kind !== 'read') return { kind: 'unread' };
  const { amountStroops, liveUntilLedger, observedAtLedger } = read.raw;
  const amount = BigInt(amountStroops);
  if (amount > 0n && liveUntilLedger !== null && liveUntilLedger > observedAtLedger)
    return {
      kind: 'live',
      wallet,
      network,
      amountStroops: amount,
      liveUntilLedger,
      observedAtLedger,
    };
  return { kind: 'none', wallet, network };
}

async function load(): Promise<void> {
  // Signed out (the shared /me probe): no watchlist read, same view as its 401.
  const session = await sessionProbe();
  const outcome = !watchlistAllowed(session)
    ? ({ kind: 'error', status: 401, code: 'UNAUTHENTICATED' } as const)
    : await apiRequest<{ items?: unknown; watchNetworks?: unknown; autopilotNetworks?: unknown }>(
        '/watchlist',
        {
          method: 'GET',
        },
      ).catch(() => ({ kind: 'unavailable', reason: 'network' }) as const);
  const status = $('ov-status');
  if (outcome.kind === 'error' && outcome.code === 'UNAUTHENTICATED') {
    status.hidden = true;
    $('ov-heading').textContent = 'What expires first, read from the chain';
    show('ov-signed-out');
    return;
  }
  if (outcome.kind !== 'ok' || !Array.isArray(outcome.data?.items)) {
    // About the API, not any contract: the sentence the Contracts screen uses.
    status.innerHTML = noWatchlistSentence(outcome);
    show('ov-signed-out');
    $('ov-heading').textContent = 'What expires first, read from the chain';
    return;
  }
  status.hidden = true;
  // Offer mainnet only where this environment's API says it watches it.
  const nets = outcome.data.watchNetworks;
  $('add-network-box').hidden = !(Array.isArray(nets) && nets.includes('mainnet'));
  // "Watch only" is true only where this environment has no mainnet autopilot.
  const auto = outcome.data.autopilotNetworks;
  const mainnetOpt = $('add-network').querySelector<HTMLOptionElement>('option[value="mainnet"]');
  if (mainnetOpt)
    mainnetOpt.textContent =
      Array.isArray(auto) && auto.includes('mainnet') ? 'Mainnet' : 'Mainnet (watch only)';
  items = outcome.data.items as WatchItem[];
  if (items.length === 0) {
    showEmpty();
    return;
  }
  $('ov-actions').hidden = false;
  $('add-h').textContent = 'Add a contract';
  show('ov-summary');
  renderSummary();
  // Contracts' "Add contract" lands here with ?add=1.
  if (new URLSearchParams(location.search).has('add')) $('add-toggle').click();

  // Rows the engine has not observed yet: this browser reads their expiry.
  const scanned = scanRows(false);

  // The allowance: the payer autopilot names, on that row's own network (a
  // mainnet payer approves the mainnet engine, which a testnet read never
  // sees), mainnet first; else the first linked wallet on this build's network.
  const autoOn = items.filter(
    (i) => i.autopilot?.enabled === true && typeof i.autopilot.payerWallet === 'string',
  );
  const on = autoOn.find((i) => i.network === 'mainnet') ?? autoOn[0];
  const network: NetworkName = on?.network ?? NETWORK.name;
  const wallet =
    (on?.autopilot?.enabled === true ? on.autopilot.payerWallet : undefined) ??
    (await readSession()
      .then((s) => (s.kind === 'signed-in' ? s.me.wallets[0]?.account : undefined))
      .catch(() => undefined));
  const read =
    wallet === undefined
      ? Promise.resolve((allowance = { kind: 'no-wallet' }))
      : readAllowance(wallet, { net: networkChoice(network) })
          .catch((e: unknown) => ({ kind: 'read-failed', detail: String(e) }) as const)
          .then((r) => (allowance = fromRead(wallet, network, r)));
  const ran = readRecentJobs().then((j) => {
    jobs = j;
    renderSummary();
  });
  await Promise.all([scanned, read, ran]);
  renderSummary();
  handAllowanceToBell();
}

/** The bell's allowance reminder (notices-client.ts): only from a real read. */
function handAllowanceToBell(): void {
  const autopilotOn = items.some((i) => i.autopilot?.enabled === true);
  const a = allowance;
  const detail =
    a.kind === 'live'
      ? {
          kind: 'live',
          liveUntilLedger: a.liveUntilLedger,
          daysLeft: ((a.liveUntilLedger - a.observedAtLedger) * SECONDS_PER_LEDGER) / 86_400,
          autopilotOn,
        }
      : a.kind === 'none'
        ? { kind: 'none', wallet: a.wallet, autopilotOn }
        : undefined;
  if (detail !== undefined)
    document.dispatchEvent(new CustomEvent('evergreen:allowance', { detail }));
}

$('add-toggle').addEventListener('click', () => {
  const add = $('ov-add');
  add.hidden = !add.hidden;
  $('add-toggle').setAttribute('aria-expanded', String(!add.hidden));
  if (!add.hidden) $<HTMLInputElement>('add-id').focus();
});

$('add-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const id = $<HTMLInputElement>('add-id').value.trim();
  const label = $<HTMLInputElement>('add-label').value.trim();
  const network: NetworkName =
    !$('add-network-box').hidden && $<HTMLSelectElement>('add-network').value === 'mainnet'
      ? 'mainnet'
      : 'testnet';
  const out = $('add-result');
  if (!isValidContractId(id)) {
    out.innerHTML = `<p class="note">That is not a contract ID. A contract ID starts with C and is 56 characters.</p>`;
    return;
  }
  const button = $<HTMLButtonElement>('add-button');
  button.disabled = true;
  out.innerHTML = '<p class="note">Asking the Evergreen API…</p>';
  void addToWatchlist({
    network,
    contractId: id,
    scope: { noDataKeys: true },
    ...(label === '' ? {} : { label }),
  })
    .catch(() => ({ kind: 'unavailable', reason: 'network' }) as const)
    .then((o) => {
      button.disabled = false;
      out.innerHTML = addOutcomeHtml(o, id);
      if (o.kind === 'added' || o.kind === 'already-present') {
        // Reload the summary from the API so the new row is the API's, not ours.
        location.assign(`/dashboard/?c=${encodeURIComponent(id)}`);
      }
    });
});

void load();
