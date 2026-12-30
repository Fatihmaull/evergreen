/**
 * /dashboard/allowance/ in the browser: connect, read, size, review, approve, read back,
 * turn autopilot on, revoke (PH2-E3-05, components.md § "B, C, D").
 *
 * The cap is prefilled from the watchlist (components.md § "B, C, D"): the
 * contracts this wallet can pay for, `?for=` first and checked, each with its
 * rent for one extend simulated in this browser. Typed rent is the fallback,
 * under "Enter rent by hand".
 *
 * Imports `wallet-money.ts` (through the approve and revoke modules), so this is
 * not a login page and must never be flagged as one (`LOGIN_FORBIDDEN`).
 * Nothing is stored: no browser storage of any kind.
 *
 * Approve stays disabled while the spender or the retry margin is unset (any
 * non-testnet build), and until a linked wallet is connected and read. Every
 * reason is printed. A disabled control here is the feature,
 * built, and not configured.
 *
 * Turn on autopilot (step D) appears only after the chain reads back exactly
 * what was signed, or reads a live allowance at least the cap. Both need the
 * spender, which only a testnet build has.
 */
import { esc, short } from '../lib/format';
import { apiRequest } from '../lib/api';
import { sessionProbe } from '../lib/session-probe';
import { engineSpenderOn, readAllowance, type ReadResult } from '../lib/allowance';
import { networkChoice } from '../lib/network';
import {
  NO_ROWS_PROMPT,
  addedRow,
  capContracts,
  capRows,
  capRowsHtml,
  groupDigits,
  manualRentStroops,
  promptHtml,
  rowRentStroops,
  parseLedgers,
  rowRentHtml,
  rowUsable,
  settingsProblem,
  type CapRow,
} from '../lib/allowance-candidates';
import {
  isValidContractId,
  quoteRent,
  scanOne,
  verifiedServer,
  type ScanResult,
} from '../lib/evergreen';
import { readSession } from '../lib/login';
import { readRecentJobs } from '../lib/recent-jobs';
import { signedOutHtml } from '../lib/signed-out';
import type { WatchItem } from '../lib/watchlist-view';
import { createApprover } from '../lib/allowance-approve';
import {
  allowanceFactsHtml,
  allowanceNextHtml,
  type AllowanceSummary,
} from '../lib/allowance-summary';
import {
  maxLiveUntilLedger,
  retryMarginFor,
  parseHostedActions,
  refusalForApprove,
  type CapEstimate,
} from '../lib/allowance-cap';
import {
  autopilotOnOutcomeHtml,
  autopilotRowsHtml,
  budgetProblem,
  coverageSentence,
  defaultBudget,
  lastPullByContract,
  perJobEstimateText,
  liveCovers,
  budgetFigure,
  budgetFloorStroops,
  BUDGET_HEADROOM_PERCENT,
  STALE_SETTINGS_TEXT,
  costWarningHtml,
  capLastsHtml,
  staleSettingsProblem,
  stepExtends,
  capLiveHtml,
  per30Short,
  spentHtml,
  capWithHeadroom,
  budgetLowHtml,
  parseBudgetXlm,
  per30CoverageText,
  xlmValue,
  readBack,
  readBackHtml,
  signBlockHtml,
  submittedHtml,
  reviewPanelHtml,
  standingLineHtml,
  type AutopilotRow,
} from '../lib/allowance-review';
import { createRevoker } from '../lib/allowance-revoke';
import { turnAutopilotOn } from '../lib/autopilot-on';
import { readAllowanceHistory } from '../lib/allowance-status';
import {
  SPENDER_UNSET_TEXT,
  approveOutcomeHtml,
  capHtml,
  reminderHtml,
  revokeOutcomeHtml,
} from '../lib/allowance-view';
import { createWallet, isWalletFailure } from '../lib/wallet';
import { freighterPort } from '../lib/wallet-freighter';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/*
 * Testnet or Mainnet (fase B3d). The choice is `?network=`, read once: a
 * switch is a navigation, so nothing below ever holds two networks. Mainnet
 * is offered, and usable, only where the API lists it in `autopilotNetworks`;
 * until that answer, and wherever it says no, a mainnet page signs nothing.
 */
const NET_NAME: 'testnet' | 'mainnet' =
  new URLSearchParams(window.location.search).get('network') === 'mainnet' ? 'mainnet' : 'testnet';
const NET = networkChoice(NET_NAME);
const MAINNET = NET_NAME === 'mainnet';
/** This deployment's engine on the chosen network; undefined where it has none (e.g. production mainnet). */
const ENGINE_SPENDER = engineSpenderOn(NET);
const ALLOWANCE_RETRY_MARGIN_STROOPS = retryMarginFor(NET_NAME);
/** Mainnet waits for the API to say it accepts mainnet autopilot. Testnet never waits. */
let networkOpen = !MAINNET;

const wallet = createWallet(freighterPort(), { network: NET });
/** Shown once the network has accepted a transaction and the page is waiting for its ledger. */
const sentHtml = (what: string, hash: string) =>
  `<p class="muted">The network accepted the ${what} (transaction <span class="mono">${esc(
    short(hash),
  )}</span>). Waiting for it to be included; if it is not, this page says so within about five minutes and lets you sign again.</p>`;
const revoker = createRevoker({
  wallet,
  net: NET,
  onSent: (hash) => ($('revoke-result').innerHTML = sentHtml('revoke', hash)),
});
const approver = createApprover({
  wallet,
  net: NET,
  onSent: (hash) => ($('approve-result').innerHTML = sentHtml('approve', hash)),
});
let account: string | undefined;

