/**
 * /dashboard/allowance/ — the allowance a wallet has granted Evergreen's engine, and its
 * revoke (PH2-E3-05).
 *
 * Three steps and a Stop (components.md § "B, C, D"): the standing line, 1
 * Wallet, 2 Cap, 3 Review and sign, then Turn on autopilot once the chain
 * reads back what was signed. Stop (the revoke, `approve(0)`) sits below a
 * hairline as the secondary, reverse action (#328 decision 1a). It states the allowance's
 * limits rather than custody words (#328 decision 2a). While the engine's
 * spender address is unpublished the page reads nothing and the revoke cannot
 * run; it says so (Rakha, 2026-10-31).
 *
 * The three steps are a wizard (Rakha, #697, taken 2026-11-29): tabs 1. Wallet,
 * 2. Set a limit, 3. Review and turn on, each disabled until the one before is
 * done. The tab names the step, so the step itself has no repeated heading
 * (DES). Everything from #699 and #701 is unchanged inside the steps.
 *
 * Testnet or Mainnet (fase B3d): `#al-network` is shown only where the API's
 * `GET /watchlist` lists mainnet in `autopilotNetworks`. Choosing is a
 * navigation (`?network=`), so a page never holds a wallet, a lock or rows
 * from two networks. Testnet stays the default.
 */
import { skeleton } from '../skeleton.mjs';

export const meta = {
  title: 'Allowance — Evergreen',
  description:
    'Read the native XLM allowance your wallet has granted Evergreen, size and approve one for autopilot, and revoke it with one signature from your own wallet. Stellar testnet.',
  active: '/dashboard/allowance/',
  eyebrow: 'Allowance · Stellar testnet',
  heading: 'Allowance',
  bare: true,
};

