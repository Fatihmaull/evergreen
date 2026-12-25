/**
 * /login/ in the browser.
 *
 * WHAT THIS PAGE MAY KNOW, AND WHERE IT KEEPS IT. Everything from a signed-in
 * call lives in this module's variables for the life of the page, and nowhere
 * else: no `localStorage`, no `sessionStorage`, no IndexedDB (API spec #350,
 * "Never `localStorage`"). The session itself is an `HttpOnly` cookie the page
 * cannot read. `test/login-page.test.ts` holds this file to that.
 *
 * WHAT IT CALLS. Only routes #350 states, with only the fields #350 states:
 * `GET /me`, `POST /auth/email/start { email }`, `POST /auth/email/verify
 * { email, code }`, `POST /wallets/challenge { account }`, `POST /wallets
 * { challengeXdr }`. The calls live in `lib/login.ts`, on the shared
 * `lib/api.ts` client, so the page branches on §9's `code` and nothing else.
 *
 * WHERE. Relative `/api/v1/...` on this origin, and never an absolute host.
 * The Pages Function proxies `/api/*` to the API Worker over a service binding
 * (#350 decision B, base path `/api/v1`; CEF on #361), so the session cookie is
 * same-origin. A direct `*.workers.dev` call would be cross-site and the
 * `SameSite=Lax` cookie would not be sent. `API_BASE` in `lib/api.ts` is the one place it lands.
 *
 * WHEN IT IS NOT THERE. Any answer that is not one of #350's answers for that
 * route — a 404 from Pages, an HTML page, JSON without the error envelope, an
 * unknown code, a network error — is reported as `undetermined` with what was
 * received. Nothing is assumed: not "signed out",
 * not "sent".
 *
 * NO MONEY. This page imports `lib/wallet.ts` only; `build.mjs` refuses the
 * build if `wallet-money.ts` reaches this bundle (`LOGIN_FORBIDDEN`).
 */
import { apiRequest } from '../lib/api';
import { esc, short } from '../lib/format';
import {
  linkWallet as postWallet,
  logout,
  readSession,
  requestChallenge,
  startEmail as postEmailStart,
  unlinkWallet,
  verifyEmail as postEmailVerify,
  type Me,
} from '../lib/login';
import {
  CANNOT_TELL_TEXT,
  EMAIL_NOT_SENT_TEXT,
  NOT_SENT_TEXT,
  WRONG_CODE_TEXT,
  createCountdown,
  isCountdownSeconds,
  minutesLeft,
  rateLimitText,
  sentText,
  setCodeFormVisible,
  unlinkOutcomeHtml,
} from '../lib/login-view';
import { networkChoice } from '../lib/network';
import type { NetworkName } from '../../../../packages/shared-types/src/index';
import { createWallet, isWalletFailure, type WalletFailure } from '../lib/wallet';
import { freighterPort } from '../lib/wallet-freighter';
import type { WatchItem } from '../lib/watchlist-view';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/** In memory, for the page's life. Cleared on any UNAUTHENTICATED. */
let me: Me | undefined;
let pendingEmail: string | undefined;
let connected: string | undefined;
/** The network the wallet reported at connect; the link challenge is issued for it. */
let connectedNetwork: NetworkName | undefined;
/** Cancels the running "too many codes" countdown. Set only while the button is locked by one. */
let cancelCooldown: (() => void) | undefined;

/**
 * Where to go after signing in (revamp-all, Fatih 2026-11-30): every link from
 * the website into the dashboard comes here first as `/login/?next=<path>`.
 * Only a dashboard or allowance path on this site is honoured, never another
 * origin.
 */
function nextPath(): string | undefined {
  const raw = new URLSearchParams(window.location.search).get('next');
  if (raw === null) return undefined;
  return /^\/(dashboard|allowance|account)\/[A-Za-z0-9/_-]*$/.test(raw) ? raw : undefined;
}

const STEPS = {
  1: {
    eyebrow: 'Stellar testnet and mainnet',
    sub: 'Your email is your account. Use the same address to sign in or to start one.',
  },
  2: { eyebrow: 'Check your email', sub: '' },
  3: {
    eyebrow: 'Signed in',
    sub: 'You can add contracts to your watchlist with the email sign-in alone. A linked wallet is needed only for autopilot and allowances.',
  },
} as const;

