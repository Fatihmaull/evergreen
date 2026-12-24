/**
 * The dashboard package: the routes this site publishes, and where they come
 * from.
 *
 * The application itself is not here. Its source is `apps/web/src/` and its
 * build is `apps/web/build.mjs`, which renders static HTML plus per-page
 * browser bundles into `apps/dashboard/public/` — the directory the Cloudflare
 * Pages project publishes from `main`. That split exists because the pages are
 * read-only and mostly static; a framework would add a runtime to a site whose
 * heaviest page is one scan form.
 *
 * This file is the route manifest, and it is load-bearing rather than
 * descriptive: `build.mjs` imports it and refuses to finish if the pages it
 * emitted and the routes listed here disagree in either direction. A route
 * added to the build without a line here fails, and so does a line here with
 * no page behind it.
 *
 * **No wallet, no signup, no accounts, and no write path.** Extending a TTL is
 * permissionless, so the site never needs authority over anyone's contract and
 * never asks for any. `W4-D24-04` cut wallet-connect deliberately; there are no
 * disabled controls standing in for it, because a disabled control is a promise
 * with a date on it.
 */

export interface DashboardRoute {
  /** Published path. Cloudflare Pages resolves `/x/` to `x/index.html`. */
  readonly route: string;
  /** What a visitor can do here, in one line. */
  readonly does: string;
  /** Whether the page reads the chain in the browser, or renders committed data at build time. */
  readonly reads: 'live' | 'committed';
}

