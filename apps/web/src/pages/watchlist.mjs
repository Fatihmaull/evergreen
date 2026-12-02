/**
 * /dashboard/contracts/ — Contracts (components.md § "Dashboard revamp",
 * Contracts). The watchlist, renamed; /dashboard/watchlist/ 301s here. One
 * line per contract with filter pills and a name/ID filter, and the side
 * panel for detail. Every state is drawn by `watchlist.ts` from the API.
 */
import { skeleton } from '../skeleton.mjs';

export const meta = {
  title: 'Contracts — Evergreen',
  description:
    'Your watched Soroban testnet contracts, one line each, ordered by what needs attention first, with healthy, at risk and undetermined kept apart.',
  active: '/dashboard/contracts/',
  eyebrow: 'Contracts · Stellar testnet',
  heading: 'Contracts',
  script: '/assets/watchlist.js',
  bare: true,
  panel: true,
};

export function render() {
  return `<div class="ov-head">
      <div>
        <h1>Contracts</h1>
      </div>
      <div class="actions"><a class="pill" href="/dashboard/?add=1">Add contract</a></div>
    </div>
    <p class="note" id="cl-status" role="status">${skeleton('list')}</p>
    <noscript><p class="note">This page needs JavaScript to ask the Evergreen API.</p></noscript>
    <div id="cl-body" hidden>
      <div class="toolbar">
        <nav class="filters" id="cl-filters" aria-label="Filter"></nav>
        <input id="cl-q" class="search" type="search" placeholder="Filter by name or ID" aria-label="Filter by name or ID" autocomplete="off" />
      </div>
      <div id="cl-list"></div>
      <p class="note" id="cl-count"></p>
    </div>`;
}
