/**
 * /docs/custody/ — the public custody statement for the hosted autopilot
 * (PH2-E4-06, SOW 2 D1). `claims-and-copy.md` keeps every custody word behind
 * this page: other pages may quote it, not paraphrase it.
 *
 * The exposure section is ADR-007 "The exposure, stated exactly" (#297 §6),
 * restated, not softened. Every other sentence was read from the code at
 * commit f0be0ad (2026-12-14):
 *
 *   fee            packages/core/src/fee.ts (PROVISIONAL_HOSTED_FEE)
 *   margin         apps/scheduler/wrangler.jsonc ALLOWANCE_RETRY_MARGIN_STROOPS
 *   float, sweep   packages/core/src/float-sweep.ts, SWEEP_BUFFER_STROOPS, no SWEEP_MODE
 *   engine keys    .github/workflows/engine-key.yml, apps/web/src/lib/allowance.ts
 *   Extend now     apps/api/wrangler.jsonc EXTEND_NOW_PER_USER_CONTRACT_PER_DAY
 *   refusal email  apps/api/src/alerts/refusal-alert.ts
 *   reminders      apps/web/src/lib/allowance-cap.ts RENEWAL_REMINDER_DAYS (shown, not sent)
 *   mainnet        apps/scheduler/src/hosted-run.ts ceilings, docs/ops/mainnet-b3.md
 *
 * When any of those changes, this page changes in the same pull request, with
 * a new date.
 */
export const meta = {
  title: 'Custody statement',
  description:
    'What Evergreen holds for the hosted autopilot, what one job moves, and exactly what a leaked engine key could take.',
  heading: 'Custody statement',
  lead: 'The hosted autopilot spends XLM from your wallet under an allowance you sign. This page says what we hold, what we can move, and the worst case if our key leaked.',
};

