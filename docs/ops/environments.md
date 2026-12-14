# Environments

**Decided by Fatih on 2026-12-08:** three environments. Development is for experiments, staging tests a release, and production serves users. Plan: [Rencana environment Evergreen](https://claude.ai/artifact/McidvWUjHQTiQWfCB4kdJC). Fase A (this page) is infra only, on testnet. Mainnet needs code work first (fase B), because the wallet challenge, the scheduler and the `watch_items` CHECK are testnet-only today.

| | Development | Staging | Production |
|---|---|---|---|
| For | experiments, may break | testing a release, same build as production | users |
| Dashboard | `https://dev.useevergreen.dev` (Pages project `evergreen-dev`, also `evergreen-dev.pages.dev`) | `https://staging.useevergreen.dev` (Pages `evergreen-stellar`, git branch `preview`) | `https://useevergreen.dev` (Pages `evergreen-stellar`, `main`) |
| Old hostnames | none | `preview.useevergreen.dev` and `preview.evergreen-stellar.pages.dev` 301 here (`functions/_middleware.ts`) | `www.useevergreen.dev`, `evergreen-stellar.pages.dev` 301 here |
| API Worker | `evergreen-api-dev` (`--env dev`) | `evergreen-api-preview` (`--env preview`) | `evergreen-api` (top level) |
| Scheduler Worker | `evergreen-scheduler-dev`, hourly, **dry-run** | `evergreen-scheduler-preview`, every 15 min, live on testnet | `evergreen-scheduler`, every 15 min, **live on testnet** (2026-12-12, own engine key) |
| `ENVIRONMENT` var | `development` | `preview` | `production` |
| Neon branch (project `icy-sun-89705623`) | `dev` (`br-old-tooth-aotmfpgz`, child of staging, created 2026-12-08) | `staging` (`br-billowing-waterfall-aoa9ok0v`, named `preview` until 2026-12-08) | `production` (`br-proud-mountain-aon0gpyl`) |
| Deploy | [`dev-deploy.yml`](../../.github/workflows/dev-deploy.yml): a manual run on any ref, or a PR labelled `deploy-dev` | push to `main` (API; Pages via `preview-branch-sync.yml`), scheduler by `scheduler-deploy.yml` target `preview` | push to `main` behind the `production` Environment approval |
| Extend now | on | on | on (2026-12-12) |

Staging keeps the Worker names `*-preview` and `ENVIRONMENT=preview` on purpose: a renamed Worker is a new Worker with none of the old one's secrets, including the testnet engine key.

## Order a change travels

Development (optional) → staging (every merge to `main`) → production (approval). A database migration goes the same way: `dev`, then `staging`, then a snapshot and `production` ([`neon-migrations.md`](neon-migrations.md)).

## Development setup (once)

1. Run **Dev deploy** on `main` with `setup` ticked. It creates the Pages project `evergreen-dev` with its `API` binding to `evergreen-api-dev`, deploys both Workers and the dashboard, and generates `SIGNIN_CODE_PEPPER`, `CHALLENGE_SIGNING_KEY` and `TICK_TOKEN` (values never printed).
2. Run **Domain setup** `attach`, project `evergreen-dev`, name `dev.useevergreen.dev`, content `evergreen-dev.pages.dev`.
3. **Fatih** sets the three values nobody else can see, from a laptop with wrangler logged in:
   ```
   cd apps/api       && npx wrangler secret put DATABASE_URL  --env dev   # Neon branch dev, role eg_api
   cd apps/api       && npx wrangler secret put EMAIL_API_KEY --env dev   # a Resend API key
   cd apps/scheduler && npx wrangler secret put DATABASE_URL  --env dev   # Neon branch dev, role eg_scheduler
   ```
   The connection strings are on the Neon console, branch `dev`, Connect, with the role chosen. Until these are set, sign-in on development answers 503. Without a laptop: **Secret drop** ([`secret-drop.md`](secret-drop.md)) installs them from a sealed envelope.

Development's scheduler stays dry-run. It shares staging's engine spender, and the `dev` database started as a copy of staging's, so a live development engine would act on staging's allowances. Going live there needs its own key in the table below first.

Reset development's data: Neon, branch `dev`, Reset from parent. That copies staging again.

## Engine spender per environment

The allowance screen asks the wallet to approve one engine account, and that environment's scheduler signs with the matching `ENGINE_SECRET`. Each environment has its own, so an allowance approved on one site can only be pulled by that environment's scheduler.

| | Development | Staging | Production |
|---|---|---|---|
| Testnet spender (`TESTNET_ENGINE_SPENDERS`, `apps/web/src/lib/allowance.ts`) | staging's (scheduler dry-run) | `GBNCEF5F…J6AM` (2026-11-23) | `GAC65IQM…IWDC` (2026-12-12, `engine-key.yml` run 48913594272) |
| How the build knows | `EVERGREEN_DEPLOY_ENV=development` (`dev-deploy.yml`) | Pages `CF_PAGES_BRANCH=preview` | Pages `CF_PAGES_BRANCH=main` |

A build that names no environment (CI, local) uses staging's spender. Production's key is made by the **Engine key (testnet)** workflow ([`engine-key.yml`](../../.github/workflows/engine-key.yml), Fatih asked for it to be run for him on 2026-12-11): it refuses to overwrite an existing `ENGINE_SECRET`, pipes the new secret into the Worker without printing it, funds the account with friendbot and prints only the public key. By hand, the same thing is:

```
stellar keys generate evergreen-engine-production --network testnet --fund
stellar keys address evergreen-engine-production          # the public key: put it in TESTNET_ENGINE_SPENDERS.production
stellar keys show evergreen-engine-production | (cd apps/scheduler && npx wrangler secret put ENGINE_SECRET)   # top level = evergreen-scheduler
```

The secret is piped, never pasted into a chat or a shell argument.

## User alert emails (Stage C)

Per-user alerts (refusals, Extend now, refunds) send only when the API's `ALERTS_SEND` is exactly `send`. Recipients are then limited to the `ALERTS_ALLOWLIST` secret, unless `ALERTS_USER_RECIPIENTS` is exactly `all`, which lets every user's own alerts reach them. Operator alerts always go to the allowlist only. Production has both since 2026-12-12 (`ALERTS_SEND` a secret, `ALERTS_USER_RECIPIENTS` a plain var), which is what the "email on every Extend now" safeguard needs.

## Mainnet, step by step (fase B)

| Step | What | Switch | State |
|---|---|---|---|
| B1 | Watch mainnet contracts, read-only: add them to the watchlist, the scheduler records their TTL | API `WATCH_NETWORKS=testnet,mainnet`; scheduler `MAINNET_RPC_URL` (secret, keyed) and/or `MAINNET_RPC_URLS` (plain, public keyless: Lightsail Quasar, then Nodies) | **on in development and staging** (2026-12-10), off in production |
| B2 | Dashboard: choose the network when adding a contract | web | built 2026-12-10: Overview "Add a contract" shows a network choice only where `GET /watchlist` lists mainnet in `watchNetworks`; mainnet rows carry a MAINNET tag, are read by the scheduler only (no browser scan, autopilot, Extend now) |
| B3 | Mainnet wallets, allowance and autopilot, per-network engine key | API, scheduler, web, migration | planned in [`mainnet-b3.md`](mainnet-b3.md) (2026-12-11); B3a migration 0020 applied everywhere (2026-12-13); B3b API `AUTOPILOT_NETWORKS` built, unset everywhere; B3c scheduler mainnet pass built; B3e staging canary passed 3/3 clean (2026-12-14, [`mainnet-canary.md`](mainnet-canary.md)); B3f production mainnet on (2026-12-14, Fatih's card): `AUTOPILOT_NETWORKS`/`WATCH_NETWORKS` `testnet,mainnet`, scheduler caps 0.5 XLM per job and 2 XLM per 24 h, free public RPC (paid RPC is SOW 3, #773) |

