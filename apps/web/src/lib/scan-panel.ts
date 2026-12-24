/**
 * The scan panel: one contract ID, optional data keys, then the verdict, the
 * entry table, the blast-radius panel, a rent estimate and the JSON — the same
 * order the reference lays out, with the tool's own wording throughout.
 *
 * Shared by `/dashboard` and `/dashboard/scanner` so there is one
 * implementation rather than two. The spec settles scan-and-status as "one
 * combined surface"; twelve routes keep that intent only while `/dashboard`
 * alone is sufficient, which means the scan has to live on it.
 *
 * Read-only: `scanContract` and simulated pricing. Nothing here signs,
 * submits, renews or broadcasts, and there is no control that implies it.
 */
import {
  health,
  isChainTimeout,
  isValidContractId,
  quoteRent,
  report,
  scanOne,
  type ScanReport,
  type ScanResult,
} from './evergreen';
import { chainTimeoutHtml } from './chain-timeout-view';
import { approxDate, approxXlm, esc, formatCount } from './format';
import { bindingFromScan } from './watchlist-view';
import { MAINNET_WEB_RPC_URL, networkChoice } from './network';
import { blastRadiusPanel, entryTable, jsonPanel, verdict, wireCopyButtons } from './ui';
import { addOutcomeHtml, addToWatchlist, scopeFor } from './watchlist';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/**
 * Testnet or Mainnet, from `?network=` (fatih, 23 Dec 2026: a mainnet contract
 * scanned on testnet returned nothing). Read once: a switch is a navigation,
 * so one page never holds two networks. Read-only on both: nothing here signs.
 */
export function scanNetworkName(search: string): 'testnet' | 'mainnet' {
  return new URLSearchParams(search).get('network') === 'mainnet' ? 'mainnet' : 'testnet';
}

/** The CLI line for the same scan. Mainnet needs an RPC: the CLI has no mainnet default. */
export function cliCommand(id: string, network: 'testnet' | 'mainnet'): string {
  return network === 'mainnet'
    ? `SOROBAN_RPC_URL=${MAINNET_WEB_RPC_URL} npx @evergreen-stellar/cli scan ${id} --network mainnet`
    : `npx @evergreen-stellar/cli scan ${id}`;
}

/** The network switch's link: the same contract on the other network, when one is typed. */
export function scanHref(network: 'testnet' | 'mainnet', id: string): string {
  return isValidContractId(id)
    ? `?network=${network}&id=${encodeURIComponent(id)}`
    : `?network=${network}`;
}

const NET_NAME = typeof location === 'undefined' ? 'testnet' : scanNetworkName(location.search);
const NET = networkChoice(NET_NAME);

/**
 * The dominant figure: the binding expiry, through the watchlist's own
 * `bindingFromScan`. Undetermined is a chip and a sentence, never a figure.
 */
export function resultHead(result: ScanResult, rep: ScanReport, cli: string): string {
  const b = bindingFromScan(result);
  const actions = `<div class="actions"><button class="secondary copy" type="button" data-copy="${esc(cli)}">Copy CLI command</button><button type="button" id="watch-button">Add to watchlist</button></div>`;
  const tone =
    rep.worst === 'warning' || rep.worst === 'critical'
      ? ''
      : rep.worst === 'healthy'
        ? ' ok'
        : ' ink';
  const chip =
    rep.worst === undefined || rep.worst === 'unknown'
      ? '<span class="chip undetermined"><span class="shape"></span>undetermined</span>'
      : `<span class="chip ${esc(rep.worst)}"><span class="shape"></span>${rep.worst === 'healthy' ? 'healthy' : 'at risk'}</span>`;
  let body: string;
  if (b.state === 'live' && b.remainingLedgers !== undefined) {
    body = `<p><span class="next-figure${tone}">${esc(formatCount(b.remainingLedgers))}</span><span class="next-unit">ledgers left</span></p>
      <p class="caption">${chip} binds on ${esc(b.kind)} · ends ${esc(approxDate(b.endsAt))}${
        b.observedAtLedger === undefined
          ? ''
          : ` · read at ledger <span class="mono">${esc(formatCount(b.observedAtLedger))}</span>`
      }</p>`;
  } else if (b.state === 'expired') {
    body = `<p><span class="next-figure ink">${esc(b.word)}</span></p><p class="caption">binds on ${esc(b.kind)} · restore it before it can be extended</p>`;
  } else {
    body = `<p>${chip}</p><p class="caption">No entry with a TTL came back, so the binding expiry is undetermined. Absence is not health.</p>`;
  }
  return `<section class="next" aria-label="Result"><div><p class="label">Binding expiry</p>${body}</div>${actions}</section>`;
}

