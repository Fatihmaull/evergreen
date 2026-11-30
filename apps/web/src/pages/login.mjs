/**
 * /login/ — email sign-in and wallet linking (PH2-E3-01).
 *
 * The API this page calls (`PH2-E2-04`) is implemented in `apps/api/src/auth`.
 * Where it is not fully configured its auth routes answer
 * `503 UPSTREAM_UNAVAILABLE` (`docs/API.md` §1), and the page says nothing was
 * sent. When the page cannot read an answer from the API at all (a 404, an HTML
 * page, a network error, an unknown code), it renders `undetermined`, never a
 * mocked success and never a disabled control standing in for one
 * (`claims-and-copy.md`, "Wallet connect, sign-in, accounts"). The one disabled
 * control is the "Email me a code" button during a `Retry-After` countdown the
 * server asked for.
 */
export const meta = {
  title: 'Sign in — Evergreen',
  description:
    'Sign in with your email to keep a watchlist, and link a Freighter wallet by signing a sign-in challenge. Stellar testnet.',
  active: '/login/',
  eyebrow: 'Settings',
  heading: 'Sign in',
  // revamp-all (Fatih, 2026-11-30): the split-screen flow from the approved
  // preview. Three steps: email, the code, then an optional wallet. The ids
  // are the ones login.ts has always driven; only the layout around them moved.
  layout: 'auth',
};

const ARROW =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12H18.5M12 5L19 12L12 19"/></svg>';
const FLAG =
  '<svg width="20" height="10" viewBox="0 0 20 10" aria-hidden="true"><path d="M15 0L20 5L15 10H0V0L15 0Z" fill="currentColor"/></svg>';

export function render() {
  return `<div class="steps" id="steps" aria-hidden="true"><i class="on"></i><i></i><i></i></div>
    <p class="eb"><span class="fl">${FLAG}</span><span id="step-eyebrow">Stellar testnet</span></p>
    <h1 id="account-h">Sign in</h1>
    <p class="sub" id="step-sub">Your email is your account. Use the same address to sign in or to start one.</p>
    <div class="actions" id="account-actions"></div>
    <div id="session" aria-live="polite"><p class="hint">Checking whether you are signed in…</p></div>
    <section id="email-section" aria-label="Email">
      <form id="email-form">
        <label class="l" for="email">Email address</label>
        <input id="email" class="in" type="email" autocomplete="email" spellcheck="false" required placeholder="you@example.com" />
        <button id="email-button" class="btn p full" type="submit">Email me a code</button>
        <p class="hint">A one-time code, valid for a limited time and usable once.</p>
      </form>
      <form id="code-form" hidden style="display: none">
        <label class="l" for="code">The code from the email</label>
        <input id="code" class="in code" type="text" inputmode="numeric" autocomplete="one-time-code" spellcheck="false" maxlength="8" required placeholder="00000000" />
        <button id="code-button" class="btn p full" type="submit">Sign in</button>
      </form>
      <div id="email-result" aria-live="polite"></div>
      <div class="or">or</div>
      <a class="alt-btn" href="/dashboard/scanner/"><div><b>Just scan a contract</b><span>You need no key and no account to scan.</span></div>${ARROW}</a>
    </section>
    <section id="wallet-section" aria-labelledby="wallets-h" hidden>
      <h2 id="wallets-h">Wallets</h2>
      <div id="wallet-list"></div>
      <div class="wal">
        <button id="connect-button" class="btn s" type="button">Connect Freighter</button>
        <button id="link-button" class="btn p" type="button">Link this wallet</button>
      </div>
      <div id="wallet-result" aria-live="polite"></div>
      <p class="hint">Linking needs your wallet's signature. Signing in with email cannot move XLM.</p>
      <details>
        <summary>What linking signs</summary>
        <p>Only a signature from your own wallet ever can move XLM. Signing in again does not resume anything that spends: autopilot and allowances need a new signature from your wallet first.</p>
        <p>You can add contracts to your watchlist with the email sign-in alone. A linked wallet is needed only for autopilot and allowances.</p>
        <p>Linking proves you control a Stellar account. Freighter will ask you to sign a sign-in challenge: a transaction with sequence number 0, which the network rejects, so it cannot move anything. Nothing on this page asks your wallet to sign a payment, an allowance or an extension.</p>
        <p id="unlink-allowance-note">Unlinking a wallet from your account does not revoke the allowance it granted Evergreen’s engine: the allowance stays on chain until it is revoked or reaches its expiry ledger. <a href="/allowance/">Revoke it on the allowance page</a>.</p>
      </details>
      <a class="btn p full" id="continue" href="/dashboard/">Continue to dashboard</a>
    </section>`;
}