/*
 * The wizard (Rakha, #697): 1. Wallet, 2. Set a limit, 3. Review and turn on.
 * A tab is disabled until the step before it is done: a connected wallet for
 * step 2, a chosen contract for step 3. Going back is always allowed.
 */
let wizardUnlocked = 0;

function limitReady(): boolean {
  return document.querySelector('#cap-rows input[data-cap-row]:checked') !== null;
}

function showWizard(step: number): void {
  const n = Math.min(wizardUnlocked, 2, Math.max(0, step));
  document.querySelectorAll<HTMLElement>('[data-wizard-step]').forEach((el) => {
    el.hidden = el.dataset.wizardStep !== String(n);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-wizard]').forEach((tab) => {
    const index = Number(tab.dataset.wizard);
    tab.classList.toggle('active', index === n);
    tab.setAttribute('aria-selected', String(index === n));
    tab.disabled = index > wizardUnlocked;
  });
}

/** Unlocks `step` when the step before it is done, then shows it. */
function goWizard(step: number): void {
  if (step > wizardUnlocked) {
    if (step >= 1 && account === undefined) return showWizard(wizardUnlocked);
    if (step >= 2 && !limitReady()) {
      wizardUnlocked = Math.max(wizardUnlocked, 1);
      showWizard(1);
      $('cap-rows').querySelector<HTMLElement>('input[data-cap-row]:not([disabled])')?.focus();
      return;
    }
    wizardUnlocked = Math.min(2, step);
  }
  showWizard(step);
}

document.addEventListener('click', (ev) => {
  const t = ev.target;
  if (!(t instanceof Element)) return;
  const go = t.closest<HTMLElement>('[data-wizard], [data-wizard-go]');
  if (go === null) return;
  goWizard(Number(go.dataset.wizard ?? go.dataset.wizardGo));
});
let observedAtLedger: number | undefined;
let currentAmountStroops: string | undefined;
let cap: CapEstimate | undefined;
let rows: CapRow[] = [];
let lastRead: ReadResult | undefined;
/** What the last approve asked for, kept so the read-back can compare. */
let signed: { amountStroops: bigint; liveUntilLedger: number } | undefined;
let readBackMatched = false;
/** Read-back retries while the RPC node is behind the approve's ledger. */
const READ_BACK_RETRIES = 6;
const READ_BACK_WAIT_MS = 3_000;
/** Whether the connected wallet is one of the account's linked wallets. */
let linked = false;
let autopilotRows: { row: AutopilotRow; contractId: string; capIndex: number }[] = [];
/** The latest real pull per contract, for the per-job default (CEF, 2 Dec). Empty until read. */
let lastPulls = new Map<string, bigint>();
const forContract = new URLSearchParams(window.location.search).get('for') ?? undefined;

function liveUntilFor(observed: number): number {
  return maxLiveUntilLedger(observed);
}

function syncRevokeButton(): void {
  $<HTMLButtonElement>('revoke-button').disabled =
    account === undefined || !revoker.available || !networkOpen;
}

function syncApproveButton(): void {
  const amount = cap?.amountStroops;
  const expiry = observedAtLedger === undefined ? undefined : liveUntilFor(observedAtLedger);
  const refusal = refusalForApprove({
    spender: ENGINE_SPENDER,
    amountStroops: amount,
    liveUntilLedger: expiry ?? 0,
    observedAtLedger: observedAtLedger ?? 0,
  });
  $<HTMLButtonElement>('approve-button').disabled =
    account === undefined ||
    !linked ||
    !approver.available ||
    refusal !== undefined ||
    !networkOpen;
}

function showWhyApproveIsOff(): void {
  // Directly under the button: the first thing missing and its fix (DES spec D).
  $('approve-disclosure').innerHTML = signBlockHtml({
    spenderSet: ENGINE_SPENDER !== undefined,
    marginSet: ALLOWANCE_RETRY_MARGIN_STROOPS !== undefined,
    connected: account !== undefined,
    read: observedAtLedger !== undefined,
    linked,
    capNamed: cap?.amountStroops !== undefined,
    simulating: rows.some((r) => r.checked && r.rent.kind === 'simulating'),
  });
}

/** The review panel and, under it, every reason the sign button is off. */
function showReview(): void {
  $('review').innerHTML = reviewPanelHtml({
    cap,
    currentAmountStroops,
    liveUntilLedger: observedAtLedger === undefined ? undefined : liveUntilFor(observedAtLedger),
    observedAtLedger,
    spender: ENGINE_SPENDER,
  });
  showWhyApproveIsOff();
}

if (ENGINE_SPENDER === undefined) {
  $('revoke-result').innerHTML = `<p class="small muted">${esc(SPENDER_UNSET_TEXT)}</p>`;
}
showReview();

$('connect-button').addEventListener('click', async () => {
  if (!networkOpen) {
    $('wallet-result').innerHTML =
      '<p class="small">Mainnet allowances are not open here. Use Testnet, or wait until mainnet autopilot opens on this site.</p>';
    return;
  }
  const connected = await wallet.connect();
  if (isWalletFailure(connected)) {
    $('wallet-result').innerHTML = revokeOutcomeHtml(connected, NET_NAME);
    return;
  }
  // The wallet must be on the chosen network's passphrase (testnet, or mainnet for Mainnet).
  const net = await wallet.assertTestnet();
  if (net !== true) {
    $('wallet-result').innerHTML = revokeOutcomeHtml(net, NET_NAME);
    return;
  }
  account = connected.account;
  $('wallet-result').innerHTML = `<p class="small">Connected <span class="mono" title="${esc(
    account,
  )}">${esc(short(account))}</span>.</p>`;
  void loadCapRows(account);
  goWizard(1);
  await readStanding(account);
});