/** The three-step indicator, its label and the line under the heading. */
/**
 * True on /login/ (the website's split-screen sign-in), false on /dashboard/account/
 * (the same controls inside the dashboard shell). One bundle drives both.
 */
const AUTH_FLOW = document.getElementById('steps') !== null;

function setStep(n: 1 | 2 | 3): void {
  if (!AUTH_FLOW) return;
  const alt = document.getElementById('scan-alt');
  if (alt) alt.hidden = n !== 1;
  const bars = $('steps').children;
  for (let i = 0; i < bars.length; i += 1) bars[i]?.classList.toggle('on', i < n);
  $('step-eyebrow').textContent = STEPS[n].eyebrow;
  const sub = $('step-sub');
  sub.textContent = STEPS[n].sub;
  sub.hidden = STEPS[n].sub === '';
  if (n === 2) $('account-h').textContent = 'Enter the code';
}

function undetermined(what: string, detail: string): string {
  return `<div class="panel undetermined"><p><span class="chip undetermined"><span class="shape"></span>undetermined</span> ${esc(
    what,
  )}</p><p class="small muted">${esc(detail)}. ${esc(CANNOT_TELL_TEXT)}</p></div>`;
}

function note(html: string): string {
  return `<div class="panel note"><p>${html}</p></div>`;
}

function signedOut(): void {
  me = undefined;
  $('account-h').textContent = 'Sign in';
  $('account-actions').innerHTML = '';
  $('email-section').hidden = false;
  if (AUTH_FLOW) $('wallet-section').hidden = true;
  setStep(1);
  $('wallet-list').innerHTML = '';
  // On the sign-in screen the heading already says so; the dashboard's account page states it.
  $('session').innerHTML = AUTH_FLOW ? '' : note('You are not signed in.');
}

/** Wallet → contracts whose autopilot it pays for, from the watchlist. Undefined when unread. */
let paysFor: ReadonlyMap<string, number> | undefined;

async function readPaysFor(): Promise<void> {
  const o = await apiRequest<{ items?: unknown }>('/watchlist', { method: 'GET' }).catch(
    () => undefined,
  );
  if (o?.kind !== 'ok' || !Array.isArray(o.data?.items)) return;
  const counts = new Map<string, number>();
  for (const i of o.data.items as WatchItem[]) {
    const payer = i.autopilot?.enabled === true ? i.autopilot.payerWallet : undefined;
    if (typeof payer === 'string') counts.set(payer, (counts.get(payer) ?? 0) + 1);
  }
  paysFor = counts;
  if (me) renderSession();
}

function paysForCell(account: string): string {
  if (paysFor === undefined) return '<span class="none">—</span>';
  const n = paysFor.get(account) ?? 0;
  return n === 0 ? 'no contracts' : `${n} contract${n === 1 ? '' : 's'}`;
}

function renderSession(): void {
  const out = $('session');
  if (me) {
    $('account-h').textContent = 'Account';
    $('account-actions').innerHTML =
      '<button id="logout-button" class="secondary" type="button">Sign out</button>';
    $('email-section').hidden = true;
    $('wallet-section').hidden = false;
    setStep(3);
    const cont = document.getElementById('continue');
    if (cont instanceof HTMLAnchorElement) cont.href = nextPath() ?? '/dashboard/';
    out.innerHTML = `<dl class="kv wide-kv"><div><dt>Email</dt><dd><span class="mono">${esc(me.user.email)}</span></dd></div></dl>`;
    // One Unlink per wallet. The full account rides in a data attribute because
    // `short()` is for reading, not for sending.
    $('wallet-list').innerHTML =
      me.wallets.length === 0
        ? '<p class="note">No wallet linked.</p>'
        : `<table class="list"><thead><tr><th>Wallet</th><th>Pays for</th><th><span class="skip">Unlink</span></th></tr></thead><tbody>${me.wallets
            .map(
              (w) =>
                `<tr><td class="mono">${esc(short(w.account, 4, 4))}</td><td>${paysForCell(w.account)}</td><td class="num"><button class="linkish unlink-button" type="button" data-account="${esc(w.account)}">Unlink</button></td></tr>`,
            )
            .join('')}</tbody></table>`;
    $('logout-button').addEventListener('click', () => void signOut());
    for (const button of $('wallet-list').querySelectorAll<HTMLButtonElement>('.unlink-button')) {
      button.addEventListener('click', () => void unlink(button));
    }
    // Signed in: the code was used. Its form goes, and so does what was typed in it.
    setCodeFormVisible($('code-form'), false);
    $<HTMLInputElement>('code').value = '';
    pendingEmail = undefined;
  }
}

