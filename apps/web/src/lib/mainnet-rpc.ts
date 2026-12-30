/**
 * The public keyless mainnet RPC the browser reads and simulates through on
 * /dashboard/allowance/ (fase B3d), and the status bar's mainnet ledger. Lightsail
 * Quasar, the first of the scheduler's `MAINNET_RPC_URLS`, and fine for reads,
 * simulation and one submit a person signs. Callers check it reports the mainnet
 * passphrase before trusting it. The scheduler's money path uses its own keyed RPC.
 *
 * Its own module, with no imports, so `chrome-client.ts` (loaded on every page)
 * can use it without carrying core.
 */
export const MAINNET_WEB_RPC_URL = 'https://rpc.lightsail.network/';