export const ROUTES: readonly DashboardRoute[] = [
  { route: '/', does: 'The problem, the thesis, and a real scan capture.', reads: 'committed' },
  {
    route: '/dashboard/',
    does: "Signed in: a summary of the person's own contracts, the one that needs attention first, and a side panel per contract. Signed out: the scan field.",
    reads: 'live',
  },
  { route: '/dashboard/scanner/', does: 'The scan panel on its own page.', reads: 'live' },
  {
    route: '/dashboard/watchtower/',
    does: 'The mainnet contracts Stellar DeFi runs on, read live: which entry ends first, as a table or by protocol.',
    reads: 'live',
  },
  {
    route: '/dashboard/contract/',
    does: 'One watched contract as a page: time left, health, autopilot, and Extend now.',
    reads: 'live',
  },
  {
    route: '/dashboard/contracts/',
    does: "A signed-in user's watched contracts, binding expiry first, from the Evergreen API.",
    reads: 'live',
  },
  {
    route: '/dashboard/activity/',
    does: 'The engine jobs and fee ledger for the signed-in user, once the API serves them.',
    reads: 'committed',
  },
  {
    route: '/dashboard/alerts/',
    does: 'Read and edit optional alert preferences. Stores the choice. Does not send mail and does not move XLM.',
    reads: 'live',
  },
  {
    route: '/login/',
    does: 'Sign in by email, and link a Varial wallet by signing a sign-in challenge.',
    reads: 'live',
  },
  {
    route: '/dashboard/account/',
    does: 'Show the signed-in account: its email and linked wallets, unlink a wallet, sign out.',
    reads: 'live',
  },
  {
    route: '/dashboard/allowance/',
    does: 'Read the native XLM allowance a wallet granted the engine, and revoke it with a wallet signature.',
    reads: 'live',
  },
  {
    route: '/dashboard/blast-radius/',
    does: 'Scan several contracts together to resolve what one scan cannot.',
    reads: 'live',
  },
  {
    route: '/dashboard/decay/',
    does: "The signed-in user's watched contracts: one reading each and its projection to zero, until the API keeps observations.",
    reads: 'live',
  },
  {
    route: '/dashboard/decay/evidence/',
    does: 'Recorded TTL observations for all three subjects, with the expiry that happened.',
    reads: 'committed',
  },
  {
    route: '/our-contracts/',
    does: 'What each of A, B and C is for, and which entry binds it. Not linked from the dashboard (fatih, 2026-12-02).',
    reads: 'committed',
  },
  {
    route: '/dashboard/engine/',
    does: 'What the engine did, and what its scheduler actually delivers.',
    reads: 'committed',
  },
  {
    route: '/dashboard/history/',
    does: 'Every extension that happened, with its transaction and fee.',
    reads: 'committed',
  },
  {
    route: '/docs/archival/',
    does: 'State archival, with the network parameters read live.',
    reads: 'live',
  },
  {
    route: '/docs/',
    does: 'What Evergreen is, what it refuses to do, and where to start.',
    reads: 'committed',
  },
  {
    route: '/docs/quickstart/',
    does: 'Scan a real testnet contract in one command, with no key and no account.',
    reads: 'committed',
  },
  {
    route: '/docs/mental-model/',
    does: 'The four kinds of ledger entry, and which endings can be undone.',
    reads: 'committed',
  },
  {
    route: '/docs/glossary/',
    does: 'The words the dashboard uses, one definition each.',
    reads: 'committed',
  },
  {
    route: '/docs/account/',
    does: 'The optional email sign-in, wallet linking and watchlist, as they are today.',
    reads: 'committed',
  },
  {
    route: '/docs/custody/',
    does: 'The custody statement: what the hosted autopilot holds, moves, and could lose.',
    reads: 'committed',
  },
  {
    route: '/docs/cli/',
    does: 'Install, the two commands, and the conventions they share.',
    reads: 'committed',
  },
  {
    route: '/docs/cli/scan/',
    does: "Every flag of `evergreen scan`, generated from the tool's own help text.",
    reads: 'committed',
  },
  {
    route: '/docs/cli/extend/',
    does: 'The write path and every guard between the reader and a submission.',
    reads: 'committed',
  },
  {
    route: '/docs/cli/output/',
    does: 'The human report, and --json for machines.',
    reads: 'committed',
  },
  {
    route: '/docs/cli/exit-codes/',
    does: 'Exit codes 0/1/2/3 and why precedence is 2 > 3 > 1 > 0.',
    reads: 'committed',
  },
  {
    route: '/docs/engine/',
    does: 'What the engine is: a scheduled job that decides, not a daemon.',
    reads: 'committed',
  },
  {
    route: '/docs/engine/config/',
    does: 'evergreen.config.json field by field, printed from the shipped example.',
    reads: 'committed',
  },
  {
    route: '/docs/engine/thresholds/',
    does: 'The warning and act-now tiers, and why the schedule sets the floor.',
    reads: 'committed',
  },
  {
    route: '/docs/engine/guards/',
    does: 'Dry-run by default, the write guard, protected subjects and fee caps.',
    reads: 'committed',
  },
  {
    route: '/docs/engine/notifications/',
    does: 'The three events the engine notifies on, and the channels that do not exist.',
    reads: 'committed',
  },
  {
    route: '/docs/ci/',
    does: 'The GitHub Action: fail a pull request when a contract is close to expiry.',
    reads: 'committed',
  },
  {
    route: '/docs/ci/reference/',
    does: "Every Action input and its output, generated from the Action's own manifest.",
    reads: 'committed',
  },
  {
    route: '/docs/reference/json/',
    does: 'The ScanResult shape, printed from its TypeScript declaration.',
    reads: 'committed',
  },
  {
    route: '/docs/reference/states/',
    does: 'Undetermined, unread and not found — the three ways a scan declines to conclude.',
    reads: 'committed',
  },
  {
    route: '/docs/reference/rent/',
    does: 'How Soroban rent is priced, and the fees this project actually paid.',
    reads: 'committed',
  },
  {
    route: '/docs/reference/errors/',
    does: 'What each failure means and what to do about it.',
    reads: 'committed',
  },
  {
    route: '/docs/evidence/',
    does: 'Every committed evidence bundle, counted at build time.',
    reads: 'committed',
  },
  {
    route: '/docs/reference/security/',
    does: 'Key handling, what the engine enforces, and what is not implemented.',
    reads: 'committed',
  },

  {
    route: '/about/',
    does: 'Who builds this, under which grant, and the method.',
    reads: 'committed',
  },
  {
    route: '/agents/',
    does: 'The agent kit: MCP server, Skill and Stellar CLI plugin, and the unsigned extend.',
    reads: 'committed',
  },
];

/** `/x/` → `x/index.html`, the file the build writes and Pages serves. */
export function pageFor(route: string): string {
  return `${route.replace(/^\/|\/$/g, '')}/index.html`.replace(/^\//, '');
}