/**
 * Unlink one wallet from this account (`DELETE /wallets/{account}`, §4).
 *
 * It says, every time and in the outcome rather than in a tooltip, that this
 * does not revoke the allowance. The link is to the revoke screen. After a
 * success the session is re-read, so the list shows the server's truth rather
 * than this page's guess at it.
 */
async function unlink(button: HTMLButtonElement): Promise<void> {
  const account = button.dataset['account'];
  const out = $('wallet-result');
  if (!me || !account) return;
  // Disabled for the call: a second click is a second DELETE.
  button.disabled = true;
  const r = await unlinkWallet(account, me.csrfToken);
  if (r.kind === 'undetermined') {
    button.disabled = false;
    out.innerHTML = undetermined('Whether the wallet was unlinked.', r.detail);
    return;
  }
  out.innerHTML = note(unlinkOutcomeHtml(r, esc(short(account))));
  if (r.kind === 'signed-out') signedOut();
  else if (r.kind === 'unlinked' || r.kind === 'not-linked') await loadMe();
  else button.disabled = false;
}

async function signOut(): Promise<void> {
  if (!me) return;
  const r = await logout(me.csrfToken);
  if (r.kind === 'signed-out') {
    signedOut();
  } else if (r.kind === 'csrf-failed') {
    $('session').insertAdjacentHTML(
      'beforeend',
      note('This page was open too long. Reload and try again.'),
    );
  } else {
    $('session').insertAdjacentHTML(
      'beforeend',
      undetermined('Whether you are signed out.', r.detail),
    );
  }
}

async function loadMe(firstLoad = false): Promise<void> {
  const r = await readSession();
  const next = nextPath();
  if (r.kind === 'signed-in' && firstLoad && AUTH_FLOW) {
    // Already signed in: the website's link into the dashboard goes straight
    // there, and a bare /login/ opens the account inside the dashboard.
    window.location.replace(next ?? '/dashboard/account/');
    return;
  }
  if (r.kind === 'signed-out' && !AUTH_FLOW) {
    // The dashboard's account page needs a session; sign-in comes back here.
    window.location.replace('/login/?next=/dashboard/account/');
    return;
  }
  if (r.kind === 'signed-in') {
    me = r.me;
    renderSession();
    void readPaysFor();
  } else if (r.kind === 'signed-out') {
    signedOut();
  } else {
    me = undefined;
    $('session').innerHTML = undetermined('Whether you are signed in.', r.detail);
  }
}

async function startEmail(event: Event): Promise<void> {
  event.preventDefault();
  // A locked button blocks the click; this also blocks Enter in the field.
  if (cancelCooldown !== undefined) return;
  const email = $<HTMLInputElement>('email').value.trim();
  const out = $('email-result');
  const button = $<HTMLButtonElement>('email-button');
  button.disabled = true;
  try {
    const r = await postEmailStart(email);
    if (r.kind === 'sent') {
      pendingEmail = email;
      setCodeFormVisible($('code-form'), true);
      setCodeFormVisible($('email-form'), false);
      setStep(2);
      document.querySelector<HTMLInputElement>('#codes input')?.focus();
      out.innerHTML = note(sentText(esc(email)));
    } else if (r.kind === 'rate-limited') {
      out.innerHTML = note(rateLimitText(r.retryAfterSeconds));
      // Only a server-given number drives a countdown. Without one the button stays usable.
      if (isCountdownSeconds(r.retryAfterSeconds)) lockUntilRetryAfter(r.retryAfterSeconds);
    } else if (r.kind === 'not-sent') {
      out.innerHTML = note(`${NOT_SENT_TEXT}</p><p class="small muted">${esc(r.detail)}.`);
    } else if (r.kind === 'email-not-sent') {
      out.innerHTML = note(EMAIL_NOT_SENT_TEXT);
    } else {
      out.innerHTML = undetermined('Whether a code was sent.', r.detail);
    }
  } finally {
    if (cancelCooldown === undefined) button.disabled = false;
  }
}