export function render() {
  return `
    <p class="provenance">Last updated 14 December 2026, read from the code at commit <span class="mono">f0be0ad</span>. Applies to the hosted autopilot on useevergreen.dev. The self-hosted CLI and engine are covered by <a class="site-more" href="/docs/reference/security/">Security and keys</a>.</p>

    <h2 id="holds">What we hold, and what we do not</h2>
    <ul>
      <li><strong>We hold no balance of yours.</strong> Your XLM stays in your own wallet. There is no deposit and no account with us that holds funds.</li>
      <li><strong>You sign an allowance.</strong> It is a standard token <span class="mono">approve</span> on native XLM, with two limits you choose: an amount (the cap) and an expiry ledger. It names one spender: our engine account.</li>
      <li><strong>We hold one engine key per environment.</strong> Production has its own key, separate from staging and development. Each network has its own key too. Production’s engine accounts are <span class="mono">GAK4TOWXK6OP5YSUSANEEPCOQKT76RMEDWOKBUGB47ZNS3PIGBYYAAWW</span> on mainnet and <span class="mono">GAC65IQMDWKWLYPC7YW2MYHEDJJLD6K3UYGJLVHCY6YEYKENL3RKIWDC</span> on testnet. Check that your wallet names one of these as the spender before you sign.</li>
      <li><strong>The key lives in one place.</strong> It was generated on a build runner, piped straight into a Cloudflare Worker secret, and never printed or written to the repository. The scheduler Worker is the only thing that reads it.</li>
      <li><strong>The engine holds no treasury key.</strong> Fees leave the engine account by a payment to a treasury address. The engine can send there; it cannot spend from there.</li>
    </ul>

    <h2 id="one-job">What one job moves</h2>
    <p>Each extension is one job, and a job is two or three network transactions. Every one of them is listed with its hash on the job in <a href="/dashboard/activity/">Activity</a>.</p>
    <div class="table-wrap"><table>
      <thead><tr><th scope="col">Step</th><th scope="col">What moves</th></tr></thead>
      <tbody>
        <tr><td class="num">Pull</td><td>From your wallet to the engine, under the allowance: the simulated rent, plus our fee, plus a safety margin (100,000 stroops) in case rent rises between simulation and submission.</td></tr>
        <tr><td class="num">Extend</td><td>The engine extends your contract’s TTL and pays the network’s rent from what it pulled.</td></tr>
        <tr><td class="num">Refund</td><td>The unused margin goes back to your wallet in the same job. If the extend fails, the whole pull, fee included, goes back, and you get an email.</td></tr>
      </tbody>
    </table></div>
    <p>
      The fee is <strong>the larger of 2% of the rent and 25,000 stroops</strong> per job. The value is provisional
      until it is re-measured on mainnet. The engine never pays your rent: if the rent charged ever came in above
      what was pulled, the difference is recorded and raised as an operator alert, and it is never collected by a
      second pull.
    </p>

    <h2 id="exposure">If the engine key leaked</h2>
    <p>This is the worst case, stated exactly. Someone holding the engine key would get:</p>
    <ul>
      <li>the engine account’s own balance (the float);</li>
      <li><strong>plus, for every user at once, what remains of each allowance</strong>, until that allowance expires.</li>
    </ul>
    <p>They could not:</p>
    <ul>
      <li>raise any allowance’s amount;</li>
      <li>extend an allowance’s expiry (tested on testnet);</li>
      <li>revive an expired allowance, because the network deletes it;</li>
      <li>spend from an allowance after it is revoked;</li>
      <li>touch anything in your wallet above your remaining allowance.</li>
    </ul>
    <p class="note">
      <strong>The bound is the sum of all outstanding allowances, not any single one.</strong> For you, the bound
      is your remaining allowance. That is why the cap you sign matters more than anything we do.
    </p>

    <h2 id="limits">How we limit that exposure</h2>
    <div class="table-wrap"><table>
      <thead><tr><th scope="col">Control</th><th scope="col">Status today</th></tr></thead>
      <tbody>
        <tr><td class="num">Float cap</td><td>The engine should hold no more than the pulls still in flight plus a 2 XLM buffer (provisional). The scheduler computes this every 15 minutes. The sweep that would send the excess to the treasury is in dry-run, so it is computed and logged but nothing is moved yet. On mainnet the float is kept small by hand and is not counted by the sweep yet.</td></tr>
        <tr><td class="num">Your budgets</td><td>A per-job maximum and a per-30-day maximum, set by you on each contract. A job that would exceed either is refused before any pull.</td></tr>
        <tr><td class="num">Extend now</td><td>Once per contract per user per 24 hours, after a confirmation that shows the cost estimate, and with an email each time.</td></tr>
        <tr><td class="num">Separate keys</td><td>Engine and treasury keys are separate. Each environment has its own engine key, and a mainnet key may never be the testnet key (if they match, the mainnet pass stays in dry-run).</td></tr>
        <tr><td class="num">Mainnet caps</td><td>Production’s mainnet engine pulls at most <strong>0.5 XLM per job</strong> and <strong>2 XLM per 24 hours</strong> across all users, one job every 15 minutes. These sit under hard ceilings in code (1 XLM per job, 5 XLM per 24 hours); raising those is a code change, not a setting.</td></tr>
      </tbody>
    </table></div>

    <h2 id="you-control">What you control</h2>
    <ul>
      <li><strong>Keep the cap small and the expiry short.</strong> The allowance screen estimates a cap from your contracts’ rent. You can choose less.</li>
      <li><strong>Revoke at any time</strong> from <a href="/dashboard/allowance/">Allowance</a> or from your wallet. Revoking is an <span class="mono">approve</span> of 0. It takes effect as soon as the transaction lands, and the autopilot stops.</li>
      <li><strong>A new approve replaces the cap; it does not add to it.</strong> Signing 2 XLM over a remaining 3 XLM leaves 2 XLM, not 5.</li>
      <li><strong>You hear when a job is stopped.</strong> When your budget, your allowance or your balance stops a job, you get one email for that episode, naming what to change. An expired allowance stops the autopilot and tells you; it does not stop silently.</li>
      <li><strong>Expiry reminders.</strong> The allowance screen shows the dates 30, 7 and 1 days before expiry. The reminder email for those dates is not sent yet.</li>
    </ul>

    <h2 id="network">Which network</h2>
    <p>
      <strong>The hosted autopilot runs on Stellar mainnet and testnet.</strong> On mainnet it moves real XLM, under
      the caps above, from 14 December 2026, after a capped canary on staging booked three clean extends. Testnet XLM
      has no value. The allowance screen has a Testnet / Mainnet switch and shows one
      network at a time. An allowance on one network gives nothing on the other.
    </p>

    <h2 id="not-provided">What is not provided</h2>
    <ul>
      <li>No insurance against loss.</li>
      <li>No third-party security audit. An internal audit of the router contract is under way.</li>
      <li>No subsidy: you pay your contract’s rent, and we never pay it for you.</li>
      <li><strong>You do not need us to extend.</strong> Extension is permissionless. Anyone can extend any entry with the <span class="mono">stellar</span> CLI or with our open-source <a href="/docs/cli/extend/">CLI</a> and pay no fee to us. The fee buys the convenience of us running it.</li>
    </ul>

    <h2 id="contact">Reporting a problem</h2>
    <p>
      If you think the engine key, an allowance or a payment is at risk, report it privately through
      <strong>Report a vulnerability</strong> on the repository’s
      <a href="https://github.com/Fatihmaull/evergreen/security/advisories/new" rel="noopener">Security tab</a> (the same address as our <span class="mono">security.txt</span>). Do not post details in a
      public issue. Revoking your allowance is always safe and always yours to do first.
    </p>
  `;
}
