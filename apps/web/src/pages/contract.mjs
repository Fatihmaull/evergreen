/**
 * /dashboard/contract/?c= — one contract, as a page rather than only a side panel.
 * The same panel markup (status, time left, autopilot, Extend now, allowance)
 * plus the time-left chart. Remove, rename and Extend now use the shared controllers.
 */
export const meta = {
  title: 'Contract — Evergreen',
  description: 'One watched contract: how long it has left, its health, autopilot, and Extend now.',
  active: '/dashboard/watchlist/',
  eyebrow: 'Contract · Stellar testnet',
  heading: 'Contract',
  script: '/assets/contract.js',
  bare: true,
  panel: true,
};

export function render() {
  return `<div class="ov-head">
      <div>
        <p class="eyebrow">Contract · Stellar testnet</p>
        <h1 id="ct-heading">Contract</h1>
      </div>
      <div class="actions"><a class="pill secondary" href="/dashboard/watchlist/">All contracts</a></div>
    </div>
    <p class="note" id="ct-status" role="status">Asking the Evergreen API…</p>
    <div id="ct-chart" hidden></div>`;
}