/** The standing line and the reminders, from one chain read and the history route. */
async function readStanding(from: string): Promise<void> {
  $('standing').innerHTML = standingLineHtml({ kind: 'reading' });
  const read = await readAllowance(from, { net: NET });
  lastRead = read;
  if (read.kind === 'read') {
    observedAtLedger = read.raw.observedAtLedger;
    currentAmountStroops = read.raw.amountStroops;
    $('reminders').innerHTML =
      read.raw.liveUntilLedger === null
        ? reminderHtml(undefined)
        : reminderHtml({
            liveUntilLedger: read.raw.liveUntilLedger,
            observedAtLedger: read.raw.observedAtLedger,
          });
  } else {
    observedAtLedger = undefined;
    currentAmountStroops = undefined;
    $('reminders').innerHTML = reminderHtml(undefined);
  }
  showSummary(from, read);
  // The history only tells a zero apart; a spender-unset read needs none. The
  // history route is testnet's: on mainnet a zero stays "none or undetermined".
  const history = read.kind === 'read' && !MAINNET ? await readAllowanceHistory(from) : undefined;
  $('standing').innerHTML = standingLineHtml({
    kind: 'read',
    read,
    ...(history === undefined ? {} : { history }),
  });
  syncRevokeButton();
  syncApproveButton();
  refreshAllRows();
  showReview();
  syncAutopilotStep();
}

/**
 * The watchlist rows this wallet can pay for, then one rent simulation per row.
 * Signed out, or a wallet that is not linked, lists nothing and says why: an
 * allowance from an unlinked wallet is one autopilot cannot name as payer.
 */
async function loadCapRows(connected: string): Promise<void> {
  const out = $('cap-rows');
  out.innerHTML = '<p class="small muted">Asking the Evergreen API…</p>';
  // Signed out (one shared /me probe): no watchlist read at all.
  const probed = await sessionProbe();
  linked = false;
  if (probed.state === 'out') {
    rows = rows.filter((r) => r.added === true);
    out.innerHTML = promptHtml(
      'Sign in to list the contracts on your watchlist.',
      '<a class="pill" href="/login/">Sign in</a>',
    );
    estimate();
    return;
  }
  const [session, listed, ran] = await Promise.all([
    readSession().catch(() => undefined),
    apiRequest<{ items?: unknown }>('/watchlist', { method: 'GET' }).catch(() => undefined),
    readRecentJobs(),
  ]);
  lastPulls = ran.kind === 'read' ? lastPullByContract(ran.jobs) : new Map();
  if (session?.kind !== 'signed-in') {
    rows = rows.filter((r) => r.added === true);
    out.innerHTML = promptHtml(
      'Sign in to list the contracts on your watchlist.',
      '<a class="pill" href="/login/">Sign in</a>',
    );
    estimate();
    return;
  }
  if (!session.me.wallets.some((w) => w.account === connected)) {
    rows = rows.filter((r) => r.added === true);
    const why =
      'This wallet is not linked to your account, so autopilot cannot name it as payer. Link it on <a href="/login/">the Sign in page</a>.';
    // Step 1 stops here: an allowance from an unlinked wallet is one nothing can use.
    $('wallet-result').insertAdjacentHTML('beforeend', `<p class="small">${why}</p>`);
    out.innerHTML = promptHtml(
      'This wallet is not linked to your account, so autopilot cannot name it as payer.',
      '<a class="pill" href="/login/">Link it on Sign in</a>',
    );
    estimate();
    return;
  }
  linked = true;
  if (listed === undefined || listed.kind !== 'ok' || !Array.isArray(listed.data?.items)) {
    rows = rows.filter((r) => r.added === true);
    out.innerHTML = promptHtml(
      'Your watchlist could not be read.',
      '<button type="button" data-retry>Try again</button>',
    );
    estimate();
    return;
  }
  const watched = capRows(listed.data.items as WatchItem[], connected, forContract, NET_NAME);
  rows = [...watched, ...rows.filter((r) => r.added === true)];
  drawRows();
  // A wallet with nothing to pay for goes straight to adding one by ID (spec B, E).
  if (watched.length === 0) $<HTMLDetailsElement>('add-by-id').open = true;
  await Promise.all(rows.map((r, index) => (r.rent.kind === 'ok' ? undefined : simulate(index))));
}

function extendsToCover(): bigint | undefined {
  return parseHostedActions($<HTMLInputElement>('hosted-actions').value);
}

/**
 * Redraw one row's rent cell and box in place. The inputs are left alone, so
 * a value being typed elsewhere keeps its text and focus.
 */
function refreshRow(index: number): void {
  const row = rows[index];
  const tr = $('cap-rows').querySelector<HTMLElement>(`tr[data-cap-index="${index}"]`);
  if (row === undefined || tr === null) return;
  const cell = tr.querySelector<HTMLElement>('[data-cap-rent]');
  const ends = observedAtLedger === undefined ? undefined : liveUntilFor(observedAtLedger);
  if (cell !== null)
    cell.innerHTML = rowRentHtml(
      row,
      coverageSentence(row, extendsToCover(), ends),
      costWarningHtml(
        rowRentStroops(row),
        ALLOWANCE_RETRY_MARGIN_STROOPS,
        currentAmountStroops === undefined ? undefined : BigInt(currentAmountStroops),
      ),
    );
  const box = tr.querySelector<HTMLInputElement>('input[data-cap-row]');
  if (box !== null) {
    const usable = rowUsable(row);
    box.disabled = !usable;
    box.checked = usable && row.checked;
  }
}

