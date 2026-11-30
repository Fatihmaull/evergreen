/** /dashboard/alerts/ — optional alert preferences for a signed-in account (PH2-E2-06). */
import { skeleton } from '../skeleton.mjs';

export const meta = {
  title: 'Alerts — Evergreen',
  description:
    'Turn optional testnet alert emails off or leave them on. Required alerts stay on. This page stores the choice and does not send mail.',
  active: '/dashboard/alerts/',
  eyebrow: 'Settings',
  heading: 'Alerts',
  script: '/assets/alerts.js',
  bare: true,
};

export function render() {
  return `<div class="ov-head">
      <div>
        <h1>Alerts</h1>
      </div>
    </div>
    <div class="alerts stack" id="alerts" aria-live="polite"><p class="fine">${skeleton('rows', 'reading…')}</p><noscript><p class="muted">This page needs JavaScript to ask the Evergreen API.</p></noscript></div>`;
}
