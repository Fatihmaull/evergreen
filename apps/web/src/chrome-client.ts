/**
 * The only script the shell loads on every page: fill in the live ledger in
 * the status bar, on a phone bring the active nav item into view, and label
 * the sign-in item "Account" when a session exists. No SDK, no core, nothing
 * signed.
 *
 * The bar names mainnet and testnet, each with its own ledger (fatih,
 * 2026-12-26: it said "Soroban testnet" on a product that extends on both).
 * TWO READS per network, and the first is the network. A URL that says testnet
 * proves nothing about what it serves. A ledger number from another network
 * rendered under a network's name is the product's own failure mode — a
 * confident figure with nothing behind it. Rakha found the gap on #345.
 *
 * The URL and the expected passphrase arrive as `define`d literals rather than
 * through `lib/network.ts`, which would pull `resolveNetwork` and core's
 * network table into this bundle: that took it from 495 B to 1.3 KB, and made
 * the first line of this comment false. `build.mjs` reads both from
 * `packages/core/src/networks.ts` and refuses if that file moves, so there is
 * still no passphrase typed anywhere in `apps/`.
 */
import { MAINNET_WEB_RPC_URL } from './lib/mainnet-rpc';
import { sessionProbe } from './lib/session-probe';

declare const __EVERGREEN_RPC_URL__: string;
declare const __EVERGREEN_PASSPHRASE__: string;
declare const __EVERGREEN_MAINNET_PASSPHRASE__: string;

/** The two networks the status bar reads: each with its own RPC and passphrase. */
const READS: Record<string, { rpc: string; passphrase: string }> = {
  testnet: {
    rpc: typeof __EVERGREEN_RPC_URL__ === 'undefined' ? '' : __EVERGREEN_RPC_URL__,
    passphrase: typeof __EVERGREEN_PASSPHRASE__ === 'undefined' ? '' : __EVERGREEN_PASSPHRASE__,
  },
  mainnet: {
    rpc: MAINNET_WEB_RPC_URL,
    passphrase:
      typeof __EVERGREEN_MAINNET_PASSPHRASE__ === 'undefined'
        ? ''
        : __EVERGREEN_MAINNET_PASSPHRASE__,
  },
};

async function call(rpcUrl: string, method: string): Promise<unknown> {
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: method, method }),
  });
  return ((await response.json()) as { result?: unknown }).result;
}

async function fillOne(slot: Element): Promise<void> {
  const name = slot.getAttribute('data-live-ledger') ?? '';
  const read = READS[name];
  const item = slot.closest('.status-item');
  const fail = (text: string): void => {
    slot.textContent = text;
    item?.classList.add('off');
  };
  if (!read || !read.rpc || !read.passphrase) return fail('unavailable');
  try {
    const network = (await call(read.rpc, 'getNetwork')) as { passphrase?: string } | undefined;
    if (network?.passphrase !== read.passphrase) {
      // Say which failure this is. "unavailable" would read as a flaky RPC and
      // send someone looking in the wrong place for an afternoon.
      return fail('wrong network');
    }
    const health = (await call(read.rpc, 'getHealth')) as { latestLedger?: number } | undefined;
    const latest = health?.latestLedger;
    if (typeof latest !== 'number') throw new Error('no latestLedger in response');
    slot.textContent = latest.toLocaleString('en-US');
  } catch {
    fail('unavailable');
  }
}

/** Each network's ledger, read on its own so one slow RPC does not hold the other. */
async function fillLiveLedger(): Promise<void> {
  await Promise.all([...document.querySelectorAll('[data-live-ledger]')].map(fillOne));
}

/** "Try again" on a sentence about the API not answering: read the page again. */
function wireRetry(): void {
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('[data-retry]')) location.reload();
  });
}

/**
 * A line at the foot of the window while the browser is offline, so an empty
 * or failed read is not mistaken for the state of anyone's contracts. Coming
 * back online offers to read again.
 */
function wireOffline(): void {
  let bar: HTMLElement | null = null;
  const show = (html: string): void => {
    if (bar === null) {
      bar = document.createElement('div');
      bar.className = 'offline-bar';
      bar.setAttribute('role', 'status');
      document.body.append(bar);
    }
    bar.innerHTML = html;
  };
  addEventListener('offline', () =>
    show('You are offline. Evergreen cannot read the chain or your account until you reconnect.'),
  );
  addEventListener('online', () => {
    if (bar === null) return;
    show('Back online. <button type="button" class="retry" data-retry>Read again</button>');
  });
  if (!navigator.onLine)
    show('You are offline. Evergreen cannot read the chain or your account until you reconnect.');
}

/**
 * Below 960px the sidebar nav is one strip that scrolls sideways. It opened at
 * its left end on every page, so on Watchlist, Alerts or Allowance the item
 * marking where you are was off screen. Centre it in the strip. The strip
 * scrolls only itself, never the page, and on a desktop (no overflow) this
 * does nothing.
 */
function revealActiveNavItem(): void {
  const active = document.querySelector<HTMLElement>('.sidebar nav .nav-item.active');
  const strip = active?.closest('nav');
  if (!active || !strip || strip.scrollWidth <= strip.clientWidth) return;
  const item = active.getBoundingClientRect();
  const box = strip.getBoundingClientRect();
  strip.scrollLeft += item.left - box.left - (box.width - item.width) / 2;
}

/**
 * The nav says "Account" in the static page, so a signed-in visitor never sees
 * the item read "Sign in" while `GET /me` is in flight (fatih, 2026-11-30).
 * Only a definite 401 relabels it "Sign in". A network failure or a 5xx is not
 * proof of being signed out, so it leaves "Account"; following the link still
 * goes through sign-in when there is no session.
 */
async function labelAccountItem(): Promise<void> {
  const item = document.querySelector<HTMLElement>(
    '.sidebar nav a.nav-item[href="/dashboard/account/"]',
  );
  if (!item) return;
  const session = await sessionProbe();
  if (session.state === 'out') item.textContent = 'Sign in';
}

/**
 * Below 960px the sidebar is a drawer (Rakha, #697). Menu toggles it; the
 * backdrop, Escape and following a link close it.
 */
function wireDrawer(): void {
  const toggle = document.querySelector<HTMLButtonElement>('.nav-toggle');
  const backdrop = document.querySelector<HTMLElement>('.nav-backdrop');
  if (!toggle) return;
  const set = (open: boolean): void => {
    document.body.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (backdrop) backdrop.hidden = !open;
  };
  toggle.addEventListener('click', () => set(!document.body.classList.contains('nav-open')));
  backdrop?.addEventListener('click', () => set(false));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') set(false);
  });
}

wireDrawer();
wireRetry();
wireOffline();
// Start /me before the page script runs, so a watchlist read can see a 401
// and not send its own request.
void sessionProbe();
revealActiveNavItem();
void fillLiveLedger();
void labelAccountItem();