/** The whole table. Only on load, add and remove: typing never redraws it. */
function drawRows(): void {
  const watched = rows.some((r) => r.added !== true);
  $('cap-rows').innerHTML = `${watched || !linked ? '' : NO_ROWS_PROMPT}${
    rows.length === 0 ? '' : capRowsHtml(rows)
  }`;
  refreshAllRows();
}

function refreshAllRows(): void {
  rows.forEach((_, index) => refreshRow(index));
}

/** One scan per contract, kept, so changing Extend to re-prices without re-reading. */
const scans = new Map<string, Promise<ScanResult>>();

async function simulate(index: number): Promise<void> {
  const row = rows[index];
  if (row === undefined) return;
  const extendTo = row.extendToLedgers;
  if (settingsProblem(row) !== undefined || extendTo === undefined) {
    refreshRow(index);
    estimate();
    return;
  }
  rows[index] = { ...row, rent: { kind: 'simulating' } };
  const id = row.item.contractId;
  refreshRow(index);
  // At once, not after the read: step D must not keep the old Extend to while the
  // new one is priced. A blur's change and the click on Turn on land in one tick,
  // and the click used to send the stale row (CEF, 28 Nov: 5,000,000 saved, 3,110,000 shown).
  estimate();
  let rent: CapRow['rent'];
  try {
    if (!scans.has(id)) {
      const keys = 'dataKeys' in row.item.scope ? row.item.scope.dataKeys : [];
      scans.set(id, scanOne(id, keys, NET));
    }
    const quote = await quoteRent(await scans.get(id)!, extendTo, NET);
    rent =
      quote.excluded.length > 0
        ? { kind: 'partial', excluded: quote.excluded.length }
        : { kind: 'ok', stroops: BigInt(quote.totalRentStroops), atLedger: quote.pricedAtLedger };
  } catch {
    scans.delete(id);
    rent = { kind: 'failed' };
  }
  // A newer Extend to may have been typed while this one was pricing.
  // Or the row was removed, moving another into this index.
  if (rows[index]?.extendToLedgers !== extendTo || rows[index]?.item.contractId !== id) return;
  rows[index] = { ...rows[index]!, rent };
  refreshRow(index);
  estimate();
}

/** Runs on every change. Updating is not motion: the numbers replace. */
function estimate(): void {
  const result = $('estimate-result');
  const actions = extendsToCover();
  if (actions === undefined) {
    cap = undefined;
    result.innerHTML =
      '<p class="small">Enter how many extends this cap should cover, as a whole number above zero.</p>';
    afterEstimate();
    return;
  }
  const contracts = capContracts(rows, actions);
  if (contracts.length === 0) {
    cap = undefined;
    result.innerHTML = promptHtml('Choose or add at least one contract to see the cap.');
    afterEstimate();
    return;
  }
  cap = capWithHeadroom(contracts, ALLOWANCE_RETRY_MARGIN_STROOPS);
  // The rent lines below are the simulated rent plus headroom, so they read higher than the rows.
  result.innerHTML = `${capHtml(cap)}<p class="small muted">Rent below includes ${BUDGET_HEADROOM_PERCENT}% headroom on the simulated rent in the rows above.</p>`;
  afterEstimate();
}

/**
 * After a successful approve the result takes the button's place (spec §
 * "After signing"). The button and its help come back only for a new
 * approve: a cap that is not the one just signed.
 */
function syncSignControls(): void {
  const done = signed !== undefined && cap?.amountStroops === signed.amountStroops;
  $('sign-row').hidden = done;
  $('sign-help').hidden = done;
}

/** Beside the stepper: the cap in XLM at display size, exact, stroops under it (spec F). */
function showCapLive(): void {
  $('cap-live').innerHTML = capLiveHtml(
    cap,
    capLastsHtml(
      rows.filter((r) => r.checked && rowUsable(r)),
      extendsToCover(),
    ),
  );
}

function afterEstimate(): void {
  showCapLive();
  syncApproveButton();
  syncSignControls();
  showReview();
  syncAutopilotStep();
}

$('cap-rows').addEventListener('change', (ev) => {
  const field = ev.target;
  if (!(field instanceof HTMLInputElement)) return;
  if (field.dataset.capRow !== undefined) {
    const index = Number(field.dataset.capRow);
    const row = rows[index];
    if (row === undefined) return;
    rows[index] = { ...row, checked: field.checked };
    estimate();
    return;
  }
  if (field.dataset.capThreshold !== undefined) {
    const index = Number(field.dataset.capThreshold);
    const row = rows[index];
    if (row === undefined) return;
    rows[index] = { ...row, thresholdLedgers: parseLedgers(field.value) };
    // Act below does not change the rent of one extend, only whether the row is usable.
    refreshRow(index);
    estimate();
    return;
  }
  if (field.dataset.capExtendTo !== undefined) {
    const index = Number(field.dataset.capExtendTo);
    const row = rows[index];
    if (row === undefined) return;
    rows[index] = { ...row, extendToLedgers: parseLedgers(field.value) };
    void simulate(index);
    return;
  }
  // Leaving the typed rent of an added row: show its error, if any.
  if (field.dataset.capManual !== undefined) {
    const index = rows.findIndex((r) => r.item.contractId === field.dataset.capManual);
    if (index >= 0) refreshRow(index);
  }
});

