# PH2-E2-03 schema: apply candidate for Neon preview

`apps/api/db/schema.sql` is the apply candidate for the Neon `preview` database (Rakha, [#385](https://github.com/Fatihmaull/evergreen/issues/385#issuecomment-6357468666)). It is plain Postgres. Smoke-tested on a throwaway Postgres 17 container; not applied to Neon yet. Apply after this PR merges.

Preview may connect as the database owner. A least-privilege application role, and grants that make `fee_ledger` append-only (no `UPDATE` or `DELETE` for that role), land before production only. They do not block the preview apply.

## Migrations

No migration tool. Each file is applied with `psql -v ON_ERROR_STOP=1 --single-transaction`. Without `ON_ERROR_STOP`, psql keeps going after a failed statement and still exits 0, so a half-failed apply can look like success. `DATABASE_URL` is the connection string from the environment; never paste it into a command or a doc.

Numbered SQL files live under `apps/api/db/`:

- `schema.sql` is the initial schema, the `0001_initial` apply. The name stays `schema.sql` for this first apply.
- The next change is a new file, `0002_<short_name>.sql`, then `0003_*.sql`, in numeric order.
- Do not edit a file after it has been applied. Add the next number instead.

```
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/schema.sql
```

Applied in order:

| File | What it does |
|------|--------------|
| `schema.sql` | Initial schema (`0001_initial`). |
| `0002_jobs_daily_limit_per_user.sql` | Replaces `jobs_daily_limit_idx` with `(user_id, network, contract_id, pulled_at)`, same partial predicate. Implements D1. |
| `0003_auth_rate_counters_wallet_challenges.sql` | Adds `auth_rate_counters` and `wallet_challenges` for the auth store (#400). Shape from [#407](https://github.com/Fatihmaull/evergreen/issues/407). PH2-E2-04. |
| `0004_users_reactivated_at.sql` | Adds nullable `users.reactivated_at` (NULL = never reactivated). After a reactivation, only wallets linked later count as linked for autopilot ([#385](https://github.com/Fatihmaull/evergreen/issues/385), option 2). Setting it on reactivation is the API's job. PH2-E2-04. |
| `0005_scheduler_ticks.sql` | Adds `scheduler_ticks` (tick time, observed ledger): one heartbeat per cron tick, so the scheduler gap DoD-2 needs can be measured in ledgers ([#461](https://github.com/Fatihmaull/evergreen/pull/461) §4). PH2-E4-04. |
| `0006_jobs_submitted_hashes.sql` | Adds nullable `jobs.pull_submitted_hash`, `extend_submitted_hash`, `refund_submitted_hash` (each step's signed-envelope hash, written before the send) and `pull_submitted_expires_at`, `extend_submitted_expires_at`, `refund_submitted_expires_at` (that envelope's expiry) ([#461](https://github.com/Fatihmaull/evergreen/pull/461) §5). `*_tx_hash` still means confirmed. PH2-E4-02. |
| `0007_fee_ledger_network_fee_evidence.sql` | Replaces `fee_ledger_job_balance` (same columns) so `unexplained` = pull − (rent + evergreen-fee + refund + difference): `network-fee` rows are evidence only, never billed ([#414](https://github.com/Fatihmaull/evergreen/issues/414), Fatih's decision 1). Adds `fee_ledger_job_subsidy`: per job `margin` = evergreen-fee − network-fee, must be ≥ 0; a fully refunded job (extend failed after the pull) has `fully_refunded` and is never `subsidised`. Apply **after 0006**; 0007 uses no 0006 column. PH2-E4-02. |
| `0008_roles_grants.sql` | Least-privilege grants for the two login roles `eg_api` and `eg_scheduler` (placeholder names) and append-only triggers on `fee_ledger` (UPDATE, DELETE and TRUNCATE refused for every role, owner included). Refuses to run if a role is missing or is a member of `neon_superuser` / `pg_*_all_data`. Apply after 0007, once DevOps has created both roles with SQL `CREATE ROLE ... LOGIN` (not the Neon console). Grants matrix: [#385](https://github.com/Fatihmaull/evergreen/issues/385#issuecomment-6486873101). PH2-E4-04. |
| `0009_connect_and_scheduler_ticks_select.sql` | Grants `CONNECT` on the current database (name from `current_database()`) to `eg_api` and `eg_scheduler`, so a fresh database needs no manual step ([#385](https://github.com/Fatihmaull/evergreen/issues/385#issuecomment-6500253802)), and `SELECT` on `scheduler_ticks` to `eg_api` for the F11 heartbeat alert ([#385](https://github.com/Fatihmaull/evergreen/issues/385#issuecomment-6500764140), [#533](https://github.com/Fatihmaull/evergreen/issues/533)). `eg_scheduler` keeps INSERT only on `scheduler_ticks` (K1). Apply after 0008; re-running 0008 drops the `scheduler_ticks` grant, so re-run 0009 after it. No-op for CONNECT on Neon preview (granted by hand). PH2-E4-05. |
| `0010_scheduler_ticks_rpc_ms_ok.sql` | `scheduler_ticks` gains `rpc_ms integer NULL` (≥ 0) and `ok boolean NOT NULL DEFAULT true`; `observed_ledger` becomes nullable and 0005's `CHECK (observed_ledger > 0)` is replaced by `scheduler_ticks_observed_ledger_positive` `CHECK (observed_ledger IS NULL OR observed_ledger > 0)`, so a failed tick can write a row (`ok = false`, ledger NULL) for the F9 slow/failed-tick alert ([#533](https://github.com/Fatihmaull/evergreen/issues/533#issuecomment-6540103228)). Existing rows were all successful ticks and read `ok = true`. `scheduler_ticks_ok_has_ledger` `CHECK (NOT ok OR observed_ledger IS NOT NULL)` refuses a success row with no ledger; a failed tick should still fill `rpc_ms` when it was measured (writer's job, not enforced). `eg_scheduler`'s column-level INSERT becomes exactly `(observed_ledger, rpc_ms, ok)`: INSERT on `ticked_at` is revoked, so the scheduler cannot write its own heartbeat time (K1, [#570 review](https://github.com/Fatihmaull/evergreen/pull/570)); still no SELECT. `eg_api`'s 0009 table-level SELECT covers the new columns. Apply after 0009. **Security step:** 0008 still grants `INSERT (ticked_at, …)`, so re-running 0008 alone re-opens the heartbeat-forging path; after any 0008 re-run, re-run 0009 and then 0010 immediately. Schema only: the scheduler writing failed rows is CEF's `runTick` change. PH2-E4-05. |
| `0011_alert_outbox_and_prefs.sql` | Per-user alert outbox and preferences for PH2-E2-06 (Option B; [#385](https://github.com/Fatihmaull/evergreen/issues/385#issuecomment-6491578972), design §5–§7), backing `AlertOutboxStore` in `apps/api/src/alerts/dispatch.ts` (#555). `alert_outbox`: one row per `(user_id, event_id)` (UNIQUE = dedupe), `status` pending/sent/failed, `attempts` 0–10, `resend_email_id`, nullable `last_attempt_at`, `sent_at` (`alert_outbox_sent_has_time`: a `sent` row must have `sent_at`); partial indexes for the 24 h send-window count (`(user_id, sent_at) WHERE status = 'sent'`) and the retry sweep (`(last_attempt_at) WHERE status IN ('pending','failed')`). `alert_preferences(user_id, kind, enabled)`: optional kinds only; a missing row means the default from `ALERT_SPECS`. `kind`, `severity`, `status` are text with CHECK; values from `policy.ts` (`AlertKind`) and `sender.ts` (`info`/`warn`/`critical`), so a new kind needs a migration. Sender is `eg_api`: SELECT plus column-level INSERT/UPDATE on both tables, no DELETE. `eg_scheduler` gets nothing (no outbox, no preferences, no `users.email`). No pruning policy. Apply after 0010; re-running 0008 drops these grants, so re-run 0011 after it. Schema only: the Postgres store is not in this file. PH2-E2-06. |
| `0012_jobs_autopilot_uq_per_user.sql` | Widens `jobs_autopilot_uq` from `(network, contract_id, autopilot_window)` to `(user_id, network, contract_id, autopilot_window)`, same `WHERE kind = 'autopilot'` predicate and name: one live autopilot job per user per contract per window, so two users watching one contract no longer collide (E4-02 default 2, Rakha 2026-11-01). No grants change; no code uses `ON CONFLICT` on this index. Apply after 0009 and after 0010/0011 (numbering; it depends on neither). Idempotent. PH2-E4-02. |
| `0013_schema_migrations.sql` | The migration ledger (`PH2-E2-07`): table `schema_migrations(filename PK, source 'applied' or 'backfill', first_applied_at, last_applied_at, apply_count)`. 0013 records itself; every later file ends with its own ledger INSERT in the same transaction. Files before 0013 are backfilled per environment ("Migration ledger" below). No grant to `eg_api` or `eg_scheduler`. Apply after 0012. 0012 is on main and carries no ledger INSERT, so where it has already run it is a `backfill` row with the other pre-0013 files. Depends on the roles from 0008, not on 0011 or 0012. |
| `0014_prune_auth_tables.sql` | Index `wallet_challenges_session_hash_idx` on `wallet_challenges (session_hash)` (FK child side of the `sessions` cascade) and `SECURITY DEFINER` function `prune_auth_tables(retention interval DEFAULT '1 day')`: hard-deletes `wallet_challenges` with `expires_at < now()` and `auth_rate_counters` whose windowStart (last `:` segment of `key`, epoch seconds) is older than `now() - retention`. Malformed keys (last segment missing or not 1-12 digits; longer would overflow `to_timestamp`) are skipped. NULL or sub-1-day retention refused with 22023, so `eg_scheduler` cannot wipe live counters (safe while both `EMAIL_SENDS_PER_*_WINDOW` stay under a day). Returns `(challenges_deleted, counters_deleted)`. `search_path` pinned to `pg_catalog, pg_temp`; EXECUTE revoked from PUBLIC and granted to `eg_scheduler` only; no auth-table grants to `eg_scheduler`. Decisions: Rakha 2026-11-03. Apply after 0008 and 0013. Ends with its own `schema_migrations` INSERT (`0014_prune_auth_tables.sql`, `applied`), so a run before 0013 rolls back. Scheduler tick call is a follow-up. Refs [#421](https://github.com/Fatihmaull/evergreen/issues/421). |
| `0015_alert_ledger_facts.sql` | Current facts for `approaching_critical` (`entry_ttl_facts`) and `allowance_expiring` (`allowance_expiry_facts`). One row per entry, and one per `(account, spender)`. No `user_id` and no email. `eg_api` gets `SELECT`. `eg_scheduler` gets `SELECT` plus column `INSERT`/`UPDATE` for the upsert, no `DELETE`, and nothing on `users`. Testnet only. Apply after 0014. Ends with its own `schema_migrations` INSERT. Does not send mail. PH2-E2-06. |
| `0016_jobs_shortfall_stroops.sql` | `jobs.shortfall_stroops` (`stroops` NULL until reconcile, `CHECK >= 0`, partial index `WHERE shortfall_stroops > 0`). K15: charged rent + final fee − pull, when positive. `0` is reconciled with no shortfall. DoD-2 counts `shortfall_stroops > 0`. Not a `fee_ledger` row. `eg_scheduler` gains `UPDATE` on that column only. No grant on `users` or `users.email`. Numbered 0016 because 0015 is #621; this file does not read 0015's tables. Apply after 0014 and 0013. Re-run after any 0008 re-run. Ends with its own `schema_migrations` INSERT. PH2-E4-02. |
| `0017_api_fee_ledger_select.sql` | `eg_api` gains `SELECT` on `fee_ledger` and on the view `fee_ledger_job_balance`, for `GET /ledger` and each job's refund time on `GET /jobs` (API §7, `PH2-E2-08`). Resolves 0008's UNDETERMINED line for a job-history route. Read only: no `INSERT`, `UPDATE`, `DELETE` or `TRUNCATE`, so the ledger stays append-only. Apply after 0008 and 0013. Re-run after any 0008 re-run. Ends with its own `schema_migrations` INSERT. |
| `0018_api_extend_now.sql` | `eg_api` gains column `INSERT (user_id, network, contract_id, kind, payer_account, idempotency_key, request_hash)` on `jobs` for `POST /jobs` ("Extend now", option A, Fatih 2026-11-24). `alert_outbox_kind_check` is replaced to add the required kind `extend_now_requested`. No `UPDATE` beyond 0008's cancel grant. Production keeps `EXTEND_NOW_ENABLED` off until DoD-2, so the grant is unused there until then. Apply after 0008, 0011 and 0013. Re-run after any 0008 re-run. Ends with its own `schema_migrations` INSERT. |
| `0019_scheduler_observations_insert.sql` | `eg_scheduler` gains column `INSERT (network, contract_id, observed_at_ledger, observed_at, scan, health)` on `observations` plus `USAGE` on `observations_id_seq`, closing 0008's UNDETERMINED line. The scheduler appends one row per watched testnet contract each tick (`apps/scheduler/src/observe.ts`), which the API serves as `lastObservation`. No `SELECT`, `UPDATE` or `DELETE`. Apply after 0008 and 0013. Re-run after any 0008 re-run. Ends with its own `schema_migrations` INSERT. |
| `0020_mainnet_network_checks.sql` | Fase B3a ([`docs/ops/mainnet-b3.md`](../../../docs/ops/mainnet-b3.md)): lets mainnet rows in. `watch_items_check1` (autopilot only on testnet) becomes `watch_items_autopilot_check` with the same other conditions; `jobs_network_check` is dropped (the `network_name` domain still allows only testnet and mainnet); `entry_ttl_facts` and `allowance_expiry_facts` accept testnet or mainnet. Turns nothing on: the API still refuses mainnet autopilot and Extend now. Ends with its own `schema_migrations` INSERT. |

```
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0002_jobs_daily_limit_per_user.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0003_auth_rate_counters_wallet_challenges.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0004_users_reactivated_at.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0005_scheduler_ticks.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0006_jobs_submitted_hashes.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0007_fee_ledger_network_fee_evidence.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0008_roles_grants.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0009_connect_and_scheduler_ticks_select.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0010_scheduler_ticks_rpc_ms_ok.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0011_alert_outbox_and_prefs.sql  # after 0010
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0012_jobs_autopilot_uq_per_user.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0013_schema_migrations.sql  # after 0012
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0014_prune_auth_tables.sql  # after 0008 and 0013
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0015_alert_ledger_facts.sql  # after 0014
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0016_jobs_shortfall_stroops.sql  # after 0014; number 0016 is after 0015 (#621)
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0017_api_fee_ledger_select.sql  # after 0008 and 0013; before the API that serves GET /ledger
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0018_api_extend_now.sql  # after 0008, 0011 and 0013
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0019_scheduler_observations_insert.sql  # after 0008 and 0013
```

### Checklist for every new migration

- Apply line uses `-v ON_ERROR_STOP=1 --single-transaction`.
- From 0013 on, every migration ends with its ledger line, `INSERT INTO schema_migrations (filename, source) VALUES ('<file>.sql', 'applied') ON CONFLICT (filename) DO UPDATE SET last_applied_at = now(), apply_count = schema_migrations.apply_count + 1;`, so it commits or rolls back with the file (`PH2-E2-07`).
- Every migration carries its own GRANTs: a new table, view, sequence, or a column a role must read or write gets its GRANT to `eg_api` / `eg_scheduler` in the same file. 0008 sets no default privileges, and column-level grants never extend to new columns.

`schema.sql` still shows the cross-user index; it is not edited after apply. The live index is the one from `0002`.

## Migration ledger (PH2-E2-07)

`schema_migrations` answers "what ran here?". It does not decide what runs: the apply line stays the plain `psql -v ON_ERROR_STOP=1 --single-transaction -f` above, there is no runner, and nothing skips a file because it is recorded (re-runs of 0008/0009 are deliberate).

- **source = 'applied'**: the file wrote its own row while it ran. True only from 0013 on.
- **source = 'backfill'**: a file that ran before the ledger existed (`schema.sql`, `0002`…`0012`), recorded afterwards from the evidence in `docs/ops/neon-migrations.md`. `first_applied_at` is then the time of the backfill, not of the original apply; the original time stays in that doc. 0012 is on main and writes no row of its own. Where it has already run, include `0012_jobs_autopilot_uq_per_user.sql` in that backfill. Where it has not, apply it before 0013, or, if the ledger already exists, record the `backfill` row in the same transaction as the file.
- **Backfill is per environment and not in any migration**: a migration cannot know which earlier files ran on a branch. Proposed (to confirm with Rakha/DevOps): after 0013 on each branch, the operator inserts one `'backfill'` row per file the shape check in `docs/ops/neon-migrations.md` shows as applied there, e.g. `INSERT INTO schema_migrations (filename, source) VALUES ('schema.sql', 'backfill'), ('0002_jobs_daily_limit_per_user.sql', 'backfill') ON CONFLICT (filename) DO NOTHING;`. Undetermined until then.
- 0008 starts with `REVOKE ALL` on every table; re-running it leaves the ledger unchanged (no role holds a grant on it).
- A re-run of a file below 0013 is not counted (those files carry no ledger INSERT), so the ledger cannot show that a 0008 re-run happened. Re-running 0008 re-grants `ticked_at` until 0010 is re-run; the grants comparison in `docs/ops/neon-migrations.md` stays the check for that, not `apply_count`.

## Mapping to #350 (docs/API.md)
| API | Table |
|---|---|
| §3 session cookie, CSRF token, idle/absolute lifetimes | `sessions` (hash of cookie id only) |
| §4 email code (hashed, single use, 10 min, 5 failures) | `signin_codes` |
| §4 wallets, `WALLET_LINKED_ELSEWHERE`, unlink refused while paying | `wallets` PK (network, account); `watch_items` FK ON DELETE RESTRICT |
| §6 WatchItem incl. autopilot, budget, `lastObservation` | `watch_items` + `observations` |
| §6 `extendNow.usedToday` / §3 `EXTEND_NOW_PER_CONTRACT_PER_DAY` | counted from `jobs` (`jobs_daily_limit_idx`) |
| §7 AllowanceState `lastKnown`, expired vs revoked vs none | `allowance_observations` |
| §7 Job + steps, `BumpRecord[]` unchanged | `jobs` (steps as columns/jsonb) |
| §7 Idempotency-Key, same key + other body -> 409, per user | `jobs (user_id, idempotency_key)` unique + `request_hash` |
| §7 "job ID is the engine's pull idempotency key" | `jobs.id`; one pull/refund per job also enforced by unique indexes on `fee_ledger` and `pull_tx_hash`/`refund_tx_hash` |
| §7 LedgerRow | `fee_ledger` |

## Where the schema disagrees with or adds to #350 (#350 says "your schema wins"; to discuss)
1. **`difference` ledger kind.** #350's sum lists "+ any recorded difference" but `LedgerRow.kind` had no kind for it. **Accepted (D7):** add `'difference'` so the reconcile sum closes with rows only (already in `schema.sql`).
2. **`evergreen-fee` with no tx hash.** The fee is part of the pull's amount. **Accepted (D8):** derived row like `rent`; `txHash` null (already in `schema.sql`).
3. **Daily limit:** #350 says per contract; plan §3.3 says per user. **Accepted (D1):** per `(user_id, network, contract_id)`; index fix in `0002_` after preview (see Accepted defaults).
4. **Idempotency key retention.** #350 says kept >= 24 h; schema keeps it on the job row. **Accepted (D3):** for the job’s lifetime; no 24h prune.
5. **Autopilot jobs have no client key.** Proposed `autopilot_window` dedupe column; the window definition belongs to PH2-E4-04 (undetermined).
6. **`observations` and `allowance_observations` are append-only history**, not in #350's surface; needed for `lastKnown` and for DoD-2 evidence. Retention: undetermined.
7. **`jobs.network` CHECK = 'testnet'** mirrors "writes refuse mainnet until DoD-2"; the domain still allows mainnet for reads (watch items).
8. **Stroops as numeric(39,0)** (bigint is i64; Stroops is i128 on chain). #350 serialises as decimal strings, which matches.

## Undetermined
- Refund semantics depend on the PH2-E4-02 spike (protocol refund of unused refundable fee): whether `reconcile` stores declared vs charged resource fee as separate columns. Placeholder: jsonb.
- Router-contract extends (PH2-E4-07) and their ledger rows.
- Personal-data deletion: resolved as soft delete via `deactivated_at` (**D5**); ledger untouched.
- Email change: **not supported in v1 (D6).**

---

## Revision 2026-10-22: aligned with #350 at 682ab6b and the #382 evidence

Previous versions are saved as `schema.v1.sql` and `NOTES.v1.md`. The revised `schema.sql` applies cleanly to a throwaway Postgres 17 container (podman). Smoke-tested there:
- a second email that differs only in case is refused;
- a removed watch item is restored by re-adding it;
- `cancelled` cannot be reached from `pulled`, and a cancelled job cannot move on;
- the daily-limit count sees only pulled jobs.

### Changes
1. **`job_status` gains `cancelled`** (API §7).
   - A trigger allows `cancelled` only from `queued`, and makes `cancelled` final.
   - A CHECK also requires `pull_tx_hash IS NULL` for a cancelled job.
   - `DELETE /watchlist` moves queued jobs to `cancelled`; pulled jobs run to completion.
   - Not enforced: inserting a row directly as `cancelled` (jobs are created `queued` by default).
2. **`watch_items.removed_at`** (soft delete, API §6).
   - Re-adding clears `removed_at` on the same row (`ON CONFLICT … DO UPDATE`), so the plain primary key on (user, network, contract) still works and jobs keep their `ON DELETE RESTRICT` target.
   - A removed item cannot have autopilot on (CHECK), and the autopilot index skips removed items.
   - **Accepted (D4):** restoring keeps old label, scope and budget; autopilot stays off until explicitly enabled.
3. **Daily limit** (API §3/§7): per contract, rolling 24 hours, counting only jobs that pulled.
   - New `jobs.pulled_at` (NOT NULL exactly when `pull_tx_hash` is set).
   - Partial index on `(network, contract_id, pulled_at) WHERE kind = 'extend-now' AND pull_tx_hash IS NOT NULL`; the query is in a comment.
   - The window runs on `pulled_at`, not `created_at`. **Accepted (D2):** `pulled_at`.
   - Index in this file is still cross-user `(network, contract_id)`. **Accepted (D1):** per (user, network, contract); change in `0002_` after preview.
4. **Users: one email, one account, ever** (API §4 and §10).
   - `deleted_at` is renamed `deactivated_at`.
   - `users_email_uq` is now a full unique index on `lower(email)`, with no partial `WHERE`.
   - Email sign-in for a deactivated row clears `deactivated_at`. It never inserts a second row.
   - Reactivation must not re-enable autopilot (**D5**). Preview: API-enforced; schema trigger optional later.

### Decided (recorded from #350 §10, Fatih 2026-10-22)
- **Idempotency keys live with the job row.** They are stored on `jobs` with `request_hash` and kept as long as the job exists. Pruning would follow only a job-retention decision.
- **History is kept until DoD-2.** `observations` and `allowance_observations` are kept forever until DoD-2's evidence is gathered; retention is decided again after that.
- **Personal data uses soft delete.**
  - Deactivation keeps the user row, its email and linked wallets, and revokes sessions.
  - All copy says "deactivated and can be reactivated by email", never "deleted".
  - The fee ledger is untouched by deactivation.

### Reconcile columns, from the #382 evidence (`docs/evidence/2026-10-21-fee-refund-spike/`)
What the evidence clearly supports, measured on 13 testnet transactions:
- **`*_fee_charged`** for the pull and the extend: the actual fee, `TransactionResult.feeCharged`. The source's balance fell by exactly this amount every time.
- **`*_fee_declared`**: the envelope fee, which is the inclusion fee plus the declared `resourceFee`. A CHECK requires charged ≤ declared, which held in every case.
- **Extend meta fields:** `extend_rent_charged` (`rent_fee_charged`), `extend_refundable_charged` (`total_refundable_resource_fee_charged`) and `extend_nonrefundable_charged` (`total_non_refundable_resource_fee_charged`).
- **The refund delta** (declared − charged) is supported as a fact about the source account. It is the part the protocol never takes, so it is derived (declared − charged) and not stored separately.

Undetermined:
- **Whether a separate "protocol refund" column is useful** beyond declared − charged. The evidence shows it is never a separate transfer.
- **Meta fields for the pull** (`transfer_from`). Measured once each, but whether reconcile needs them is undetermined; only the charged and declared fees are stored.
- **Failed extend:** the evidence shows only the non-refundable part plus the inclusion fee is charged (#5: 1,315 stroops). How that cost is recorded in the ledger (a `network-fee` row with no extend) is undetermined until pricing (`PH2-E5-03`).
- **Mainnet fee behaviour.** Measured on testnet only.

### Still open from #350 §10 item 8
- `fee_ledger.job_id` is NOT NULL, so router extends need a job (point 9; `PH2-E4-07`).
- The scheduler window behind autopilot dedupe (point 7; `PH2-E4-04`).
- Least-privilege app role and append-only `fee_ledger` grants: before production, not before the preview apply. Preview connects as the database owner. The role name and the exact grants are not in this file.

---

## Accepted defaults (Rakha, 2026-10-23) — D1–D8

Recorded on PR #391 after Rakha accepted the local proposal. Preview apply is **not** blocked; schema follow-ups that need DDL land as numbered `0002_*.sql` (or later) after apply.

1. **D1 — Daily extend-now limit:** **per `(user_id, network, contract_id)`**, rolling 24 hours, counting only extend-now jobs that pulled (`pull_tx_hash` / `pulled_at` set). The index in `schema.sql` is still `(network, contract_id)` (cross-user); `0002_jobs_daily_limit_per_user.sql` replaces it with `(user_id, network, contract_id, pulled_at)`.
2. **D2 — Window timestamp:** **`pulled_at`** (not `created_at`).
3. **D3 — Idempotency key retention:** keys stay on the job row for the **job’s lifetime**; no 24h prune. Broader job-retention policy remains undetermined.
4. **D4 — Watch item restore:** re-add clears `removed_at` on the same row and **keeps** label, scope and budget; **autopilot stays off** until the user turns it on.
5. **D5 — User deactivation:** soft delete via **`deactivated_at`** only; one email forever; reactivation clears the flag and must **not** re-enable autopilot (API-enforced for preview; schema trigger optional later).
6. **D6 — Email change:** **not supported in v1.**
7. **D7 — `difference` ledger kind:** **add** `'difference'` so reconcile can close with rows only. **Already in `schema.sql`** (`ledger_kind` includes `'difference'`).
8. **D8 — `evergreen-fee`:** **derived** row, `tx_hash` null (like rent). **Already in `schema.sql`** (CHECK ties `evergreen-fee` / `rent` / `difference` to null `tx_hash`).

## 30-day budget window (PH2-E4-01, 2026-10-26)

How `budget_per_30d_max` is counted by the tenant plan (`packages/engine/src/pg-tenant-store.ts`, `SPENT_LAST_30D_SQL`; the batched variant on the local tenant-run branch uses the same rules). Nothing enforces the cap until `PH2-E4-02` calls `checkBudget`.

- **Window:** rolling, from `now()` back exactly 720 hours (30 × 24 h, `interval '720 hours'`), on **`jobs.pulled_at`** (when the pull confirmed; same basis as D2). Strict: a job pulled exactly 720 hours ago is out. Jobs with `pulled_at` null (never pulled) are not counted.
- **Scope:** per `(user_id, network, contract_id)`.
- **Job kinds:** all of them (`extend-now` and `autopilot`); there is no `jobs.kind` filter.
- **Amount:** net of refunds, i.e. the sum of the job's `pull` ledger rows minus its `refund` ledger rows. The other ledger kinds (`rent`, `network-fee`, `evergreen-fee`, `difference`) are splits of the pull made by reconcile and are not counted, so nothing is counted twice.
- **Refund timing:** a refund counts when the job it refunds pulled inside the window, whatever its own `recorded_at`.
- **Fail closed:** if any job in the window has `pulled_at` set but no `pull` ledger row, the spend is undetermined and the item gets no budget left (not spend 0). Whether `PH2-E4-02` writes the pull row in the same transaction as `pulled_at` is undetermined.
- **Why hours, not days (decided 2026-10-26):** `interval '30 days'` is applied as calendar days in the session time zone, so across a DST shift it is 719 or 721 hours. `interval '720 hours'` is the same in every session time zone and matches the memory store's 30 × 24 h.

Still undetermined (not in D1–D8): autopilot scheduler window (`PH2-E4-04`); app role / append-only grants (pre-prod); router extends needing `fee_ledger.job_id` (`PH2-E4-07`).