let lastScan:
  { result: ScanResult; report: ScanReport; id: string; dataKeys: readonly string[] } | undefined;

async function runScan(event?: Event): Promise<void> {
  event?.preventDefault();
  const id = $<HTMLInputElement>('contract-id').value.trim();
  const keysRaw = $<HTMLTextAreaElement>('data-keys').value.trim();
  const out = $('result');
  const button = $<HTMLButtonElement>('scan-button');

  if (!isValidContractId(id)) {
    out.innerHTML = `<div class="error-box"><p><strong>That is not a contract ID.</strong> Expected a 56-character Stellar contract address beginning with <span class="mono">C</span>. Nothing was requested.</p></div>`;
    return;
  }

  button.disabled = true;
  button.textContent = 'Scanning…';
  out.innerHTML = '<p class="muted">Reading the chain…</p>';
  try {
    const dataKeys = keysRaw
      ? keysRaw
          .split('\n')
          .map((k) => k.trim())
          .filter(Boolean)
      : [];
    const result = await scanOne(id, dataKeys, NET);
    const rep = report(result);
    lastScan = { result, report: rep, id, dataKeys };
    const cli = cliCommand(id, NET_NAME);
    out.innerHTML = [
      resultHead(result, rep, cli),
      `<div id="watch-result" aria-live="polite"></div>`,
      `<section class="block" aria-labelledby="entries-h"><div class="block-head"><h2 id="entries-h">Entries read</h2></div>${entryTable(rep)}</section>`,
      `<details class="block"><summary>Rent to extend</summary><div class="stack" id="cost-panel">
         <div class="row">
           <button class="secondary" type="button" id="cost-button">Estimate rent to extend</button>
           <label class="small muted">by <input type="number" id="cost-ledgers" value="518400" min="1" step="1" style="width:9.5rem;display:inline-block"> more ledgers (about 30 days)</label>
         </div>
         <p class="note">Priced by simulating against the network, one entry at a time. Nothing is submitted.</p>
       </div></details>`,
      `<details class="block"><summary>Shared code and the full verdict</summary><div class="stack">${verdict(rep)}${blastRadiusPanel(rep, [id])}</div></details>`,
      `<details class="block"><summary>JSON</summary>${jsonPanel(result, health(result))}</details>`,
    ].join('');
    wireCopyButtons(out);
    $('cost-button').addEventListener('click', () => void runCost());
    $('watch-button').addEventListener('click', () => void runAdd());
  } catch (error) {
    if (isChainTimeout(error)) {
      out.innerHTML = chainTimeoutHtml();
      out.querySelector('[data-chain-retry]')?.addEventListener('click', () => void runScan());
      return;
    }
    out.innerHTML = `<div class="error-box"><p><strong>The scan could not be completed.</strong> ${esc(
      (error as Error).message,
    )}</p><p class="small muted">The endpoint is <span class="mono">${esc(NET.rpcUrl)}</span>. The contract is unaffected by our failure to read it.</p></div>`;
  } finally {
    button.disabled = false;
    button.textContent = 'Scan';
  }
}

async function runAdd(): Promise<void> {
  if (!lastScan) return;
  const button = $<HTMLButtonElement>('watch-button');
  const target = $('watch-result');
  button.disabled = true;
  button.textContent = 'Adding…';
  target.innerHTML = '';
  try {
    const outcome = await addToWatchlist({
      network: lastScan.result.network,
      contractId: lastScan.id,
      scope: scopeFor(lastScan.dataKeys),
    });
    target.innerHTML = addOutcomeHtml(outcome, lastScan.id, lastScan.dataKeys.length);
  } finally {
    button.disabled = false;
    button.textContent = 'Add to watchlist';
  }
}

