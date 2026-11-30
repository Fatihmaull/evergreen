/**
 * /dashboard/contract/?c=<id> — one watched contract as a page (Rakha's
 * contract page, #697, laid out as a page per DES, 2026-11-29). Reached from
 * "Open page →" in the Overview and Contracts side panels; nothing else links
 * here. `contract.ts` draws it from `GET /watchlist` and the chain.
 */
import { skeleton } from '../skeleton.mjs';

export const meta = {
  title: 'Contract — Evergreen',
  description:
    'One watched Soroban testnet contract: how long it has left, its health, autopilot, and Extend now.',
  active: '/dashboard/watchlist/',
  eyebrow: 'Contract · Stellar testnet',
  heading: 'Contract',
  script: '/assets/contract.js',
  bare: true,
};

export function render() {
  return `<div class="ov-head">
      <div>
        <p class="eyebrow">Contract</p>
      </div>
      <div class="actions"><a class="pill secondary" href="/dashboard/watchlist/">All contracts</a></div>
    </div>
    <p class="note" id="ct-status" role="status">${skeleton('detail')}</p>
    <noscript><p class="note">This page needs JavaScript to ask the Evergreen API.</p></noscript>
    <div id="ct-body" class="contract-page" hidden></div>`;
}