/** Keeps "Email me a code" disabled for the server's `Retry-After`, then frees it at 0. */
function lockUntilRetryAfter(seconds: number): void {
  const out = $('email-result');
  const button = $<HTMLButtonElement>('email-button');
  let shownMinutes = minutesLeft(seconds);
  button.disabled = true;
  cancelCooldown = createCountdown(seconds, {
    onTick: (left) => {
      // The sentence counts whole minutes; rewrite it only when that number changes,
      // so a screen reader is not told something new every second.
      if (minutesLeft(left) === shownMinutes) return;
      shownMinutes = minutesLeft(left);
      out.innerHTML = note(rateLimitText(left));
    },
    onDone: () => {
      cancelCooldown = undefined;
      out.innerHTML = '';
      button.disabled = false;
    },
  });
}

async function verifyEmail(event: Event): Promise<void> {
  event.preventDefault();
  const out = $('email-result');
  const r = await postEmailVerify(pendingEmail ?? '', $<HTMLInputElement>('code').value.trim());
  if (r.kind === 'verified') {
    out.innerHTML = '';
    await loadMe();
  } else if (r.kind === 'code-invalid') {
    document.getElementById('codes')?.classList.add('bad');
    out.innerHTML = note(WRONG_CODE_TEXT);
  } else {
    out.innerHTML = undetermined('Whether you are signed in.', r.detail);
  }
}

/** The sentence for each kind. Copy lives here, on the screen, not in the primitive (#327). */
function walletSentence(f: WalletFailure): string {
  switch (f.kind) {
    case 'not-installed':
      return 'Varial is not installed in this browser, or this page cannot see it.';
    case 'locked':
      return 'Varial is locked. Unlock it and try again.';
    case 'not-connected':
      return 'Varial did not share an account with this page. It may be locked or not yet allowed; this page cannot tell which.';
    case 'wrong-network':
      return `Varial is on a different network (it reports “${esc(f.reported)}”). Switch it to testnet or mainnet.`;
    case 'account-mismatch':
      return `Varial's active account is <span class="mono">${esc(short(f.reported))}</span>, not <span class="mono">${esc(short(f.expected))}</span>. Switch account, or connect again.`;
    case 'rejected':
      return 'You declined in Varial. Nothing was signed.';
    case 'timeout':
      return 'Varial did not answer in time. Nothing was signed by this page.';
    case 'unavailable':
      return `Varial could not be reached: ${esc(f.detail)}.`;
  }
}

const port = freighterPort();
const wallet = createWallet(port);

/**
 * Testnet or mainnet, from the passphrase the wallet reports. A link proves who
 * holds the key, and the key is the same on both, so either works and the user
 * is never asked to switch (fatih, 25 Dec 2026). Anything else (Futurenet, a
 * local network) has no answer here.
 */
function linkableNetwork(passphrase: string): NetworkName | undefined {
  for (const name of ['testnet', 'mainnet'] as const) {
    if (networkChoice(name).passphrase === passphrase) return name;
  }
  return undefined;
}

async function connectWallet(): Promise<void> {
  const out = $('wallet-result');
  const r = await wallet.connect();
  if (isWalletFailure(r)) {
    out.innerHTML = note(walletSentence(r));
    return;
  }
  const reported = await wallet.reportedNetwork();
  if (isWalletFailure(reported)) {
    out.innerHTML = note(walletSentence(reported));
    return;
  }
  const name = linkableNetwork(reported.passphrase);
  if (name === undefined) {
    out.innerHTML = note(walletSentence({ kind: 'wrong-network', reported: reported.passphrase }));
    return;
  }
  connected = r.account;
  connectedNetwork = name;
  out.innerHTML = note(
    `Connected: <span class="mono">${esc(r.account)}</span>, on ${name}. Not linked yet: linking needs you to be signed in, and a signature.`,
  );
}

