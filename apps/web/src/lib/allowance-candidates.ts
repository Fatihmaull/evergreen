/**
 * Step 2 of /dashboard/allowance/ (components.md § "B, C, D"): the cap is prefilled from
 * the watchlist, not typed. Pure functions only; the page does the reads.
 *
 * A row's rent is the in-browser simulation of one extend, the same
 * `quoteRent` the scanner's cost read uses, asked for **Extend to** more
 * ledgers. That is the most one extend can add (from an entry at zero), so the
 * cap leans high rather than low; an unused pull is refunded. A row whose rent could not be
 * simulated, or was simulated only in part, is left out of the cap and says
 * so. It is never filled with a guess: a cap sized on a partial rent runs out
 * after the first pull.
 */
import { needsAction } from '../../../../packages/core/src/index';
import type { ContractRent } from './allowance-cap';
import { esc, exactXlm, formatCount, short } from './format';
import type { WatchItem } from './watchlist-view';

/**
 * The extend target used when a watch item has none stored (every row that is
 * still Off). 518,400 ledgers, about 30 days: `evergreen.config.example.json`'s
 * `extendToLedgers` and the scanner's default rent horizon. Proposed to DES on
 * 2026-11-23; the item's own setting wins when it has one.
 */
export const DEFAULT_EXTEND_TO_LEDGERS = 518_400;

/**
 * **Act below** when the item has none: 17,280 ledgers, about 1 day, the CLI's
 * and the example config's `bumpWhenRemainingLedgersBelow` (components.md
 * § "B, C, D", #648). The API refuses a value under its own floor; the page
 * never raises it silently.
 */
export const DEFAULT_THRESHOLD_LEDGERS = 17_280;

/** components.md § "The default of 2" (DES, 2026-11-23). A default, not a limit. */
export const DEFAULT_EXTENDS_TO_COVER = '2';

export type RentState =
  | { readonly kind: 'simulating' }
  | { readonly kind: 'ok'; readonly stroops: bigint; readonly atLedger: number }
  | { readonly kind: 'partial'; readonly excluded: number }
  | { readonly kind: 'failed' };

export interface CapRow {
  readonly item: WatchItem;
  readonly checked: boolean;
  readonly rent: RentState;
  /** Act below, ledgers. `undefined` when what was typed is not a whole number above zero. */
  readonly thresholdLedgers: number | undefined;
  /** Extend to, ledgers. The rent is simulated to this. `undefined` as above. */
  readonly extendToLedgers: number | undefined;
  /**
   * Autopilot is on with another wallet as payer. Step D's PATCH names this
   * wallet instead, so the payer moves here (a lost or replaced wallet).
   */
  readonly movesFrom?: string;
  /**
   * Added on this page by contract ID, not on the watchlist (DES spec B,
   * 2026-11-28). It sizes the cap; autopilot needs it on the watchlist.
   */
  readonly added?: boolean;
  /** An added row whose rent could not be simulated: the stroops the person typed. */
  readonly manualText?: string;
}

/** A row for a contract added by ID. Checked: adding it is choosing it. */
export function addedRow(contractId: string, network: string = 'testnet'): CapRow {
  const item = {
    network,
    contractId,
    addedAt: '',
    scope: { noDataKeys: true },
    autopilot: { enabled: false },
    extendNow: { limitPerDay: 0, usedToday: 0, resetsAt: '' },
    lastObservation: null,
  } as unknown as WatchItem;
  return {
    item,
    checked: true,
    rent: { kind: 'simulating' },
    thresholdLedgers: DEFAULT_THRESHOLD_LEDGERS,
    extendToLedgers: DEFAULT_EXTEND_TO_LEDGERS,
    added: true,
  };
}

/** The typed fallback rent of an added row: whole stroops above zero, separators allowed. */
export function manualRentStroops(row: CapRow): bigint | undefined {
  if (row.added !== true || row.rent.kind !== 'failed' || row.manualText === undefined)
    return undefined;
  const t = row.manualText.trim().replace(/[,\s]/g, '');
  return /^[1-9]\d*$/.test(t) ? BigInt(t) : undefined;
}

/** The rent one extend of this row costs: simulated, or typed for an added row. */
export function rowRentStroops(row: CapRow): bigint | undefined {
  return row.rent.kind === 'ok' ? row.rent.stroops : manualRentStroops(row);
}

/** A whole number of ledgers above zero, or undefined. Nothing is coerced. */
export function parseLedgers(text: string): number | undefined {
  const t = text.trim().replace(/,/g, '');
  if (!/^[1-9]\d*$/.test(t)) return undefined;
  const n = Number(t);
  return Number.isSafeInteger(n) ? n : undefined;
}

