/**
 * What a page says when a chain read took too long (plan v2 #19). One sentence,
 * one Try again button. A timeout is about the read, never about the contract,
 * so nothing here turns into a health state.
 */
import { CHAIN_TIMEOUT_MS, isChainTimeout, scanOne, type ScanResult } from './evergreen';
import type { WatchItem } from './watchlist-view';

const secs = (ms: number): number => Math.round(ms / 1000);

/** For a page whose whole content is one read (Blast radius, Scanner). */
export function chainTimeoutHtml(ms = CHAIN_TIMEOUT_MS): string {
  return `<div class="error-box chain-timeout" role="status"><p><strong>The chain took too long to answer.</strong> Nothing came back within ${secs(
    ms,
  )} s, so this says nothing about the contract. The testnet RPC may be busy.</p><p><button type="button" class="secondary" data-chain-retry>Try again</button></p></div>`;
}

/** For pages where some rows were read in the browser (Overview, Contracts, TTL decay). */
export function chainTimeoutNoteHtml(count: number, ms = CHAIN_TIMEOUT_MS): string {
  if (count <= 0) return '';
  return `<p class="note chain-timeout" role="status">${count} ${
    count === 1 ? 'contract' : 'contracts'
  } could not be read from the chain within ${secs(
    ms,
  )} s, so ${count === 1 ? 'it stays' : 'they stay'} undetermined. <button type="button" class="linkish" data-chain-retry>Try again</button></p>`;
}

/**
 * Put the note just before `anchor` (replacing an earlier one) and wire its
 * button. An empty note removes it.
 */
export function showChainNote(anchor: HTMLElement, html: string, retry: () => void): void {
  anchor.parentElement?.querySelector(':scope > .chain-timeout')?.remove();
  if (html === '') return;
  anchor.insertAdjacentHTML('beforebegin', html);
  const note = anchor.previousElementSibling as HTMLElement | null;
  note?.querySelector('[data-chain-retry]')?.addEventListener('click', () => {
    note.remove();
    retry();
  });
}

/**
 * Browser scans for rows the engine has not observed yet. Each settles: a
 * result goes into `scans`, any failure leaves the row undetermined. Returns
 * how many timed out, for the note.
 */
export async function scanPending(
  pending: readonly WatchItem[],
  scans: Map<string, ScanResult>,
): Promise<number> {
  let timedOut = 0;
  await Promise.all(
    pending.map((i) =>
      scanOne(i.contractId, 'dataKeys' in i.scope ? (i.scope.dataKeys as readonly string[]) : [])
        .then((s) => void scans.set(i.contractId, s))
        .catch((e: unknown) => {
          if (isChainTimeout(e)) timedOut += 1;
        }),
    ),
  );
  return timedOut;
}
