/**
 * The inclusion fee the site bids on the Soroban transactions it builds
 * (approve, revoke, tip), in stroops.
 *
 * `BASE_FEE` (100) is the network minimum, and on mainnet it is often not
 * enough: on 26 Dec 2026 `getFeeStats` put every Soroban percentile from p10 to
 * p99 at 200 or more, and an approve that bid 100 was accepted as PENDING,
 * never included, and dropped when its time bound passed (bb2ca496…).
 *
 * 1,000 stroops (0.0001 XLM) is the same bid as the scheduler's
 * `INCLUSION_FEE` in `apps/scheduler/src/hosted-chain.ts`. It is a maximum:
 * under surge pricing a transaction pays the ledger's clearing fee, not its bid.
 */
export const SOROBAN_INCLUSION_FEE = '1000';
