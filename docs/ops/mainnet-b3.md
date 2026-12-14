# Fase B3: mainnet autopilot, step by step

**Go-ahead (Fatih, 2026-12-11):** "berdasarkan hasil testnet saja, kalau sudah aman maka boleh lanjut ke production dan mainnet". The order is production live on **testnet** first ([`environments.md`](environments.md)), then mainnet on **staging** as a capped canary, then production mainnet. Real XLM moves only after Fatih has seen the canary's books.

## What is testnet-only today

| Where | What | B3 step |
|---|---|---|
| `apps/api/db/schema.sql` `jobs.network`, `watch_items` autopilot CHECK | `network = 'testnet'` | B3a migration (0020) |
| `apps/api/db/0015_alert_ledger_facts.sql` | `entry_ttl_facts`, `allowance_expiry_facts` `CHECK (network = 'testnet')` | B3a migration |
| `apps/api/src/watchlist/routes.ts` | autopilot on a network outside `AUTOPILOT_NETWORKS` is `422 NETWORK_NOT_WRITABLE` | done in B3b (default `testnet`) |
| `apps/api/src/jobs/routes.ts`, `apps/web/src/lib/extend-now.ts` | `POST /jobs` takes `network` from `AUTOPILOT_NETWORKS`; the dashboard posts the row's network | done in B3b, B3d |
| `apps/scheduler/src/hosted-store.ts`, `refusal-hold.ts`, `evaluate.ts` | SQL and plans take the pass's network | done in B3c |
| `apps/scheduler/src/sweep.ts`, `packages/engine/src/float-headroom.ts` | sweep counts testnet only (and sends nothing) | later; no mainnet sweep before the canary books are read |
| `apps/scheduler/src/index.ts`, `hosted-chain.ts` | money path RPC, passphrase and native SAC per network | done in B3c: `MAINNET_ENGINE_RPC_URL` (keyed, secret) must prove the mainnet passphrase |
| `packages/engine/src/money-path.ts`, `packages/core/src/hosted-job.ts` | a job is refused unless its network is the one the pass serves | done in B3c |
| `packages/engine/src/execution.ts`, `packages/core/src/config.ts` | the CLI and self-hosted engine refuse any passphrase but testnet (`WRONG_NETWORK`) | stays: the hosted money path does not use them |
| `apps/web/build.mjs`, `src/lib/network.ts` | the site is built for testnet; `networkChoice('mainnet')` serves the allowance screen and the Extend now dialog | done in B3d |
| `apps/web/src/lib/allowance.ts`, `allowance-cap.ts` | spender table and retry margin per network | done in B3d: `MAINNET_ENGINE_SPENDERS`, `retryMarginFor` |

The wallet link challenge (`apps/api/src/auth/wallet-challenge.ts`) stays on the testnet passphrase: it proves who holds a key, and a G-account is the same account on both networks. Nothing is submitted.

## Steps

| Step | What | Turns money on? |
|---|---|---|
| B3a | Migration `0020_mainnet_network_checks.sql`: allow `mainnet` in the four CHECKs (dev, staging, snapshot, production) | no |
| B3b | API: `AUTOPILOT_NETWORKS` (default `testnet`) gates autopilot and Extend now per network. Turning autopilot on for a mainnet item copies the user's own linked wallet to a mainnet `wallets` row (same G-account, same owner, never another user's); unlinking a wallet removes every network's row | no, unset everywhere |
| B3c | Scheduler: a separate mainnet pass after the testnet one. Live only with `HOSTED_MODE_MAINNET=live`, its own `MAINNET_ENGINE_SECRET` (never the testnet key), a keyed `MAINNET_ENGINE_RPC_URL` that proves the mainnet passphrase, and both caps `MAINNET_MAX_PULL_PER_JOB_STROOPS` (ceiling 1 XLM in code) and `MAINNET_MAX_PULL_PER_DAY_STROOPS` (ceiling 5 XLM). One job per tick. Variables in `apps/scheduler/README.md` | no, until the secret and the mode are set |
| B3d | Web: mainnet allowance screen (approve and revoke against the mainnet engine spender), network shown on every amount. **Built 2026-12-14:** `/dashboard/allowance/?network=mainnet` (Testnet/Mainnet choice shown only where `GET /watchlist` lists mainnet in `autopilotNetworks`); spender per deployment in `MAINNET_ENGINE_SPENDERS` (staging, production); reads, simulates and submits through `rpc.lightsail.network` after the passphrase check; autopilot and Extend now offered on mainnet rows where the item says `autopilotWritable` | no |
| B3e | **Canary on staging** (runbook: [`mainnet-canary.md`](mainnet-canary.md)): one contract of Fatih's, Fatih's own mainnet wallet, allowance at most 5 XLM, per-job cap 0.5 XLM. Run until 3 extends book with 0 unexplained and 0 subsidy | **yes, capped** |
| B3f | Production mainnet: the same switches on `evergreen-scheduler` / `evergreen-api`, after Fatih reads the canary books | **yes** |

## Only Fatih

- A mainnet engine keypair per environment (staging, then production): **Mainnet engine key** workflow makes it on a runner and installs `MAINNET_ENGINE_SECRET` (never printed). Fatih funds the printed public key with a small XLM float (start: 10 XLM).
- A keyed mainnet RPC for the money path (the public keyless RPCs from B1 are rate-limited with no SLA; fine for reads only): Fatih signs up with a provider; the URL goes in as `MAINNET_ENGINE_RPC_URL` through **Secret drop** ([`secret-drop.md`](secret-drop.md)).
- The canary wallet's `approve` in Freighter, and the go for B3e and B3f.