/** Typing a fallback rent: grouped as typed, the box and the cap follow; the cell stays. */
$('cap-rows').addEventListener('input', (ev) => {
  const field = ev.target;
  if (!(field instanceof HTMLInputElement) || field.dataset.capManual === undefined) return;
  const index = rows.findIndex((r) => r.item.contractId === field.dataset.capManual);
  const row = rows[index];
  if (row === undefined) return;
  const grouped = groupDigits(field.value);
  if (grouped !== field.value) field.value = grouped;
  rows[index] = { ...row, manualText: field.value };
  const box = field.closest('tr')?.querySelector<HTMLInputElement>('input[data-cap-row]');
  if (box) {
    box.disabled = manualRentStroops(rows[index]!) === undefined;
    box.checked = !box.disabled && rows[index]!.checked;
  }
  estimate();
});

$('cap-rows').addEventListener('click', (ev) => {
  const t = ev.target;
  if (!(t instanceof Element)) return;
  const remove = t.closest<HTMLElement>('[data-cap-remove]');
  if (remove !== null) {
    rows.splice(Number(remove.dataset.capRemove), 1);
    drawRows();
    estimate();
    return;
  }
  if (t.closest('[data-retry]') !== null && account !== undefined) void loadCapRows(account);
});

/** Actions inside prompts anywhere on the page (spec A, D). */
document.addEventListener('click', (ev) => {
  const t = ev.target;
  if (!(t instanceof Element)) return;
  if (t.closest('[data-connect]') !== null) {
    $('connect-button').click();
    return;
  }
  if (t.closest('[data-open-add]') !== null) {
    $<HTMLDetailsElement>('add-by-id').open = true;
    $<HTMLInputElement>('add-id-input').focus();
    return;
  }
  if (t.closest('[data-goto-step2]') !== null) {
    goWizard(1);
    $('step-2').scrollIntoView({ block: 'start' });
    const first =
      $('cap-rows').querySelector<HTMLInputElement>('input[data-cap-row]:not([disabled])') ??
      (($<HTMLDetailsElement>('add-by-id').open = true), $<HTMLInputElement>('add-id-input'));
    first.focus();
  }
});

$('add-id-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const input = $<HTMLInputElement>('add-id-input');
  const error = $('add-id-error');
  const id = input.value.trim();
  if (!isValidContractId(id)) {
    error.textContent =
      'That is not a contract ID. A contract ID starts with C and is 56 characters.';
    return;
  }
  if (rows.some((r) => r.item.contractId === id)) {
    error.textContent = 'That contract is already in the list above.';
    return;
  }
  error.textContent = '';
  input.value = '';
  rows.push(addedRow(id, NET_NAME));
  drawRows();
  void simulate(rows.length - 1);
});

$('hosted-actions')
  .parentElement!.querySelectorAll<HTMLButtonElement>('[data-step]')
  .forEach((b) =>
    b.addEventListener('click', () => {
      const field = $<HTMLInputElement>('hosted-actions');
      const now = Number(field.value);
      const base = Number.isInteger(now) && now >= 1 ? now : 2;
      const next = stepExtends(base, Number(b.dataset.step) === 1 ? 1 : -1);
      field.value = String(next);
      $('hosted-actions-view').textContent = `${next} ${next === 1 ? 'extend' : 'extends'}`;
      field.dispatchEvent(new Event('input'));
    }),
  );
$('hosted-actions').addEventListener('input', () => {
  refreshAllRows();
  estimate();
});

$('approve-button').addEventListener('click', async () => {
  if (
    account === undefined ||
    observedAtLedger === undefined ||
    currentAmountStroops === undefined ||
    cap?.amountStroops === undefined ||
    !linked ||
    !approver.available ||
    !networkOpen
  ) {
    return;
  }
  const terms = {
    amountStroops: cap.amountStroops,
    liveUntilLedger: liveUntilFor(observedAtLedger),
  };
  $<HTMLButtonElement>('approve-button').disabled = true;
  $('approve-result').innerHTML = '<p class="muted">Waiting for your wallet…</p>';
  const outcome = await approver.approve(account, {
    ...terms,
    observedAtLedger,
    shownCurrentStroops: currentAmountStroops,
  });
  syncApproveButton();
  if ('kind' in outcome) {
    $('approve-result').innerHTML = approveOutcomeHtml(outcome, NET_NAME);
    return;
  }
  // Included in a ledger: read the chain back and compare with what was signed.
  signed = terms;
  syncSignControls();
  $('approve-result').innerHTML =
    submittedHtml(outcome, NET_NAME) + '<p class="small muted">Reading the allowance back…</p>';
  await readStanding(account);
  // The RPC node may not have reached the approve's ledger yet: read again,
  // a few times, until it has (about 5 s a ledger).
  for (
    let tries = 0;
    tries < READ_BACK_RETRIES &&
    lastRead?.kind === 'read' &&
    lastRead.raw.observedAtLedger < outcome.ledger;
    tries += 1
  ) {
    await new Promise((resolve) => setTimeout(resolve, READ_BACK_WAIT_MS));
    await readStanding(account);
  }
  const back = readBack(
    lastRead ?? { kind: 'read-failed', detail: 'not read' },
    signed,
    outcome.ledger,
  );
  readBackMatched = back.kind === 'matches';
  $('approve-result').innerHTML = submittedHtml(outcome, NET_NAME) + readBackHtml(back, signed);
  syncAutopilotStep();
});

