/**
 * The signed-out view of a page that needs an account (Rakha's signed-out
 * views, #697, with DES's fix of 2026-11-29): one sentence and the scan box.
 * No example figure: a blank or a dash where a number goes reads as a
 * reading, so there is none.
 */
import { esc } from './format';

export function signedOutHtml(what: string): string {
  return `<section class="signed-out stack" aria-label="Signed out">
    <div class="signin-line">
      <p>Sign in to see your ${esc(what)}.</p>
      <a class="pill secondary" href="/login/">Sign in</a>
    </div>
    <form class="scan-row" action="/dashboard/scanner/" method="get">
      <label class="skip" for="so-scan-id">Contract ID</label>
      <input id="so-scan-id" name="id" class="search wide mono" type="text" placeholder="Paste a testnet contract ID, C…" spellcheck="false" autocomplete="off" />
      <button type="submit">Scan</button>
    </form>
    <p class="note">No wallet, no signup to scan.</p>
  </section>`;
}