async function linkWallet(): Promise<void> {
  const out = $('wallet-result');
  if (!connected || !connectedNetwork) {
    out.innerHTML = note('Connect Varial first.');
    return;
  }
  if (!me) {
    out.innerHTML = note('Sign in with your email first: a wallet is linked to an account.');
    return;
  }
  const net = networkChoice(connectedNetwork);
  const challenge = await requestChallenge(connected, me.csrfToken, undefined, net.name);
  if (challenge.kind === 'signed-out') {
    signedOut();
    out.innerHTML = note('Your session ended. Sign in again, then link.');
    return;
  }
  if (challenge.kind !== 'challenge') {
    out.innerHTML = undetermined('Whether a sign-in challenge can be issued.', challenge.detail);
    return;
  }
  const { challengeXdr, networkPassphrase } = challenge.challenge;
  if (networkPassphrase !== net.passphrase) {
    out.innerHTML = note(
      'The service issued a challenge for a different network than this site reads. Nothing was signed.',
    );
    return;
  }
  // Signs on the network the wallet was on at connect, and still checks that it
  // is: a switch in between says so instead of signing for the other network.
  const signed = await createWallet(port, { network: net }).signTransaction(challengeXdr, {
    networkPassphrase,
    address: connected,
  });
  if (isWalletFailure(signed)) {
    out.innerHTML = note(walletSentence(signed));
    return;
  }
  const linked = await postWallet(signed.signedXdr, me.csrfToken);
  switch (linked.kind) {
    case 'linked':
      out.innerHTML = note(`Linked: <span class="mono">${esc(connected)}</span>.`);
      await loadMe();
      return;
    case 'linked-elsewhere':
      out.innerHTML = note('This wallet is already linked to a different account.');
      return;
    case 'challenge-invalid':
      out.innerHTML = note('The signing request expired. Try linking again.');
      return;
    case 'csrf-failed':
      out.innerHTML = note('This page was open too long. Reload and try again.');
      return;
    case 'signed-out':
      signedOut();
      out.innerHTML = note('Your session ended. Sign in again, then link.');
      return;
    case 'undetermined':
      out.innerHTML = undetermined('Whether the wallet was linked.', linked.detail);
  }
}

/**
 * The eight boxes on the sign-in screen write into the one #code field the
 * verify call reads: type or paste, and focus moves on; Backspace moves back.
 */
function wireCodeBoxes(): void {
  const group = document.getElementById('codes');
  if (!group) return;
  const boxes = [...group.querySelectorAll<HTMLInputElement>('input')];
  const sync = (): void => {
    $<HTMLInputElement>('code').value = boxes.map((b) => b.value).join('');
    group.classList.remove('bad');
  };
  boxes.forEach((box, i) => {
    box.addEventListener('input', () => {
      box.value = box.value.replace(/\D/g, '').slice(-1);
      if (box.value && boxes[i + 1]) boxes[i + 1]?.focus();
      sync();
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && boxes[i - 1]) boxes[i - 1]?.focus();
    });
    box.addEventListener('paste', (e) => {
      const digits = (e.clipboardData?.getData('text') ?? '')
        .replace(/\D/g, '')
        .slice(0, boxes.length);
      if (!digits) return;
      e.preventDefault();
      digits.split('').forEach((d, k) => {
        const b = boxes[k];
        if (b) b.value = d;
      });
      (boxes[digits.length] ?? boxes[boxes.length - 1])?.focus();
      sync();
    });
  });
  document.getElementById('change-email')?.addEventListener('click', () => {
    setCodeFormVisible($('code-form'), false);
    setCodeFormVisible($('email-form'), true);
    $('email-result').innerHTML = '';
    $('account-h').textContent = 'Sign in';
    setStep(1);
    $<HTMLInputElement>('email').focus();
  });
  document.getElementById('resend-code')?.addEventListener('click', () => {
    void startEmail(new Event('submit'));
  });
}

wireCodeBoxes();
$('email-form').addEventListener('submit', (e) => void startEmail(e));
$('code-form').addEventListener('submit', (e) => void verifyEmail(e));
$('connect-button').addEventListener('click', () => void connectWallet());
$('link-button').addEventListener('click', () => void linkWallet());
void loadMe(true);
