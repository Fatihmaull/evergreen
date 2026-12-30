# `@evergreen/scheduler`

The scheduler Worker of `PH2-E4-04`: **Stage 0**, a heartbeat, and **Stage 1**, a read-only, dry-run evaluation of the autopilot plan. Design and the reasons for each choice: [`docs/PH2-E4-04-SCHEDULER-DESIGN.md`](../../docs/PH2-E4-04-SCHEDULER-DESIGN.md).

**By default it signs nothing, submits nothing and holds no key.** Each tick reads the chain's latest ledger and records it in `scheduler_ticks` (migration 0005). That row is what the scheduler gap, DoD-2's check and `THRESHOLD_FLOOR_LEDGERS` are measured from. **Stage 2, the money step, is here but dry-run** unless `HOSTED_MODE=live` with `ENGINE_SECRET` (see below).

## What it does

| Trigger | Where | What |
|---|---|---|
| Cron, every 15 minutes | **production only** | One tick |
| `POST /tick` with `Authorization: Bearer <TICK_TOKEN>` | the preview scheduler, which has **no cron** | One tick |
| `GET /health` | both | `{ ok, service, environment, commit }` |

The Neon allowance is per **project** (100 CU-hours), so two branches ticking every 15 minutes would not fit. `/tick` does not exist unless `TICK_TOKEN` is set.

A tick: ask the RPC for its network and refuse anything but the testnet passphrase, ask for the latest ledger, `INSERT INTO scheduler_ticks (observed_ledger, rpc_ms, ok) VALUES ($1, $2, true)`, where `rpc_ms` is the time both RPC calls took. **A failed tick writes a row too** (migration 0010): `ok = false`, `observed_ledger` NULL, and `rpc_ms` only if every RPC call returned (NULL when one never did). A failed row is not a heartbeat, so everything that means "the scheduler is alive" reads `WHERE ok`. Failures are logged by **code only** (`RPC_UNREACHABLE`, `RPC_BAD_RESPONSE`, `NETWORK_MISMATCH`, `DB_FAILED`, `NOT_CONFIGURED`, or `INTERNAL` for a fault of ours), never by message, because an RPC or database error can carry a key. A failed tick is thrown, so the platform records the run as failed.