export function render() {
  return `<div class="ov-head">
      <div>
        <h1>Allowance</h1>
      </div>
    </div>
    <nav class="filters" id="al-network" aria-label="Network" hidden>
      <a class="filter active" data-al-network="testnet" href="?network=testnet" aria-current="page">Testnet</a>
      <a class="filter" data-al-network="mainnet" href="?network=mainnet">Mainnet</a>
    </nav>
    <div id="al-network-note" aria-live="polite"></div>
    <div id="al-signed-out"></div>
    <section class="next" id="al-next" aria-label="Left to pull"><div><p class="label">Left to pull</p><p class="caption">${skeleton('figure', 'Reading the allowance…')}</p></div></section>
    <section class="facts" id="al-facts" aria-label="Allowance facts"></section>
    <p class="note" id="al-note">Your wallet signs every allowance. Signing in with email cannot move XLM.</p>
    <details id="al-flow" class="block">
      <summary>Change cap</summary>
      <div class="stack al-flow-body">
    <p class="small muted wizard-lead">Autopilot can extend a contract only after you approve a cap. Three steps, then you sign in your wallet.</p>
    <div class="filters wizard-tabs" id="al-steps" role="tablist" aria-label="Setup steps">
      <button type="button" class="filter active" role="tab" data-wizard="0" aria-selected="true" aria-controls="al-wallet">1. Wallet</button>
      <button type="button" class="filter" role="tab" data-wizard="1" aria-selected="false" aria-controls="step-2" disabled>2. Set a limit</button>
      <button type="button" class="filter" role="tab" data-wizard="2" aria-selected="false" aria-controls="al-review" disabled>3. Review and turn on</button>
    </div>
    <section class="stack wizard-step" id="al-wallet" data-wizard-step="0" role="tabpanel" aria-label="1. Wallet">
      <div id="standing" aria-live="polite"><p class="standing-line">Connect a wallet to read its allowance.</p></div>
      <div class="row"><button id="connect-button" class="secondary" type="button">Connect Varial</button></div>
      <div id="wallet-result" aria-live="polite"></div>
      <div class="actions"><button type="button" data-wizard-go="1">Continue</button></div>
    </section>
    <section class="stack wizard-step" id="step-2" data-wizard-step="1" role="tabpanel" aria-label="2. Set a limit" hidden>
      <p class="small muted">One allowance covers every contract on your watchlist that this wallet pays for.</p>
      <div id="cap-rows" aria-live="polite"><div class="prompt" role="status"><p>Connect your wallet to see which contracts it can pay for.</p><div class="prompt-action"><button type="button" data-connect>Connect Varial</button></div></div></div>
      <details id="add-by-id">
        <summary>Add a contract that is not on your watchlist</summary>
        <form id="add-id-form" class="stack" novalidate>
          <label class="field-label" for="add-id-input">Contract ID</label>
          <div class="row"><input id="add-id-input" class="mono" type="text" placeholder="C…" autocomplete="off" spellcheck="false" size="40" /><button type="submit">Add</button></div>
          <p id="add-id-error" class="small field-error" aria-live="polite"></p>
        </form>
      </details>
      <p class="field-label" id="hosted-actions-label">Extends to cover, per contract</p>
      <div class="cap-line">
        <div class="stepper" role="group" aria-labelledby="hosted-actions-label"><button type="button" class="secondary" data-step="-1" aria-label="One extend fewer">−</button><output id="hosted-actions-view" aria-live="polite">2 extends</output><button type="button" class="secondary" data-step="1" aria-label="One extend more">+</button></div>
        <input id="hosted-actions" type="hidden" value="2" />
        <div id="cap-live" class="cap-live" aria-live="polite"><span class="small muted">No cap yet. Choose or add a contract.</span></div>
      </div>
      <p class="small muted">The cap pays for this many extends of each chosen contract.</p>
      <div id="estimate-result" aria-live="polite"></div>
      <div class="actions"><button type="button" class="secondary" data-wizard-go="0">Back</button><button type="button" data-wizard-go="2">Continue</button></div>
    </section>
    <section class="stack wizard-step" id="al-review" data-wizard-step="2" role="tabpanel" aria-label="3. Review and turn on" hidden>
      <div class="card card-pad stack">
        <div id="review" aria-live="polite"></div>
        <div id="sign-row" class="row"><button id="approve-button" type="button" disabled>Sign approve in Varial →</button></div>
        <div id="approve-disclosure" aria-live="polite"></div>
        <p id="sign-help" class="small muted">Your wallet shows the same amount and ledger. If it does not, reject it there.</p>
        <div id="approve-result" aria-live="polite"></div>
      </div>
      <section id="autopilot-step" class="stack" hidden>
        <h2 class="section">Turn on autopilot</h2>
        <div id="autopilot-rows" aria-live="polite"></div>
        <div class="row"><button id="autopilot-button" type="button">Turn on autopilot for these contracts →</button></div>
        <div id="autopilot-result" aria-live="polite"></div>
      </section>
      <div class="actions"><button type="button" class="secondary" data-wizard-go="1">Back</button></div>
    </section>
      </div>
    </details>
    <section class="stack stop-section" id="stop-section" hidden>
      <h2 class="section">Stop</h2>
      <p class="small muted">Revoking is one <span class="mono">approve</span> with amount 0, signed by your wallet. After it lands the engine can pull nothing.</p>
      <div class="row"><button id="revoke-button" class="secondary" type="button" disabled>Revoke allowance</button></div>
      <div id="revoke-result" aria-live="polite"></div>
    </section>
    <details class="block al-how" id="al-how">
      <summary>How this works</summary>
      <div class="stack">
        <div id="reminders" aria-live="polite">
          <p class="small muted">Renewal reminders are at 30, 7 and 1 days before expiry. The expiry is not known yet, so those dates are undetermined. This page does not send them.</p>
        </div>
        <p class="small muted">Rent is simulated in this browser for one extend of each contract. The cap is that rent times how many extends it should cover, plus the provisional fee and the retry margin on each extend. Rent and the fee stay on separate lines. Each extend is one pull: rent, the Evergreen fee and the retry margin.</p>
        <p class="small muted">A new approve replaces the cap: it does not add to it, and it is never access to a contract. The longest expiry this page offers is 3,110,399 ledgers after the ledger the allowance is read at.</p>
        <p class="small muted">The revoke is submitted to <span data-al-net-name>testnet</span>. Unlinking a wallet from your account does not revoke: the allowance stays on chain until it is revoked or reaches its expiry ledger.</p>
      </div>
    </details>`;
}