/**
 * Step D shows only after a matching read-back, or when the chain already
 * reads a live allowance at least the cap. The rows are the checked contracts
 * from step 2, with their Act below and Extend to unchanged.
 */
function syncAutopilotStep(): void {
  const section = $('autopilot-step');
  const ready =
    account !== undefined &&
    linked &&
    (readBackMatched || (lastRead !== undefined && liveCovers(lastRead, cap)));
  const actions = extendsToCover();
  if (!ready || actions === undefined) {
    section.hidden = true;
    autopilotRows = [];
    return;
  }
  const next: typeof autopilotRows = [];
  rows.forEach((r, capIndex) => {
    // Added by ID: not on the watchlist, so autopilot has no row to turn on.
    const rent = rowRentStroops(r);
    if (!r.checked || r.added === true || !rowUsable(r) || rent === undefined) return;
    // Sent whether autopilot is on or off (API #700): the engine counts it either way.
    const spent = r.item.autopilot.spent30dStroops;
    const spent30Stroops =
      typeof spent === 'string' && /^\d+$/.test(spent) ? BigInt(spent) : undefined;
    const budget = defaultBudget(
      rent,
      actions,
      ALLOWANCE_RETRY_MARGIN_STROOPS,
      cap?.amountStroops,
      {
        gapLedgers: r.extendToLedgers! - r.thresholdLedgers!,
        spent30Stroops,
      },
      lastPulls.get(r.item.contractId),
    );
    if (budget === undefined) return;
    next.push({
      capIndex,
      contractId: r.item.contractId,
      row: {
        contractId: r.item.contractId,
        label: r.item.label,
        thresholdLedgers: r.thresholdLedgers!,
        extendToLedgers: r.extendToLedgers!,
        ...budget,
        floorStroops: budgetFloorStroops(rent),
        estimateText: perJobEstimateText(
          rent,
          ALLOWANCE_RETRY_MARGIN_STROOPS,
          lastPulls.get(r.item.contractId),
        ),
        ...(spent30Stroops === undefined ? {} : { spent30Stroops }),
      },
    });
  });
  if (next.length === 0) {
    section.hidden = true;
    autopilotRows = [];
    return;
  }
  autopilotRows = next;
  $('autopilot-rows').innerHTML = autopilotRowsHtml(next.map((n) => n.row));
  $('autopilot-result').innerHTML = '';
  section.hidden = false;
  syncAutopilotButton();
}

/** A row's typed per-job budget, in stroops. */
function perJobAt(index: number): bigint | undefined {
  return parseBudgetXlm(
    $('autopilot-rows').querySelector<HTMLInputElement>(`input[data-auto-per-job="${index}"]`)
      ?.value ?? '',
  );
}

/** Off while any per-job budget is below today's rent and fee (spec F). */
function syncAutopilotButton(): void {
  const low = autopilotRows.some((e, index) => {
    const perJob = perJobAt(index);
    const per30 = parseBudgetXlm(
      $('autopilot-rows').querySelector<HTMLInputElement>(`input[data-auto-per-30="${index}"]`)
        ?.value ?? '',
    );
    return (
      (perJob !== undefined && perJob < e.row.floorStroops) ||
      per30Short(per30, perJob, e.row.spent30Stroops)
    );
  });
  $<HTMLButtonElement>('autopilot-button').disabled = low;
}

$('autopilot-button').addEventListener('click', async () => {
  if (account === undefined || !linked) return;
  const payer = account;
  const button = $<HTMLButtonElement>('autopilot-button');
  button.disabled = true;
  const table = $('autopilot-rows');
  let succeeded = 0;
  let failed = 0;
  for (const [index, entry] of autopilotRows.entries()) {
    const tr = table.querySelector<HTMLElement>(`tr[data-auto-index="${index}"]`);
    const out = tr?.querySelector<HTMLElement>('[data-auto-result]');
    const perJob = parseBudgetXlm(
      tr?.querySelector<HTMLInputElement>(`input[data-auto-per-job]`)?.value ?? '',
    );
    const per30 = parseBudgetXlm(
      tr?.querySelector<HTMLInputElement>(`input[data-auto-per-30]`)?.value ?? '',
    );
    const problem = staleSettingsProblem(rows[entry.capIndex], entry.row)
      ? STALE_SETTINGS_TEXT
      : perJob !== undefined && perJob < entry.row.floorStroops
        ? "The per-job budget is below today's rent and fee, so the next extend would fail."
        : budgetProblem(perJob, per30);
    if (problem !== undefined || perJob === undefined || per30 === undefined) {
      if (out) out.innerHTML = `<span class="crit-ink">${esc(problem ?? '')}</span>`;
      failed += 1;
      continue;
    }
    if (out) out.innerHTML = '<span class="muted">Asking the Evergreen API…</span>';
    const outcome = await turnAutopilotOn(NET_NAME, entry.contractId, {
      payerWallet: payer,
      thresholdLedgers: entry.row.thresholdLedgers,
      extendToLedgers: entry.row.extendToLedgers,
      perJobMaxStroops: perJob,
      per30DaysMaxStroops: per30,
    });
    if (out) out.innerHTML = autopilotOnOutcomeHtml(outcome);
    if (outcome.kind === 'on') succeeded += 1;
    else failed += 1;
  }
  const summary =
    succeeded === 0
      ? `<p class="small">Autopilot was not turned on for any contract. Each row says why.</p>`
      : `<p class="small">Autopilot is on for ${succeeded} of ${succeeded + failed} ${
          succeeded + failed === 1 ? 'contract' : 'contracts'
        }.${failed > 0 ? ' The others are still off; each row says why.' : ''} <a href="/dashboard/contracts/">Back to Contracts →</a></p>`;
  $('autopilot-result').innerHTML = summary;
  button.disabled = false;
});