After a successful heartbeat, and before Stage 1, the tick calls `public.prune_auth_tables()` (#421, migration 0014) with no argument, so the function's default retention of one day applies. Cron runs it when the UTC minute of `scheduledTime` is `0` (the production and preview crons are `*/15`); a manual `POST /tick` always runs it. The call uses the tick's `sql.query`, not `readOnlyQuery`. Success logs `scheduler.prune` with `challengesDeleted` and `countersDeleted`. A database failure logs `scheduler.prune_failed` with `code: 'PRUNE_FAILED'` and does not fail the tick. `eg_scheduler` has `EXECUTE` on the function and no grant on the auth tables.

## Stage 1: evaluation (read-only, dry-run)

After a heartbeat is recorded, the tick reads the testnet autopilot plan with the engine's own queries (`PgTenantStore` and `planTenantsFromStore`, #440) and logs `scheduler.evaluate` with **counts only**: `payers`, `items`, `itemsWithoutBudget`, `dryRun: true`. It enqueues nothing and writes nothing. A failure is logged as `scheduler.evaluate_failed` with a code (`EVAL_DB_FAILED`, `EVAL_WRITE_REFUSED`) and does not fail the tick, because the heartbeat has already measured the gap. **Stage 1b: due-ness.** The evaluation then reads each planned item's entries from the chain with core's `scanContracts` (JSON-RPC `getLedgerEntries` over `fetch`, at most 200 keys per read, each read cut at 10 s, on the RPC the tick just verified as testnet) and adds `due: { due, notDue, expired, undetermined }` to the log. An item is due when every watched entry has a known TTL and the smallest remaining is at or below its `threshold_ledgers`; a failed, partial or unknown read is `undetermined`, never either answer; an ended TTL is `expired` (an extend cannot revive it). Still nothing is written, signed or queued.

What it reads, all inside 0008's `eg_scheduler` grants: `watch_items` (the twelve granted columns), `wallets (network, account, user_id, linked_at)`, `users (id, reactivated_at, deactivated_at)`, `jobs` and `fee_ledger` (table-level `SELECT`).

**Two locks against a write.** 0008 lets this role insert into `jobs` and `fee_ledger` for Stage 2, so the grants alone would not stop an evaluation that wrote. `readOnlyQuery` refuses any statement that is not a single `SELECT` before it reaches the driver. `test/evaluate.pglite.test.ts` runs the evaluation as `eg_scheduler` with 0008 applied, inside a `READ ONLY` transaction, and shows that removing the wrapper lets a job insert through.

The engine is imported by file (`@evergreen/engine/dist/…`), not through its index, which also exports channels that import `node:crypto`.

## Stage 2: the money step (dry-run unless switched on)

After the dry-run tenant pass (cut at 120 s), the tick runs `src/hosted-run.ts`:

1. **Enqueue** one autopilot job per due item with budget (`jobs_autopilot_uq`, window = `floor(ledger / 180)`), never while the same (user, contract) already has a `queued` or `pulled` job.
2. **Resume or start** open jobs oldest first through PH2-E4-02's `runHostedJob`: preflight, one SEP-41 `transfer_from` of rent + fee + margin, `ExtendFootprintTTL` paid by the engine, reconcile, refund of the excess by native payment. **At most 3 jobs per tick, none started after 300 s**, one after another, since one engine account signs everything.
3. Log `scheduler.money` with counts only (`due`, `enqueued`, `jobs`, `submitted`, `refunded`, `shortfall`, `preflightFailed`, `failed`, `orphaned`, `deadlineHit`).

**Safe to interrupt.** Each save writes the job's state and its ledger rows in one transaction (`src/hosted-store.ts`), and each chain step records its transaction hash and `maxTime` in the 0006 columns before sending (`src/hosted-chain.ts`). A resumed step asks the chain about that hash first and never sends a second pull or refund for the same job. A queued job whose item left the plan is closed as `preflight-failed`; a *pulled* one is counted as `orphaned` for an operator.

**Dry-run** (the default, and whenever the key is missing or malformed) only counts `due`: no database write, no chain call. Tests: `test/hosted-store.pglite.test.ts` (as `eg_scheduler` under 0008 + 0012 + 0013 + 0016), `test/hosted-chain.test.ts` (idempotency with a fake RPC).

## Settings (for the Worker config, which DevOps owns)

| Name | Kind | Needed | Meaning |
|---|---|---|---|
| `DATABASE_URL` | secret | yes | The scheduler's **own role**, never the owner's |
| `SOROBAN_RPC_URL` | var | no | Defaults to the testnet RPC in core. Another network's RPC is refused by passphrase |
| `TICK_TOKEN` | secret | preview only | Turns on `POST /tick` |
| `ENVIRONMENT` | var | yes | `production` or `preview` |
| `DEPLOY_COMMIT` | var | yes | Injected by the deploy workflow, as for the API (#462) |
| `HOSTED_MODE` | var | no | `live` turns the money step on; anything else is dry-run. Fatih decides per environment |
| `ENGINE_SECRET` | secret | live only | The testnet engine account's S-key (PH2-E4-03), never the treasury's. Fatih runs `wrangler secret put` himself |
| `ALLOWANCE_RETRY_MARGIN_STROOPS` | var | live only | The retry margin in stroops. No default: unset means every preflight fails `margin-unset` and nothing is pulled |
| `HOSTED_MAX_JOBS_PER_TICK` | var | no | 1–10, default 3 |
| `HOSTED_MODE_MAINNET` | var | no | Fase B3c. `live` turns on a **separate** mainnet money pass after the testnet one; anything else, or any of the four below missing, is dry-run and reads nothing |
| `MAINNET_ENGINE_SECRET` | secret | mainnet live only | The mainnet engine account's S-key. Refused if equal to `ENGINE_SECRET`. Fatih pipes it in, never pasted |
| `MAINNET_ENGINE_RPC_URL` | secret | mainnet live only | A keyed `https:` mainnet RPC for the money path; must report the mainnet passphrase. The public keyless `MAINNET_RPC_URLS` are for reads only and never move money |
| `MAINNET_MAX_PULL_PER_JOB_STROOPS` | var | mainnet live only | Hard cap on one mainnet pull, at most 10,000,000 (1 XLM, code ceiling) |
| `MAINNET_MAX_PULL_PER_DAY_STROOPS` | var | mainnet live only | Hard cap on mainnet pulls in a rolling 24 hours, at most 50,000,000 (5 XLM, code ceiling). Reached, the pass starts no new pull; jobs already pulled still finish and refund |
| `MAINNET_ALLOWANCE_RETRY_MARGIN_STROOPS` | var | mainnet live only | The mainnet retry margin. No default, as for testnet |

There is no `wrangler.jsonc` in this package yet: the Worker name, the cron expression and the bindings are DevOps' (design §8). Import `NETWORKS` from core costs about 400 bytes in a bundle (the Stellar SDK is tree-shaken out).

## The database role needs very little

The tick needs **`INSERT (observed_ledger, rpc_ms, ok)` on `scheduler_ticks`, and nothing else** (0010 sets exactly this):

- **No `SELECT`.** So the statement has **no `RETURNING`**: `RETURNING id` needs `SELECT` on `id`, and the alert on a missing heartbeat must not run on the scheduler.
- **Not `ticked_at`.** It takes its default, the database clock. Granting it would let a compromised scheduler write its own heartbeat time and so forge the DoD-2 evidence. Postgres needs no privilege on a column that takes its default.

`test/heartbeat.pglite.test.ts` applies the real 0010 over 0008's grant and runs the tick on a real Postgres engine as exactly that role.

## Develop

```
pnpm build && pnpm exec vitest run apps/scheduler
```

No Node types are available to this package on purpose (`tsconfig.json`), so a stray `Buffer` or `process` fails typecheck instead of failing at the edge.