async function runCost(): Promise<void> {
  if (!lastScan) return;
  const panel = $('cost-panel');
  const ledgers = Number($<HTMLInputElement>('cost-ledgers').value) || 518_400;
  const button = $<HTMLButtonElement>('cost-button');
  button.disabled = true;
  button.textContent = 'Pricing…';
  try {
    const quote = await quoteRent(lastScan.result, ledgers, NET);
    const rows = Object.entries(quote.byEntry).sort((a, b) => Number(BigInt(b[1]) - BigInt(a[1])));
    const total = BigInt(quote.totalRentStroops);
    const [topKey, topStroops] = rows[0] ?? ['', '0'];
    const share = total > 0n ? Number((BigInt(topStroops) * 100n) / total) : 0;
    panel.innerHTML = `
      <div class="row"><h3 style="margin:0">Rent to extend by ${esc(formatCount(quote.additionalLedgers))} more ledgers</h3></div>
      <p class="headline" style="font-family:var(--serif);font-size:var(--step-2)">${esc(approxXlm(quote.totalRentStroops))}
        <span class="small muted mono">(${esc(formatCount(Number(total)))} stroops)</span></p>
      <div class="table-wrap"><table><thead><tr><th scope="col">Entry</th><th scope="col">Rent</th><th scope="col">Share</th></tr></thead><tbody>
        ${rows
          .map(([key, stroops]) => {
            const pct = total > 0n ? Number((BigInt(stroops) * 100n) / total) : 0;
            // A share that rounds to zero is not zero; saying "0%" of a real amount is a small lie.
            const shown = pct === 0 && BigInt(stroops) > 0n ? '<1%' : `${pct}%`;
            return `<tr><td class="num">${esc(key.slice(0, 10))}…${esc(key.slice(-6))}</td><td class="num">${esc(approxXlm(stroops))}</td><td class="num">${shown}</td></tr>`;
          })
          .join('')}
      </tbody></table></div>
      ${
        share >= 60
          ? `<p class="small">${share}% of that rent is one entry (<span class="mono">${esc(topKey.slice(0, 10))}…${esc(topKey.slice(-6))}</span>). Code entries hold the Wasm and are usually the expensive one — and the one shared between contracts.</p>`
          : ''
      }
      <p class="small muted">Priced by simulating against the network at ledger ${esc(formatCount(quote.pricedAtLedger))}. Rent pricing varies with network state — on our own contract, simulated rent of 0.13496–0.13855 stroops per ledger on 10 September 2026, against 0.11768 for a real extension priced on 9 September. This is an estimate to budget against, not a quoted price.</p>
      <p class="small muted">Rent only. The CLI's total also carries the non-refundable resource and base fees; that assembly lives in the CLI and moves into core under #195.</p>
      ${quote.cappedEntries > 0 ? `<p class="small">⚠ ${quote.cappedEntries} entr${quote.cappedEntries === 1 ? 'y was' : 'ies were'} capped at the protocol maximum, so they get less than requested.</p>` : ''}
      ${
        quote.excluded.length > 0
          ? `<div class="excluded"><p class="small"><strong>${quote.excluded.length} entr${quote.excluded.length === 1 ? 'y is' : 'ies are'} not in this estimate.</strong>
               Core leaves them out rather than pricing an operation that cannot be performed:</p>
             <ul class="small">${quote.excluded
               .map(
                 (x) =>
                   `<li><span class="mono">${esc(x.entryKey.slice(0, 10))}…</span> — ${esc(x.detail)}</li>`,
               )
               .join('')}</ul></div>`
          : ''
      }`;
  } catch (error) {
    // Do not name a cause this did not establish. Until 2026-09-23 every throw
    // here read "the network declined to simulate it" — including the
    // ReferenceError from a mis-aliased import, which blamed the network for a
    // fault in this page on every single press of the button.
    //
    // A refusal by the network is not an exception anyway: core reports one as
    // `no-quote-returned` in its excluded list, which is rendered above.
    const ours = error instanceof ReferenceError || error instanceof TypeError;
    panel.innerHTML = `<p class="small"><strong>The rent estimate did not complete.</strong> ${
      ours
        ? 'This is a fault in this page, not a refusal by the network.'
        : 'The cause is below, as reported.'
    } The TTL results above are unaffected.</p>
      <p class="small muted mono">${esc((error as Error).message)}</p>`;
  }
}

/** Wire the form. Absent on a page that does not render one, so this is a no-op there. */
export function mountScanPanel(): void {
  const form = document.getElementById('scan-form');
  if (form === null) return;
  const links = document.querySelectorAll<HTMLAnchorElement>('a[data-scan-network]');
  links.forEach((a) => {
    const on = a.dataset.scanNetwork === NET_NAME;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  // Keep the typed contract in the links, so switching network rescans the same ID.
  const input = $<HTMLInputElement>('contract-id');
  const syncLinks = () => {
    const id = input.value.trim();
    links.forEach((a) => {
      a.href = scanHref(a.dataset.scanNetwork === 'mainnet' ? 'mainnet' : 'testnet', id);
    });
  };
  input.addEventListener('input', syncLinks);
  form.addEventListener('submit', (e) => void runScan(e));
  const fromQuery = new URLSearchParams(location.search).get('id');
  if (fromQuery && isValidContractId(fromQuery)) {
    $<HTMLInputElement>('contract-id').value = fromQuery;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
  }
  syncLinks();
}