/** Why a row's two settings cannot be used, in the API's own terms, or undefined. */
export function settingsProblem(row: CapRow): string | undefined {
  if (row.thresholdLedgers === undefined || row.extendToLedgers === undefined)
    return 'Act below and Extend to must be whole numbers of ledgers above zero.';
  // The API's rule (extendToLedgers above thresholdLedgers), in core's words:
  // an extend that lands at or under Act below would act again at once.
  if (needsAction(row.extendToLedgers, row.thresholdLedgers))
    return 'Extend to must be more than Act below.';
  return undefined;
}

function thresholdFor(item: WatchItem): number {
  const a = item.autopilot;
  if (a?.enabled === true && Number.isInteger(a.thresholdLedgers) && (a.thresholdLedgers ?? 0) > 0)
    return a.thresholdLedgers as number;
  return DEFAULT_THRESHOLD_LEDGERS;
}

/** The extend horizon one pull pays for: the item's own `extendToLedgers`, or the default. */
export function extendToFor(item: WatchItem): number {
  const a = item.autopilot;
  if (a?.enabled === true && Number.isInteger(a.extendToLedgers) && (a.extendToLedgers ?? 0) > 0)
    return a.extendToLedgers as number;
  return DEFAULT_EXTEND_TO_LEDGERS;
}

/**
 * Rows this wallet can pay for: every row on `network` (testnet unless the
 * page chose Mainnet) with autopilot settings.
 * Off, or already paid by this wallet, as before; on with another payer, the
 * row says the payer moves here when autopilot is turned on in step D. Each
 * item is the account's own, so moving its payer is the account's choice.
 * The `?for=` contract comes first and is the only one checked to start with.
 */
export function capRows(
  items: readonly WatchItem[],
  account: string,
  forContract: string | undefined,
  network: string = 'testnet',
): CapRow[] {
  const eligible = items.filter(
    (i) => i.network === network && i.autopilot !== undefined && i.autopilot !== null,
  );
  const first = eligible.filter((i) => i.contractId === forContract);
  const rest = eligible.filter((i) => i.contractId !== forContract);
  return [...first, ...rest].map((item) => {
    const payer = item.autopilot?.enabled === true ? item.autopilot.payerWallet : undefined;
    return {
      item,
      checked: item.contractId === forContract,
      rent: { kind: 'simulating' },
      thresholdLedgers: thresholdFor(item),
      extendToLedgers: extendToFor(item),
      ...(typeof payer === 'string' && payer !== account ? { movesFrom: payer } : {}),
    };
  });
}

/** What goes into `estimateAllowanceCap`: checked rows whose rent was fully simulated. */
export function capContracts(rows: readonly CapRow[], extendsToCover: bigint): ContractRent[] {
  return rows.flatMap((r) => {
    const rent = rowRentStroops(r);
    return r.checked && rent !== undefined && settingsProblem(r) === undefined
      ? [{ simulatedRentStroops: rent, hostedActions: extendsToCover }]
      : [];
  });
}

function rentCell(rent: RentState): string {
  switch (rent.kind) {
    case 'simulating':
      return '<span class="small muted">simulating…</span>';
    case 'ok':
      return `<span class="mono">${esc(exactXlm(rent.stroops).xlm)}</span><br /><span class="small muted mono">${esc(formatCount(Number(rent.stroops)))} stroops</span><br /><span class="small muted">simulated at ledger <span class="mono">${esc(formatCount(rent.atLedger))}</span></span>`;
    case 'partial':
      return `<span class="small">Rent could only be simulated for part of this contract (${rent.excluded} entr${rent.excluded === 1 ? 'y' : 'ies'} left out), so it is left out of the cap.</span>`;
    case 'failed':
      return '<span class="small">Rent could not be simulated, so this contract is left out of the cap.</span>';
  }
}

function ledgersField(
  kind: 'threshold' | 'extend-to',
  index: number,
  value: number | undefined,
  label: string,
): string {
  return `<input class="mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" size="9" data-cap-${kind}="${index}" aria-label="${esc(label)}" value="${value === undefined ? '' : String(value)}" />`;
}

/** Whether a row's box can be ticked: fully simulated rent and usable settings. */
export function rowUsable(row: CapRow): boolean {
  return rowRentStroops(row) !== undefined && settingsProblem(row) === undefined;
}

/**
 * The rent cell of one row. The page swaps only this cell and the row's box
 * after a simulation or a settings change, never the inputs, so a number being
 * typed in another row keeps its value and its focus (DES review, #651).
 * `cover` is the row's coverage sentence (`coverageSentence`), when there is one.
 */
