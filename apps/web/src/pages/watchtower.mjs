/**
 * /dashboard/watchtower/ — Watchtower (fatih, 24 Dec 2026). The mainnet
 * contracts a large share of Stellar DeFi depends on, read by this browser
 * from mainnet: a table, or one card per protocol, and the Contracts side
 * panel on click with Scan in Scanner and Add to my watchlist. Drawn by
 * `watchtower.ts`; the committed read in `data/watchtower.json` shows first,
 * labelled with its ledger, until the live read answers.
 */
import { skeleton } from '../skeleton.mjs';

export const meta = {
  title: 'Watchtower — Evergreen',
  description:
    'The mainnet Soroban contracts Stellar DeFi runs on (Blend, Soroswap, Aquarius, DeFindex, USDC), read live: which entry ends first and when. Read-only, no wallet, no signup.',
  active: '/dashboard/watchtower/',
  eyebrow: 'Watchtower',
  heading: 'Watchtower',
  script: '/assets/watchtower.js',
  bare: true,
  panel: true,
};

export function render() {
  return `<div class="ov-head">
      <div>
        <h1>Watchtower</h1>
        <p class="ov-sub">The contracts Stellar DeFi runs on, read from mainnet by this browser. Their teams renew them, not Evergreen.</p>
      </div>
      <div class="actions"><a class="pill secondary" href="/dashboard/scanner/?network=mainnet">Scan your own contract</a></div>
    </div>
    <p class="note" id="wt-status" role="status">${skeleton('list')}</p>
    <noscript><p class="note">This page needs JavaScript to read mainnet.</p></noscript>
    <div id="wt-body" class="stack" hidden>
      <div id="wt-stats"></div>
      <div class="toolbar">
        <nav class="filters" id="wt-filters" aria-label="Filter"></nav>
        <nav class="filters" id="wt-views" aria-label="View"></nav>
      </div>
      <div id="wt-list"></div>
      <p class="note" id="wt-read"></p>
    </div>`;
}