$('autopilot-rows').addEventListener('input', (ev) => {
  const field = ev.target;
  if (!(field instanceof HTMLInputElement)) return;
  if (field.dataset.autoPerJob === undefined && field.dataset.autoPer30 === undefined) return;
  const line = field.parentElement?.querySelector<HTMLElement>('[data-auto-fmt]');
  if (line) line.textContent = budgetFigure(parseBudgetXlm(field.value));
  if (field.dataset.autoPerJob !== undefined) {
    const index = Number(field.dataset.autoPerJob);
    const entry = autopilotRows[index];
    const low = field.parentElement?.querySelector<HTMLElement>('[data-auto-low]');
    if (entry !== undefined && low)
      low.innerHTML = budgetLowHtml(parseBudgetXlm(field.value), entry.row.floorStroops, index);
  }
  const tr = field.closest<HTMLElement>('tr[data-auto-index]');
  const entry = autopilotRows[Number(tr?.dataset.autoIndex)];
  const cadence = tr?.querySelector<HTMLElement>('[data-auto-cadence]');
  if (entry !== undefined && tr && cadence) {
    const per30 = tr.querySelector<HTMLInputElement>('input[data-auto-per-30]')?.value ?? '';
    const perJob = tr.querySelector<HTMLInputElement>('input[data-auto-per-job]')?.value ?? '';
    cadence.textContent = per30CoverageText(
      parseBudgetXlm(per30),
      parseBudgetXlm(perJob),
      entry.row.thresholdLedgers,
      entry.row.extendToLedgers,
      entry.row.spent30Stroops,
    );
    const spentBox = tr.querySelector<HTMLElement>('[data-auto-spent]');
    if (spentBox)
      spentBox.innerHTML = spentHtml(
        parseBudgetXlm(per30),
        parseBudgetXlm(perJob),
        entry.row.spent30Stroops,
        Number(tr.dataset.autoIndex),
      );
  }
  syncAutopilotButton();
});

/** `Use suggested amount`: the default per-job budget, back in the field (spec F). */
$('autopilot-rows').addEventListener('click', (ev) => {
  const t = ev.target;
  if (!(t instanceof HTMLButtonElement)) return;
  const per30 = t.dataset.autoUseSuggested30 !== undefined;
  if (t.dataset.autoUseSuggested === undefined && !per30) return;
  const index = Number(per30 ? t.dataset.autoUseSuggested30 : t.dataset.autoUseSuggested);
  const entry = autopilotRows[index];
  const field = $('autopilot-rows').querySelector<HTMLInputElement>(
    `input[data-auto-${per30 ? 'per-30' : 'per-job'}="${index}"]`,
  );
  if (entry === undefined || field === null) return;
  field.value = xlmValue(per30 ? entry.row.per30DaysMaxStroops : entry.row.perJobMaxStroops);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.focus();
});

/**
 * `Use N`: the floor the API named for one row. The value changes where the
 * person can see it (step 2's Act below and this row), never silently.
 */
$('autopilot-rows').addEventListener('click', (ev) => {
  const target = ev.target;
  if (!(target instanceof HTMLButtonElement) || target.dataset.autoUseFloor === undefined) return;
  const floor = Number(target.dataset.autoUseFloor);
  const tr = target.closest<HTMLElement>('tr[data-auto-index]');
  const entry = autopilotRows[Number(tr?.dataset.autoIndex)];
  if (entry === undefined || !Number.isInteger(floor)) return;
  const row = rows[entry.capIndex];
  if (row === undefined) return;
  rows[entry.capIndex] = { ...row, thresholdLedgers: floor };
  const field = $('cap-rows').querySelector<HTMLInputElement>(
    `input[data-cap-threshold="${entry.capIndex}"]`,
  );
  if (field !== null) field.value = String(floor);
  refreshRow(entry.capIndex);
  estimate();
});

$('revoke-button').addEventListener('click', async () => {
  if (account === undefined || !revoker.available || !networkOpen) return;
  $<HTMLButtonElement>('revoke-button').disabled = true;
  $('revoke-result').innerHTML = '<p class="muted">Waiting for your wallet…</p>';
  $('revoke-result').innerHTML = revokeOutcomeHtml(await revoker.revoke(account), NET_NAME);
  syncRevokeButton();
});

/**
 * The summary at the top (components.md § Allowance): one chain read of the
 * wallet's allowance to the engine. The flow below opens by itself when
 * there is no live allowance, or when a contract sent the person here.
 */
function showSummary(wallet: string | undefined, read: ReadResult | undefined): void {
  let s: AllowanceSummary;
  if (wallet === undefined) s = { kind: 'no-wallet' };
  else if (read === undefined || read.kind !== 'read') s = { kind: 'unread', wallet };
  else {
    const { amountStroops, liveUntilLedger, observedAtLedger } = read.raw;
    const amount = BigInt(amountStroops);
    s =
      amount > 0n && liveUntilLedger !== null && liveUntilLedger > observedAtLedger
        ? { kind: 'live', wallet, amountStroops: amount, liveUntilLedger, observedAtLedger }
        : { kind: 'none', wallet };
  }
  $('al-next').innerHTML = allowanceNextHtml(s);
  // No wallet: the facts say nothing yet, so they go (DES, 2026-11-24).
  $('al-facts').hidden = s.kind === 'no-wallet';
  // Stop shows when there may be something to revoke: a live allowance, or
  // one the chain did not answer for (undetermined is not "none").
  $('stop-section').hidden = s.kind === 'no-wallet' || s.kind === 'none';
  const flow = $<HTMLDetailsElement>('al-flow');
  // No allowance yet: "Set an allowance", open. An active one: "Change cap", closed (DES, 2026-11-29).
  const first = s.kind === 'none' || s.kind === 'no-wallet';
  flow.querySelector('summary')!.textContent = first ? 'Set an allowance' : 'Change cap';
  if (first || new URLSearchParams(location.search).has('for')) flow.open = true;
  if (wallet !== undefined) void showBalance(wallet);
}