export function rowRentHtml(row: CapRow, cover?: string, warning = ''): string {
  const problem = settingsProblem(row);
  if (problem !== undefined)
    return `<span class="small">${esc(problem)} This contract is left out of the cap.</span>`;
  const line =
    cover === undefined
      ? ''
      : `<br /><span class="small muted" data-cap-cover>${esc(cover)}</span>`;
  if (row.added === true && row.rent.kind === 'failed') {
    const id = row.item.contractId;
    const typed = row.manualText ?? '';
    const bad = typed.trim() !== '' && manualRentStroops(row) === undefined;
    return `<span class="manual-rent"><span class="small">Rent could not be simulated for this contract.</span>
      <label class="field-label" for="cap-manual-${esc(id)}">Rent per extend</label>
      <span class="suffixed"><input id="cap-manual-${esc(id)}" class="mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" size="12" data-cap-manual="${esc(id)}" value="${esc(typed)}" /><span class="suffix">stroops</span></span>
      <span class="small muted">Copy "Rent for one extend" from <a href="/dashboard/scanner/?id=${encodeURIComponent(id)}">Scanner</a>.</span>${
        bad
          ? '<span class="small field-error" data-cap-manual-error>Enter a whole number of stroops above zero.</span>'
          : ''
      }</span>`;
  }
  return `${rentCell(row.rent)}${line}${warning}`;
}

/**
 * A message that blocks the next step (DES spec A, 2026-11-28: fatih missed
 * the grey lines). Full ink, a sage rule, at most one action. `text` is
 * escaped; `action` is the page's own HTML.
 */
export function promptHtml(text: string, action = ''): string {
  return `<div class="prompt" role="status"><p>${esc(text)}</p>${
    action === '' ? '' : `<div class="prompt-action">${action}</div>`
  }</div>`;
}

/** The empty state: this wallet pays for no watched contract (spec A, E). */
export const NO_ROWS_PROMPT = promptHtml(
  'This wallet pays for none of your watched contracts yet.',
  '<button type="button" data-open-add>Add a contract by ID</button> <a href="/dashboard/scanner/">or find one in Scanner</a>',
);

/** Thousands separators while typing a stroops figure; anything else is left as typed. */
export function groupDigits(text: string): string {
  const digits = text.replace(/[,\s]/g, '');
  return /^\d+$/.test(digits) && Number.isSafeInteger(Number(digits))
    ? formatCount(Number(digits))
    : text;
}

export function capRowsHtml(rows: readonly CapRow[]): string {
  if (rows.length === 0) return NO_ROWS_PROMPT;
  return `<div class="table-wrap"><table>
      <thead><tr><th scope="col">Include</th><th scope="col">Contract</th><th scope="col">Act below, ledgers left</th><th scope="col">Extend to, ledgers</th><th scope="col">Rent, one extend</th></tr></thead>
      <tbody>${rows
        .map((r, index) => {
          const usable = rowUsable(r);
          const who = r.item.label ?? r.item.contractId;
          const name = r.item.label
            ? `${esc(r.item.label)} <span class="small muted mono">${esc(short(r.item.contractId))}</span>`
            : `<span class="mono" title="${esc(r.item.contractId)}">${esc(short(r.item.contractId))}</span>`;
          const added =
            r.added === true
              ? `<br /><span class="small muted">Added here, not on your watchlist. Autopilot needs it <a href="/dashboard/?add=1">on the watchlist</a>.</span> <button type="button" class="linkish" data-cap-remove="${index}" aria-label="Remove ${esc(short(r.item.contractId))}">× Remove</button>`
              : '';
          const moves =
            r.movesFrom === undefined
              ? ''
              : `<br /><span class="small" data-cap-moves>Paid by <span class="mono">${esc(short(r.movesFrom, 4, 4))}</span> now. The payer moves to this wallet when you turn autopilot on in step D.</span>`;
          return `<tr data-cap-index="${index}">
            <td><input type="checkbox" data-cap-row="${index}" aria-label="Include ${esc(who)}"${r.checked && usable ? ' checked' : ''}${usable ? '' : ' disabled'} /></td>
            <td>${name}${moves}${added}</td>
            <td>${ledgersField('threshold', index, r.thresholdLedgers, `Act below, ${who}`)}</td>
            <td>${ledgersField('extend-to', index, r.extendToLedgers, `Extend to, ${who}`)}</td>
            <td data-cap-rent>${rowRentHtml(r)}</td>
          </tr>`;
        })
        .join('')}</tbody></table></div>
    <p class="small muted">Act below is when the engine extends: at or under that many ledgers left. Extend to is how far one extend reaches, and the rent is simulated to it. Autopilot uses both for this contract once it is on. The ledgers are the rule; about 17,280 ledgers is a day.</p>`;
}
