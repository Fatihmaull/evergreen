import { FONT_PRELOAD, OG_IMAGE, OG_IMAGE_ALT, scriptTag } from './head.mjs';

/**
 * The shell every dashboard and reference page sits inside: sidebar, status bar,
 * footer. It is a build-time template rather than a component, so the pages that
 * need no JavaScript ship none.
 *
 * What the export set had here and this does not: a protocol version number, an
 * RPC latency readout, a ticking UTC clock, a per-byte base rent, and a
 * "Zero-Privilege Node · No Keys" panel. The first three change or are not
 * measured, the fourth is not how rent works, and the last is false — the engine
 * holds a funded testnet fee key.
 */

/**
 * Route → nav. The active item is marked here, not by the client.
 *
 * Dashboard revamp (components.md § "Dashboard revamp: overview", Fatih
 * 2026-11-24): the person's own pages first with no section label, then
 * Tools, then Settings. Our own contracts, engine runs and extension history
 * left the dashboard nav: they are public evidence, not the person's data,
 * and their pages stay reachable from the docs and /about/.
 *
 * Below 960px the same sidebar is a drawer behind a Menu button (Rakha's
 * #697, taken 2026-11-29): same groups, same labels, every item visible.
 *
 * Activity lists the engine's jobs. Until the API serves them its page says
 * so in one line (components.md § "Where the data comes from today").
 */
export const NAV = [
  {
    section: '',
    items: [
      { href: '/dashboard/', label: 'Overview' },
      // The watchlist, renamed (plan v2 #22): /dashboard/watchlist/ 301s here.
      { href: '/dashboard/contracts/', label: 'Contracts' },
      { href: '/dashboard/activity/', label: 'Activity' },
      { href: '/dashboard/allowance/', label: 'Allowance' },
    ],
  },
  {
    section: 'Tools',
    items: [
      { href: '/dashboard/scanner/', label: 'Scanner' },
      // fatih, 2026-12-23: the mainnet Watchtower sits beside Scanner, same flow.
      { href: '/dashboard/watchtower/', label: 'Watchtower' },
      { href: '/dashboard/blast-radius/', label: 'Blast radius' },
      { href: '/dashboard/decay/', label: 'TTL decay' },
    ],
  },
  {
    section: 'Settings',
    items: [
      { href: '/dashboard/alerts/', label: 'Alerts' },
      // "Account" in the static page (fatih, 2026-11-30: a signed-in visitor
      // must never see "Sign in"). chrome.js relabels it "Sign in" only when
      // /me answers 401. /dashboard/account/ sends a visitor without a session through
      // /login/ first.
      { href: '/dashboard/account/', label: 'Account' },
    ],
  },
  {
    // fatih, 2026-11-30: Documentation moves here from Settings, and a link
    // out to Stellar's own developer docs sits beside it.
    section: 'Learn',
    items: [
      { href: '/docs/', label: 'Documentation' },
      { href: 'https://developers.stellar.org/docs', label: 'Learn Stellar', external: true },
    ],
  },
];

const OUT =
  '<svg class="nav-out" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 7h8v8M17 7L7 17"/></svg>';

function navHtml(active) {
  return NAV.map(
    (group) => `<div class="nav-group">
        ${group.section ? `<p class="nav-section">${group.section}</p>` : ''}
        ${group.items
          .map((item) =>
            item.external
              ? `<a class="nav-item external" href="${item.href}" target="_blank" rel="noopener">${item.label}${OUT}<span class="visually-hidden"> (opens in a new tab)</span></a>`
              : `<a class="nav-item${item.href === active ? ' active' : ''}" href="${item.href}"${
                  item.href === active ? ' aria-current="page"' : ''
                }>${item.label}</a>`,
          )
          .join('')}
      </div>`,
  ).join('');
}

/**
 * The status bar carries the networks and the ledger each is on. Evergreen
 * watches and extends on mainnet and testnet in one flow (fatih, 2026-12-25:
 * no separate per-network flows), so the bar names both rather than one
 * network a person must switch to. Each ledger is filled in by a live read
 * that checks the network's passphrase first and says so if it fails; it is
 * never a number baked into the page.
 */
function statusBar(cadence) {
  const net = (name, label) =>
    `<span class="status-item net" data-net="${name}"><span class="dot"></span>${label} <span class="dim">ledger</span> <span class="mono" data-live-ledger="${name}">reading…</span></span>`;
  return `<div class="statusbar">
      ${net('mainnet', 'Mainnet')}
      ${net('testnet', 'Testnet')}
      <span class="status-item dim" title="Measured: ${cadence.value}">Ledger close ≈ 5 s</span>
    </div>`;
}

export function shell({
  title,
  description,
  active,
  eyebrow,
  heading,
  lead,
  body,
  script,
  scriptModule = false,
  path,
  cadence,
  bare,
  panel,
}) {
  if (typeof path !== 'string' || !path.startsWith('/')) {
    throw new Error('shell: every page needs a canonical path');
  }
  // `bare`: the page draws its own head (the revamp's `.ov-head`, with up to
  // two buttons beside the heading). `panel`: the side panel's slot, beside
  // main; the page fills it and sets `body.panel-open`.
  const head = bare
    ? ''
    : `<header class="page-head">
            <p class="eyebrow">${eyebrow}</p>
            <h1>${heading}</h1>
            ${lead ? `<p class="lead">${lead}</p>` : ''}
          </header>`;
  const main = `<main id="main" class="main${bare ? ' overview' : ''}">
          ${head}
          ${body}
        </main>`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Evergreen" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${OG_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${OG_IMAGE_ALT}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="@evergreenTTL" />
    <meta name="twitter:image" content="${OG_IMAGE}" />
    <link rel="canonical" href="${path}" />
    ${FONT_PRELOAD}
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Newsreader:opsz,wght@6..72,400&family=Space+Mono&display=swap" />
    <link rel="stylesheet" href="/assets/styles.css" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
  </head>
  <body class="app">
    <a class="skip" href="#main">Skip to content</a>
    <button type="button" class="nav-toggle" aria-controls="dashboard-nav" aria-expanded="false">Menu</button>
    <div class="nav-backdrop" hidden></div>
    <div class="shell">
      <aside class="sidebar" id="dashboard-nav">
        <a class="brand" href="/">
          <span class="brand-mark" aria-hidden="true"></span>
          <span><span class="brand-name">Evergreen</span><span class="brand-sub">Soroban state</span></span>
        </a>
        <nav aria-label="Sections">${navHtml(active)}</nav>
      </aside>
      <div class="content">
        ${statusBar(cadence)}
        <div class="with-panel">${main}${panel ? `<aside class="panel-side" id="side-panel" aria-label="Details" hidden></aside>` : ''}</div>
      </div>
    </div>
    ${scriptTag('/assets/chrome.js')}
    ${scriptTag('/assets/notices.js')}
    ${script ? scriptTag(script, { module: scriptModule }) : ''}
  </body>
</html>
`;
}