/** The wallet's native balance, read from the chain; the cell is left out if the read fails. */
async function showBalance(wallet: string): Promise<void> {
  try {
    const server = await verifiedServer(NET);
    const entry = (await server.getAccountEntry(wallet)) as unknown as {
      balance: bigint | number | string | (() => { toString(): string });
    };
    const raw =
      typeof entry.balance === 'function' ? entry.balance().toString() : String(entry.balance);
    if (!/^\d+$/.test(raw)) return;
    $('al-facts').innerHTML = allowanceFactsHtml(ENGINE_SPENDER, BigInt(raw));
  } catch {
    // Leave the cell out: an unread balance is never shown as zero.
  }
}

$('al-next').addEventListener('click', (ev) => {
  if (!(ev.target instanceof Element) || ev.target.closest('[data-connect]') === null) return;
  $<HTMLDetailsElement>('al-flow').open = true;
  $('connect-button').click();
});

$('al-facts').innerHTML = allowanceFactsHtml(ENGINE_SPENDER);
/** Signed out: the sentence and the scan box only; the allowance needs an account. */
function showSignedOut(): void {
  $('al-signed-out').innerHTML = signedOutHtml('allowance and turn on autopilot');
  for (const id of ['al-next', 'al-facts', 'al-note', 'al-flow', 'al-how', 'stop-section'])
    $(id).hidden = true;
}

showWizard(0);
void readSession()
  .then((session) => {
    if (session.kind === 'signed-out') showSignedOut();
    return session.kind === 'signed-in' ? session.me.wallets[0]?.account : undefined;
  })
  .catch(() => undefined)
  .then(async (wallet) => {
    if (account !== undefined) return; // the connect flow already read it
    const read =
      wallet === undefined
        ? undefined
        : await readAllowance(wallet, { net: NET }).catch(
            (e: unknown) => ({ kind: 'read-failed', detail: String(e) }) as const,
          );
    if (account === undefined) showSummary(wallet, read);
  });

/**
 * The network choice (fase B3d). Shown only where `GET /watchlist` lists
 * mainnet in `autopilotNetworks`; each link keeps `?for=`. A mainnet page
 * opens only on that same answer, and says what it is: real XLM, and which
 * engine account the allowance is for.
 */
function networkHref(name: 'testnet' | 'mainnet'): string {
  const q = new URLSearchParams(window.location.search);
  if (name === 'testnet') q.delete('network');
  else q.set('network', name);
  const text = q.toString();
  return `${window.location.pathname}${text === '' ? '' : `?${text}`}`;
}

function showNetwork(autopilotNetworks: readonly string[] | undefined): void {
  const mainnetOffered = autopilotNetworks?.includes('mainnet') === true;
  networkOpen = !MAINNET || mainnetOffered;
  const nav = $('al-network');
  nav.hidden = !mainnetOffered && !MAINNET;
  nav.querySelectorAll<HTMLAnchorElement>('a[data-al-network]').forEach((a) => {
    const name = a.dataset.alNetwork === 'mainnet' ? 'mainnet' : 'testnet';
    a.href = networkHref(name);
    const on = name === NET_NAME;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.querySelectorAll<HTMLElement>('[data-al-net-name]').forEach((el) => {
    el.textContent = NET_NAME;
  });
  const note = $('al-network-note');
  if (!MAINNET) {
    note.innerHTML = '';
  } else if (!networkOpen) {
    note.innerHTML = `<p class="warn-line">Mainnet allowances are not open on this site, so nothing here can be signed. <a href="${esc(
      networkHref('testnet'),
    )}">Use Testnet</a></p>`;
  } else if (ENGINE_SPENDER === undefined) {
    note.innerHTML = `<p class="warn-line"><span class="net-tag">mainnet</span> This site has no mainnet engine account yet, so nothing here can be signed.</p>`;
  } else {
    note.innerHTML = `<p class="warn-line"><span class="net-tag">mainnet</span> Real XLM. Every amount on this page is mainnet XLM, and the allowance you sign lets Evergreen's mainnet engine <span class="mono" title="${esc(
      ENGINE_SPENDER,
    )}">${esc(short(ENGINE_SPENDER))}</span> pull up to that cap from your wallet until it expires. Switch your wallet to Mainnet before you connect.</p>`;
  }
  syncApproveButton();
  syncRevokeButton();
}

showNetwork(MAINNET ? [] : undefined);
void sessionProbe()
  .then((probed) =>
    probed.state === 'out'
      ? undefined
      : apiRequest<{ autopilotNetworks?: unknown }>('/watchlist', { method: 'GET' }),
  )
  .then((o) => {
    const nets = o?.kind === 'ok' ? o.data?.autopilotNetworks : undefined;
    showNetwork(
      Array.isArray(nets) ? nets.filter((n): n is string => typeof n === 'string') : undefined,
    );
  })
  .catch(() => showNetwork(undefined));
