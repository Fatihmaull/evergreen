# STATUS — living board

**This is the first file to read and the last file to write, every session.** BACKLOG.md is the plan; this is reality.

> ### 🧭 Which board is authoritative for what — recorded 2026-09-27, after they diverged
>
> Two status boards now exist. The web track's listed *"dispatch the demo workflow —
> it has zero runs"* as open work on 2026-09-27. **It has runs.** It was dispatched
> on 2026-09-25, its first run found a real defect in the Action, and the second
> produced a genuine pair —
> [green success and red failure at exit 1](https://github.com/Fatihmaull/evergreen/actions/runs/36095411235),
> whose links have been in the demo script's beat 5 since that day.
>
> **The boundary, so this is not re-litigated in the last week:**
>
> | surface | authoritative board |
> |---|---|
> | `apps/`, `web-reference/` — dashboard, landing, web build | **the web track's** |
> | `packages/`, `scripts/`, `.github/workflows/`, `action.yml`, the CLI, the engine, the Action and its runs | **`BACKLOG.md` + this file** |
> | the plan itself — task rows, IDs, status | **`BACKLOG.md`, canonical.** Notion is derived and is never hand-edited |
>
> `.github/workflows/` was never the web track's path — `W4-D22-DASHBOARD-MINIMUM.md`
> said so when it was written: *"the CI job is mine to add."* A board tracking work
> outside its own ownership is how one of the two goes stale without anyone noticing,
> which is exactly the failure mode both boards exist to prevent.
>
> **Each track ticks its own rows.** Neither ticks the other's.
>
> Worth recording alongside it: **both tracks found #235 independently and reached
> the same conclusion** — publish `0.1.1`, then record. That sequence is corroborated
> from two directions and does not need re-arguing.

**Last updated:** 2026-10-01 · **🏁 EVIDENCE BUNDLE SENT to the Ambassador Chapter Lead at 22:22 WIB / 15:22 UTC (`B-D30-01`)** — [`docs/B-D30-01-HANDOVER.md`](B-D30-01-HANDOVER.md), with every link verified **two minutes before it went**: `pnpm verify:bundle-links` at 15:20 UTC on `main@d337153`, clean tree, **57 of 57 resolving**. He files the Instawards form from here, per §9. Earlier the same day: **W4-D28-02 demo video published** at [youtu.be/MIv26uSiOAQ](https://youtu.be/MIv26uSiOAQ) and linked in `docs/EVIDENCE.md` — the last absent SOW §6.1 evidence type. Published npm CLI 0.1.1 is current. Notion mirror sync is pending.
**Deadline:** 2026-10-02 · remaining capacity/slack accounting is W3-D21-02; older day-count snapshots below are historical.
**Freeze:** **2026-10-01, 23:00 WIB = 16:00 UTC** — decided by Fatih on 2026-09-30. Final changes land on the evening of Oct 1, not the morning. Note this is **16 hours after** `check:sow`'s `HARD_FAIL_FROM` of 2026-10-01T00:00Z; that gate is harmless only because all thirteen evidence items now exist, so it has nothing left to block on.
**Current week:** **W4 — publication and readiness**; W3 Shared acceptance and evidence closeout remain open.
**Health:** 🟢 **all thirteen SOW §6.1 evidence items now exist** — the demo video published 2026-09-30 at 4m31s was the last absent type, so D1, D2 and D3 all read Present. Two calendar days to the 2026-10-02 deadline. ✅ npm CLI `0.2.0` public (`latest`, 2026-10-23, [readback](evidence/2026-10-23-cli-0.2.0-published/README.md)); 0.1.1 remains on the registry; historical GitHub Release `cli-v0.1.0` remains distinct · ✅ Action `v1` tagged and externally exercised · ✅ live dashboard merged (#234) · ✅ original alert screenshots retained · ✅ B/C expiry evidence merged, while Shared acceptance remains separate · 🟡 capped policy-signer capability (`docs/POLICY-SIGNER.md`, Stage 2) is not available; shared code entry expires after submission on 2026-10-20.

---

## Current — scheduler prune of auth tables (`#421`), 2026-12-28

No backlog ID. Wiring `public.prune_auth_tables()` into the scheduler tick so expired `wallet_challenges` and old `auth_rate_counters` rows are deleted. Migration 0014 is already applied on preview and production and has never been called. Hourly on cron (`*/15`, UTC minute 0) and on every manual `POST /tick`. A prune failure is logged and does not fail the tick. The change is in the PR for this note. This session does not deploy. Notion sync is pending: there is no task ID to mirror.

## Current — agent kit (`PH2-E6`), 2026-12-25

CLI 0.2.2 and MCP 0.1.0 are on npm, and `/agents/` is live. `PH2-E6-02` is done: one `--build-only` transaction per network is signed and on chain ([record](evidence/2026-12-25-build-only-signed/README.md)). The clearer `--build-only` errors from #806 are on `main` and ship with the next CLI release; 0.2.2 does not have them.

Open: the first release through an `mcp-v*` tag (`PH2-E6-01`), the GitHub topic that lists the Stellar CLI plugin (`PH2-E6-03`), and a Skill run in a separate agent session (`PH2-E6-04`).

## Current — QA auth and scheduler fixes, 2026-12-04

No backlog ID. Login CSRF on the pre-auth email routes, per-client sign-in limits, and overlapping scheduler ticks that could both submit a pull. A missing `cf-connecting-ip` is not refused: the Pages proxy forwards the request it was given, and this repo cannot prove the service-binding hop still carries that header, so those requests use the per-address cap and a route-only log. A live sign-in code is kept until it expires or is used. The watchlist 24-hour count and 30-day spend both use the database clock. The fixes are in the PR for this note. `0020` was not added: preview `HOSTED_MODE=live` would fail closed on a new column until a migration is applied, and this session does not apply migrations or deploy. The claim reuses `jobs.attempts` (previously unwritten) and `updated_at`. Notion sync is pending: there is no task ID to mirror.

## Current — site QA headers, 404s, bundles, dependencies, CI, 2026-12-04

A QA pass on `main` at `33547087` is in a pull request. The Pages middleware now sets CSP, `X-Frame-Options`, `Permissions-Policy` and HSTS on HTML and `/api/*`. The enforcing `script-src` allows Cloudflare's per-request inline JS-detection bootstrap and the Web Analytics beacon; the strict `script-src 'self'` policy is `Content-Security-Policy-Report-Only` and reports to `POST /csp-report`. Unknown paths answer 404 from `routes.json` instead of the homepage. `robots.txt`, `sitemap.xml` and `.well-known/security.txt` are built. The homepage install command is wrapped in Cloudflare `email_off` comments. Live pages share one SDK chunk and load as modules; the hero poster paints before `hero.mp4`. A signed-out `/me` does not follow with `GET /watchlist`. Production dependencies called out by `pnpm audit` are overridden in `pnpm-workspace.yaml`. Actions are pinned to commits, `ci.yml` `check` and `postgres-pglite` set `contents: read`, and Dependabot plus CodeQL are added. Notion sync is pending: no new backlog ID. Cloudflare zone settings were not changed.

## Current — PH2-E4-03 float, headroom, sweep, 2026-11-23

`PH2-E4-03` is `[~]`. `assessFloat` / `planSweep` / `runSweep` decide the refund headroom and the sweep. Headroom is the sum of jobs still `pulled` (`IN_FLIGHT_PULLS_SQL`). The cap is headroom plus a sweep buffer. The code has no buffer default, and a sweep sends nothing while it is unset. Dry-run never sends. Live sends only to the testnet treasury `GD7LISFDUOWIVEW3FX452FIGARVRACPTHXVJ42XOBHMJMOQAPIRRMMRZ` and does not take that account's key. Mainnet has no address. The tick calls the planner (`SWEEP_MODE`, default dry-run) and reads `SWEEP_BUFFER_STROOPS` (preview 20,000,000, provisional, #691). Notion sync pending for `PH2-E4-03`.

## Current — PH2-E3-04 Extend now, 2026-11-25

The Extend now API and scheduler path are on main. The scheduler runs `extend-now` jobs through the money path, one per user and contract per 24 hours ([#682](https://github.com/Fatihmaull/evergreen/pull/682)). `POST /jobs` answers only when `EXTEND_NOW_ENABLED` is exactly `true` ([#683](https://github.com/Fatihmaull/evergreen/pull/683), migration 0018); production keeps the flag off until DoD-2. The contract-panel UI is on `revamp-dashboard` ([#685](https://github.com/Fatihmaull/evergreen/pull/685)) and lands on main when that branch merges. [#653](https://github.com/Fatihmaull/evergreen/pull/653) was superseded and closed. The card stays `[~]`. Notion sync pending for PH2-E3-04.

## Current — PH2-E4-04 Stage 2, the money step, 2026-11-23

`PH2-E4-04` stays `[~]`. Stage 2 is built on top of the #630 money path (with the #640 review fixes) and ships **dry-run**: `HOSTED_MODE=live` with `ENGINE_SECRET` is needed before anything is enqueued, signed or sent. `apps/scheduler/src/hosted-store.ts` enqueues one autopilot job per due item per 180-ledger window, resumes open jobs and saves state plus ledger rows in one transaction; `hosted-chain.ts` implements `HostedChain` (SEP-41 `transfer_from` on the native SAC, `ExtendFootprintTTL` with rent read from the meta's `rentFeeCharged`, refund by native payment) with the 0006 submitted-hash rule; `hosted-run.ts` caps a tick at 3 jobs and 300 s, and the tenant pass is cut at 120 s (DevOps, 2026-11-23). Tested on PGlite as `eg_scheduler` end to end with a fake chain; not yet run against testnet. **Retry margin decided 2026-11-23: `ALLOWANCE_RETRY_MARGIN_STROOPS` = 100,000 stroops on testnet** (approved by the orchestrator under Fatih's standing authority of the same day; resized from measured simulated-vs-charged rent once jobs run). Open before live: the engine key (`PH2-E4-03`), the Workers plan's CPU limit (DevOps checking), and 0016 applied. Notion sync pending for `PH2-E4-04`.

## Current — PH2-E2-06 F3/F5 user map and required approaching observation, 2026-11-22

F3 has no dedicated pending email and F5 has no delay email. The user-facing alert for both is the final-outcome email: success (`extend_succeeded`), F4 failed with a full refund including the fee (`extend_failed_refund`), or F6 `refund_delayed`. Decision relayed by Evergreen PM as Fatih's of 2026-11-15; not recorded in the repo by Fatih himself. `FAILURE_MODE_ALERTS` records F3 and F5 as `final-outcome`. That does not point at F4 or at any other mode's user email. F4 stays `extend_failed_refund`: the failure-mode page requires that email. Whether the map should name success and F6 is still undetermined. Operator alerts for F3 and F5 are unchanged. Those final-outcome sends have no caller.

`approaching_critical` takes its severity from `assessEntry`. An expired entry is critical. A shared or temporary entry is critical at or below the threshold and not one ledger above. A lone recoverable entry stays `warn`. `renderAlertEmail` for that kind, `planUserAlert`, and the preview test send require the entry and the threshold. Omitting them does not render `warn`: planning returns `missing_approaching` and does not deliver, and rendering throws. No sender was added. CLI `--json` fields, exit codes and flags are unchanged. Subject and body text are unchanged. `PH2-E4-05` and `PH2-E2-06` stay `[~]`. Notion sync pending for both. `docs/PH2-E2-06-ALERTS-DESIGN.md` §3 and §9, `docs/API.md` §6a, and `docs/PH2-E2-06-DECISIONS.md` §7 still call an F3 or F5 user email undetermined or say to leave the sentences. This change follows `docs/PH2-E4-05-FAILURE-MODES.md`.

## Current — PH2-E4-09 operator alert test sender, 2026-11-22

`PH2-E4-09` is `[~]` `(F · CEF)` **S**. `runOperatorTestAlert` mails `ALERTS_ALLOWLIST` a fixed TEST body on the same gate as the operator alerts (`ALERTS_SEND` exactly `send`, per-recipient catch, Resend key `operator-test:<UTC hour>/<recipient hash>`, `email_channel_down` when `EMAIL_API_KEY` or `EMAIL_FROM` is missing). **Decided by Evergreen PM (relayed), 2026-11-22, not by Fatih:** the HTTP trigger stays unwired. There is no operator authenticator, and a user session is not one. No new secret. Fatih reviews [#635](https://github.com/Fatihmaull/evergreen/pull/635) before merge. Whether a deployed Worker has sent the test is **undetermined**. Notion sync is pending for `PH2-E4-09`.

## Current — PH2-BL-03 bundle remeasure, fix not applied, 2026-11-18

Measured on `origin/main` at `81d88354` after `pnpm build && node apps/web/build.mjs`. Bytes are raw, then gzip level 9.

| bundle | raw | gzip-9 |
|---|---:|---:|
| `overview.js` | 792,489 | 171,491 |
| `scanner.js` | 788,843 | 170,529 |
| `blast-radius.js` | 777,096 | 166,695 |
| `watchlist.js` | 774,822 | 166,682 |
| `allowance.js` | 771,378 | 165,044 |
| `archival.js` | 750,435 | 159,086 |
| **six SDK bundles** | **4,655,063** | **999,527** |
| `login.js` | 26,665 | 8,524 |
| `chrome.js` | 633 | 430 |

The build log still attributes 86–91% of each of the six to `@stellar/stellar-sdk`. `login.js` does not carry it. The backlog's "three bundles of 732–768 KB" is stale: it is six, and `watchlist.js` and `allowance.js` joined the four from #321.

A throwaway esbuild of those six entries with `splitting: true` and `format: 'esm'` (same minify, target and defines as `apps/web/build.mjs`; output under `/tmp`, not in the repo) wrote 17 files, 810,959 raw / 180,977 gzip-9. The largest chunk was 671,401 / 133,897. Across all six that is 810,959 against 4,655,063 raw, and 180,977 against 999,527 gzip-9. A single page still has to fetch that chunk. One page's gzip today is 159,086 to 171,491, and the shared chunk alone is 133,897, so the first load is not the thing that gets smaller. The saving is the second and later pages.

The shared-chunk change was not made. Fatih's comment on #321 (2026-10-18) defers it until after the beta, and the questions at the bottom of that issue were not agreed. The change would rewrite `apps/web/build.mjs` and the script tags in `chrome.mjs` and `site.mjs`, which is how the scan, watchlist and docs pages load. Those pages are WEBF's. `login.js` has to stay a separate classic bundle because the login guard refuses the money path. The card stays `[ ]`. Notion sync pending for PH2-BL-03.

## Current — PH2-E3-05 allowance estimate, approve guards, reminders, stopped, 2026-11-18

`/allowance/` still revokes with `approve(0)` when a spender exists. This slice adds the cap estimate, the approve path, the reminder dates and the expired-as-stopped reading. The card stays `[~]`.

The estimate takes simulated rent in stroops, one contract per line, and a count of hosted extends. The fee is `hostedFeeStroops` of each extend, so the 25,000-stroop minimum binds per extend. Rent and the fee are separate lines. The allowance amount is that rent, that fee and `pullAmountStroops`' retry margin, times the extends. `ALLOWANCE_RETRY_MARGIN_STROOPS` is unset, so the amount is undetermined and the Approve button stays disabled. No percentage was substituted for the margin.

Approve, when both the spender and the margin are set, re-reads the chain and refuses to sign if that read is not the amount on screen. It refuses zero (that is the revoke), and it refuses an expiry past the ledger the allowance was read at plus 3,110,399. The only expiry the page offers is that ceiling. A new approve replaces the cap. The copy says the signature authorises a payment, never access to a contract.

Renewal dates are 30, 7 and 1 days before a known expiry ledger. The page says it does not send them. `GET /wallets/{account}/allowance` is still not served (`apps/api/test/watchlist.test.ts` asserts no allowance route). A missing or unrecognisable answer stays undetermined. A body that parses as `expired`, with `lastKnown`, renders **Stopped** and does not say protected.

`ENGINE_SPENDER` is still unset. Nothing was submitted. Freighter on testnet was not used: **undetermined**. Not branched from #629 (`cursor/e4-01-dry-run-tenants-8791`): that branch does not publish a spender or the allowance route. Notion sync pending for PH2-E3-05.
## Current — PH2-E4-02 money path, 2026-11-18

`PH2-E4-02` is `[~]`. The draft on `cursor/e4-02-money-path-8791` (based on #629) adds migration **0016** `jobs.shortfall_stroops` and the hosted job path: preflight, one pull, extend with one transient retry, reconcile, refund from the engine pool. Dry-run submits nothing. Live is opt-in; the deployed scheduler does not attach it and holds no signer. A shortfall is the column, not a ledger row. `eg_scheduler` still cannot read `users.email`. Deferred: assembling the SEP-41 `transfer_from` and the extend envelope (the chain is a port; no new RPC is invented here), sending the user email and the P1 (the scheduler role cannot write `alert_outbox`), the retry-margin size (unset margin does not pull), and the treasury sweep (`PH2-E4-03`). 0016 is numbered after 0015 (#621) and does not read that file's tables. Not applied. Notion sync pending for `PH2-E4-02`.

**Review fixes, 2026-11-23 (CEF, at Fatih's request, review on #630):** the extend outcome (`extendTxHash`, charged rent) is persisted before any refund, so a failed refund resumes with the refund only and never extends again (it used to refund 1,010,000 instead of 10,000 in the reproduced case). `save` now takes the snapshot and its ledger rows together, so the store writes them in one transaction (the pull row lands with `pulled`; a settle cannot half-write). Network-fee evidence is written as each transaction confirms, so a resumed job keeps the pull's. Dry-run writes nothing, not even a failed preflight. A thrown job is counted `INTERNAL`. The chain port's idempotency contract now names the 0006 submitted-hash columns; the port itself is Stage 2 (`PH2-E4-04`).

## Current — PH2-E3-11 Overview for real users, 2026-11-23

`PH2-E3-11` is registered `[~]`, owner `(F · WEBF)`, in [#642](https://github.com/Fatihmaull/evergreen/pull/642): `/dashboard/` now leads with the scan and a three-state watchlist summary, with our three contracts as a worked example; Alerts joins the nav. Merged 2026-11-23 (`7d738df`). Not yet seen on the Pages preview or production (the agent's container cannot reach pages.dev). Same PR, `PH2-E3-05` part A of the DES spec (`components.md` § "Autopilot setup and allowance approve"): the watchlist row's autopilot cell now offers **Turn on autopilot** (opens `/allowance/?for=…`; no call) or **Turn off** (`PATCH` with `enabled: false` only; the allowance stays on chain and the row says so). The allowance part of an `On` row is undetermined until `ENGINE_SPENDER` is published. Part B follows in its own PR: `/allowance/` reads `?for=` and sizes the cap from the watchlist, with rent simulated in the browser and 2 extends by default; approve stays disabled until `ENGINE_SPENDER` and the retry margin are set. Part B merged in [#651](https://github.com/Fatihmaull/evergreen/pull/651) (`609d56d`). Parts C and D are in their own PR: a standing line under the lead, steps 1 Wallet / 2 Cap / 3 Review and sign, a review panel (cap, rent / fee / margin on separate lines, what it replaces, until which ledger, the full spender address), a coverage sentence per row, Stop moved below a hairline, and Turn on autopilot (one `PATCH` per contract with `enabled: true`, budgets prefilled, the API's floor offered as `Use N`, never applied silently). Step D shows only after the chain reads back exactly what was signed, or a live allowance at least the cap, which needs `ENGINE_SPENDER`. Merged as #654 (`326e81f`). **Spender and margin set (testnet only):** `ENGINE_SPENDER` is the engine account Fatih created on 2026-11-23 (`GBNCEF…CJ6AM`), and `ALLOWANCE_RETRY_MARGIN_STROOPS` is 100,000 stroops, matching the scheduler. Approve and Turn on autopilot are now reachable on a testnet build, and the watchlist row reads each payer's allowance live. Not yet clicked with Freighter. Notion sync pending for `PH2-E3-11` and `PH2-E3-05`.

## Current — backlog sync for 0012–0014, the ledger, and the unsubscribe secret, 2026-11-15

`PH2-E0-16` stays `[~]`. `docs/ops/neon-migrations.md` and [#624](https://github.com/Fatihmaull/evergreen/pull/624) (`6c1b870`) record 0012, 0013 and 0014 applied on preview and production. The card stays open as the apply queue for 0015. No `0015_*.sql` is on `main`.

`PH2-E2-07` is `[x]`. The same log records `schema_migrations` with 14 rows on preview and 14 rows on production, identical.

`PH2-E4-01` stays `[~]`. The no-container SQL test on `main` is `packages/engine/test/pg-tenant-store.pglite.test.ts` ([#449](https://github.com/Fatihmaull/evergreen/pull/449), `a53d843`), with `packages/engine/test/pg-tenant-store.reactivation.pglite.test.ts` ([#477](https://github.com/Fatihmaull/evergreen/pull/477), `15aefdb`). Wiring into an engine run and per-tenant failure isolation stay open. `PH2-E4-05` was not edited on this branch. [#622](https://github.com/Fatihmaull/evergreen/pull/622) merged as `e111ba58`; live in production ([api-deploy run 43662640202](https://github.com/Fatihmaull/evergreen/actions/runs/43662640202), production job success). PM/DevOps reported that production health is serving `e111ba58`; this session did not read that endpoint.

`PH2-E2-06` stays `[~]`. The only open item on the card is Fatih's "ya" to install the production `ALERTS_UNSUBSCRIBE_SECRET`. This note does not say Fatih accepted the 90-day TTL. Whether he accepted it is undetermined: `docs/API.md` records PM review 5903652258, and `apps/api/src/alerts/unsubscribe.ts` still marks the TTL as a decision for Fatih. No secret value is in the repo.

`apps/api/db/NOTES.md` was not edited. Its opening still says the `schema.sql` candidate is "not applied to Neon yet" (that sentence is about `schema.sql`, not 0013/0014). Its migration-ledger section still ends the backfill proposal with "Undetermined until then." The proposed replacement for Rakha is in the PR, not in his file.

`PH2-E3-09` is `[x]`. [#605](https://github.com/Fatihmaull/evergreen/pull/605) (`efed7fa`) meets the card: 16:9 online and offline slide templates, plus announce, reminder and recap event cards (`web-reference/design-language/formats.md`). Slides language is English. Placeholder conversion is a separate DES PR. Decision relayed by Evergreen PM as Fatih's of 2026-11-15 17:19 WIB; not recorded in the repo by Fatih himself.

`PH2-E3-10` is `[ ]`, owner `(F · DES)`, with Fatih for the event details. Remainder: real details for the six events, a projector check in the real room before the first offline workshop, and one combined PDF deck. Workshop dates are undetermined (`web-reference/design-language/formats.md`: no title, date, place or link is on record).

Notion sync pending for `PH2-E0-16`, `PH2-E2-07`, `PH2-E4-01`, `PH2-E2-06`, `PH2-E3-09` and `PH2-E3-10`. This session did not write the mirror.

## Current — PH2-E4-08 router audit preparation, 2026-11-15

Audit preparation for the production router is [`docs/PH2-E4-08-ROUTER-AUDIT-PREP.md`](PH2-E4-08-ROUTER-AUDIT-PREP.md). The card stays `[~]`. The contract, the tests, and Rust CI were already on `main`. This page does not choose a treasury address, does not change the Wasm, and is not the written audit `PH2-E5-02` requires before mainnet. Notion sync pending for PH2-E4-08.

## Current — PH2-E4-05 F16 sign-in operator email, 2026-11-14

A sign-in `MailerError` still logs `auth.email_send_failed` and still answers 502 or 503. The request then schedules an operator email with `ctx.waitUntil` and does not await it. The cron is not the detector: the failure is not stored, and reading Workers Logs from `scheduled()` is not available here. Key: `f16-signin-email-failed:<UTC hour>/<recipient hash>`. Gate: `ALERTS_SEND` exactly `send`. Recipients: `ALERTS_ALLOWLIST`. No database read. Missing `EMAIL_API_KEY` or `EMAIL_FROM` logs `action: 'email_channel_down'` and does not call Resend. The same channel means a Resend outage fails this email too. Telegram (decided 2026-10-29) is not wired. No user alert. **Has fired on production: undetermined** — not in the Worker `b98b8aa` that health reported earlier today, and no inbox was read. The stale backlog clause "F10/F11 on production wait on migration `0009`" is removed. `0009` is recorded applied on preview and production (`docs/ops/neon-migrations.md`, 2026-10-31) and as Met in `docs/ops/secrets.md`. This session did not query Neon. The card stays `[~]`. Notion sync pending for PH2-E4-05.

## Current — PH2-E2-06 one-click unsubscribe, PM review, 2026-11-14

PM review 5903652258 accepted the path, the all-optional switch, the 90-day token, and `ALERTS_UNSUBSCRIBE_SECRET`. Fatih still reviews the public API before merge. The POST now accepts RFC 8058 §3.2 multipart as well as urlencoded. The §8.3 body is used with verified errata 5117's boundary. GET returns an HTML page that says opening the link does not change alerts, and it does not write. The three optional writes are one database transaction on the existing store. No migration. The card stays `[~]`. Notion sync pending for PH2-E2-06.

## Current — PH2-E2-06 one-click unsubscribe, 2026-11-10

`POST /api/v1/alerts/unsubscribe` (RFC 8058) turns off every optional alert kind for the user in the token. GET does not write. Required kinds stay on. The route does not send mail and does not move XLM. No caller was added for `approaching_critical` or `allowance_expiring`. `GET` and `PATCH /me/alert-preferences` are unchanged. The card stays `[~]`: nothing in the API cron calls `dispatchUserAlert`, and production sending still waits on Fatih. Decisions for him, not accepted: 90-day token TTL, list-level (all optional kinds) rather than per-kind, and a new secret `ALERTS_UNSUBSCRIBE_SECRET` instead of `SIGNIN_CODE_PEPPER`. DevOps: set that secret on `evergreen-api-preview` first; production waits for Fatih. No value is in the repo. Notion sync pending for PH2-E2-06 and PH2-E4-05: the tasks data source returned `object_not_found` for this session's integration, so the mirror was not read or written. A full presence diff was not run.

## Current — PH2-E4-05 F14, F17 and F18 operator email, 2026-11-10

Checkpoint 1 of `PH2-E4-05`. The API cron emails operators for F14 (`read_failed`, one email per invocation, no database read on the send, Resend key per UTC hour) and for F17/F18 (setting names only, Resend key per sorted names and UTC day). If `EMAIL_API_KEY` or `EMAIL_FROM` is the missing setting, F17/F18 logs `action: 'email_channel_down'` and does not send; the fallback is undetermined. F16 is not wired. No user alert, and no `approaching_critical` or `allowance_expiring`. The card stays `[~]`: DoD-2's alert clause is not met. The serving production API includes the F14, F17 and F18 senders (`GET /api/v1/health` at 2026-11-14T11:13:50Z reported `b98b8aa8`, which contains `3b13f3a3`, #615 `56f31776` and #616 `806f480`). Whether an alert has fired is **undetermined**. Notion sync pending for PH2-E4-05.

## Current — PH2-E4-05 F9 slow-tick threshold is 12000 ms, 2026-11-10

`SLOW_TICK_RPC_MS` is 12000. The comparison stays strictly above. PM decision 2026-11-10, revisable by Fatih. Production `rpc_ms` on 10 Nov 2026 since 11:30 WIB, 10 samples (4435, 5303, 6415, 7329, 7493, 8211, 9026, 9359, 10057, 13160), median 7852 ms, max 13160 ms. That value is the sum of getNetwork and getLatestLedger, each with a 10 s timeout, so 3000 ms alerted on every successful tick. The card stays `[~]`: DoD-2's alert clause is not met. The serving production API includes this 12000 ms constant (`SLOW_TICK_RPC_MS` at `b98b8aa8`, health 2026-11-14T11:13:50Z). Whether an alert has fired is **undetermined**. Notion note sync pending for PH2-E4-05. A full Notion presence diff was not run this session; the task was this constant only.

## Current — PH2-E2-06 alert preferences screen, 2026-11-10

Draft #602 builds `/dashboard/alerts/`. The page reads and writes optional preferences through `GET`/`PATCH /me/alert-preferences` and does not send mail. Copy: a persistent entry warns at 1 day, about 17,280 ledgers; allowance reminders are 30, 7 and 1 days; a temporary entry is not emailed during beta; approaching shows the warning and critical chips. The sidebar item is not added (`chrome.mjs` is shared). A 6-second close, event ids, send cadence, the sender address, and `ALERTS_SEND` stay undetermined. Nothing calls `dispatchUserAlert` from this screen. The card stays `[~]`. Notion sync pending for PH2-E2-06.

## Current — PH2-E2-06 alert preferences route, 2026-11-08

`GET` and `PATCH /api/v1/me/alert-preferences` (`docs/API.md` §6a). Optional kinds can be turned off or reset to the default; required kinds cannot. The user id comes from the session. The route does not send mail and does not move XLM. Migration 0011 was already on `main` and applied to preview and production on 2026-11-05; the BACKLOG row that still said the card was waiting on those tables was corrected. Nothing calls `dispatchUserAlert` from the API cron or the scheduler yet. The screen spec in #602 is answered in `docs/API.md` §6a and the design: no verification column, no `ALERTS_SEND` read, no outbox history route, and `sent` means Resend accepted. Lead time, the approaching-expiry severity, and F3/F5 email stay decisions for Fatih. Notion sync pending for PH2-E2-06.

## Current — PH2-E4-05 send failure stays inside one recipient, 2026-11-08

On `origin/main` at `852f11d`, a thrown `fetch` or a Resend non-OK response inside F11 rejected `scheduled()` before the other operator, F10 and F9. Each of F11, F10 and F9 now catches that per recipient, logs `action: 'send_failed'` with no address, and continues. Alert semantics otherwise are unchanged, including F9 leaving a stale slow tick to F11 and F14's `read_failed`. Mutation: 4/4 guards caught (the three catches, and the log builder). The serving production API includes this per-recipient catch (`852f11d` is an ancestor of `b98b8aa8`, health 2026-11-14T11:13:50Z). Whether an alert has fired is **undetermined**. The card stays open: DoD-2's alert clause is not met. Notion sync pending for PH2-E4-05.

## Current — PH2-E3-09 registered, 2026-11-08

SOW 2 workshop assets had no backlog card. `PH2-E3-08` stays Done. **`PH2-E3-09`** `(F · DES)` is `[~]`: a 16:9 slide template (online and offline) and announce / reminder / recap event cards, merged [#605](https://github.com/Fatihmaull/evergreen/pull/605) (`efed7fa`, 2026-11-10). Weight undetermined. The row is not in `phase-2/PHASE2-PLAN.md`. Notion sync pending.

## Current — PH2-E4-05 cron test covers F9, 2026-11-08

#598 (`cef-failure-mode-proof`) was red because the cron test still built migration 0005 after #587 (`41692cd`) added `WHERE ok`, `rpc_ms` and a fourth check. The test now applies 0010 and exercises F9 on the real `scheduled()` handler (fires, does not fire, kill switch). `apps/api/src` was not changed. Production and preview API health both served `8166908` on 2026-11-08. Whether F9 has fired on production is **undetermined**. The last successful production scheduler deploy is `fb8b331` ([run 42754953873](https://github.com/Fatihmaull/evergreen/actions/runs/42754953873)), which inserts `rpc_ms`. The serving API includes the 12000 ms threshold. Notion sync pending for PH2-E4-05. The card stays open: DoD-2's alert clause is not met.

## Current — design language extended to every medium, 2026-10-15

Design audit, then Fatih's five decisions of the same day, applied in
`web-reference/design-language/`. **Task ID: `PH2-E3-08`**, registered on
2026-10-18 by #332 under hard rule 8, after this note was written. #304 merged on
2026-10-19 as `e3248ca`, so the card is done. Added `brand.md`, `formats.md`, `infographic.md`,
`motion-graphics.md` and `source/` (vector masters traced from the shipped
mask at IoU 0.9927, the favicon set, seven canvas templates and their renders).
Corrected contradictions inside the directory (radius, uppercase, chip size,
docs type sizes), gated `claims-and-copy.md` on phase-2 features shipping, and
pointed the README at production. Decisions: the header mark is the mark
(`W4-D22-08` gets its favicon; the figurative search is still open); the hero
video is left until the phase-2 dashboard is done; two dark-ground state marks;
design is set in `web-reference/design-language/` and implemented by the web
agents (kickoffs amended); Inter confirmed. **Nothing in `apps/` changed** —
wiring the favicon, the dashboard's extra font weights, the uppercase table
headers and the docs' 11px tag are handed to the web track. No testnet
operation. Notion sync pending.

---

## Current — PH2-E1-04 mainnet refused in extend, scan allowed, 2026-10-23

#343 (Rakha) merged as `c3f1108`. `evergreen extend` refuses any network but testnet before anything is prepared, with the reason, for both dry run and live submit. The GitHub Action gained `network` (testnet|mainnet, default testnet) and `rpc-url` inputs, so it can scan mainnet read-only. Testnet extend and mainnet scan are tested. `PH2-E1-04` was ticked in `BACKLOG.md` by #398. No testnet operation. Notion sync pending for PH2-E1-04.

## Current — PH2-E4-07 router spike: instance + code only, 2026-10-22

One `fee_and_extend` invocation with one user signature took the fee and extended another contract's instance and code (tx `3c112235…de24a`). Persistent data is out of reach, because soroban-sdk 27.0.6 only extends another address's instance and code. On the spike subject, instance + code is 99.21% of the simulated rent. The share on real watched contracts is undetermined. For PH2-E3-04, the router covers instance + code for users without an allowance, and what happens to persistent entries is a decision for Fatih. Evidence: [`docs/evidence/2026-10-22-router-spike`](evidence/2026-10-22-router-spike/README.md). Notion sync pending for PH2-E4-07.

## Current — PH2-E0-02: there was no evidence freeze, 2026-10-15

**The card's premise was false, and the card was re-scoped by Fatih (option A).** The premise was that `check:evidence-integrity` pins `core`, so `core` was frozen until a tag-based gate replaced it. Measured:
- **No pin:** with `core` edited and `dist` rebuilt, the full `pnpm check` exits 0.
- **Why:** the verifier only hashes files inside each bundle against that bundle's own `SHA256SUMS`.
- **Origin:** the claim first appeared in this repository in the #296 evidence README on 2026-10-14. It predates #296: it came from the extraction, through the handover and the PM prompt for #296 (Fatih's PM, 2026-10-15), then copied into `B-D31-04`, plan Q2 and the card, without anyone reading the verifier.
- **Where it is corrected:** `B-D31-04`, Q2 and the card. The replay-at-`sourceCommit` procedure is in [`W3-D18-03-CAPTURE.md`](W3-D18-03-CAPTURE.md), measured on C at `c38e77f` (exit 0).
- **Tag:** `sow1-final` is on `fb93b66` as a record of what was submitted, not a gate input. The tag message explains why it is not on `d337153`.
- **No new gate.**

**Nothing was ever blocked by `PH2-E0-02`.** Its dependencies were removed in #300.

## Current — phase 2 registered (PH2-E0-07), 2026-10-15

Every phase-2 card from [`phase-2/PHASE2-PLAN.md`](../phase-2/PHASE2-PLAN.md) is now a row in `BACKLOG.md` § Phase 2: **43 new `PH2-` IDs**, plus three backlog cards that keep their existing `B-D31-01/02/03` IDs. `scripts/task-id.mjs` learned the `PH2-` form, with tests in both directions, and `check:task-ids` now also scans `phase-2/`, where every provisional label was rewritten to its ID. `PH2-E0-01` is ticked: #296 and #297 are on `main`. Owners changed on two existing rows, per the confirmed plan: `B-D31-01` S → R · CER, `B-D31-02` F → F · CEF.

**Notion sync: done 2026-10-18.** The connector was first on a different workspace (IBUNDA.ID), and nothing was written there. After Fatih reconnected it, `notion-get-self` reported "Fatih maulana's Notion" and the Evergreen Tasks database read correctly. 70 missing rows were created: the 68 known, plus `PH2-E1-09` and `PH2-E3-08`. A presence diff in both directions then found **0 missing and 0 phantoms**: 220 Notion rows, all distinct, which is every `BACKLOG.md` ID plus the retired ~~W3-D18-02~~.

## Current — W4-D22-08 supplied website mark requested

Fatih asked Rakha on 2026-09-30 to place the supplied Evergreen JPEG mark in
the existing brand slot beside “Evergreen,” as shown in the reference screenshot.
Work is isolated on `feat/W4-D22-08-site-logo`: the marketing header and
dashboard sidebar now share one small static asset, without changing the hero,
navigation structure, type or motion. The supplied JPEG remains unchanged as
the source; the build derives a self-contained SVG alpha mask from it. The
mark is white on pine and green on light pages, with transparent surroundings
and a 24px slot. Visual inspection covered the landing, About page, and
dashboard. The 31-route build passed; the existing desktop/mobile geometry is
unchanged. Generated pages also refresh the evidence-page bundle count from
72 to the current 74. This reopens only that part of the
previously descoped logo task; the figurative-mark search in BACKLOG remains
unverified and is not implied by the website change. No Testnet operation or
evidence rewrite is involved. Notion sync for W4-D22-08 is pending.

---

## Current — W4-D28-03 Week 4 review and snapshot #4, 2026-09-29

The shared [review](W4-REVIEW.md) and
[dated snapshot](evidence/2026-09-29-w4-review/README.md) were prepared from
main 7434887 in an isolated worktree. The baseline full pnpm check passed:
818 Vitest tests and the remaining Node suites; evidence integrity covered
39 bundles and 919 manifest entries. The SOW checker reads Deliverables 1
and 2 as Present on all evidence items but reports Deliverable 3 Partial,
with the 3–5 minute demo-video URL the sole absent evidence type. Stage 2
policy-signer capability is not available, and READY remains 2 PASS plus
2 HUMAN calls. The missing Week 3 snapshot was not backdated or replaced.
This review task is complete; the Week 4 milestone itself is not. No
Testnet write, evidence rewrite, video edit, or hosted migration occurred.
Notion mirror sync is pending, and Fatih reviews/merges the branch separately.

---

## Current — assessor-doc corrections, 2026-09-29

[#282](https://github.com/Fatihmaull/evergreen/pull/282) corrected the pages an assessor reads so they match the published CLI
and the live dashboard. The README quickstart points at
`@evergreen-stellar/cli@0.1.1`. The dashboard "extend now" claim is removed.
Deliverable 2 uses one sentence in `docs/SOW.md`, `docs/SUBMISSION-INDEX.md`,
and `docs/EVIDENCE.md`: all four evidence items exist, and the capped
policy-signer capability is not available. No npm publish, no `packages/core`
behaviour change, and no edit under `docs/evidence/`. Notion sync is pending.

## Current — W4-D27-04 npm CLI 0.1.1 published; closeout review pending

Fatih merged the narrow archived-entry display fix in #262 and the version
candidate in #265. Rakha published only `@evergreen-stellar/cli@0.1.1`
manually from clean `main@9a67696` on 2026-09-27 after full `pnpm check`,
normal dry-run, pack and external-install checks. Two earlier web-auth
attempts timed out with no registry write; the third completed after browser
authorization. Public registry readback gives `latest=0.1.1`, and its tarball
SHA-256 matches the final-main pack byte-for-byte. A fresh install from the
registry reproduced C's archived human output without a fabricated end
ledger/date (exit 1) and A's live projection (exit 0), using read-only Testnet
scans ([publication evidence](evidence/2026-09-27-cli-0.1.1-published/README.md)).
The immutable npm `0.1.0` and its source-matched GitHub Release remain
historical artifacts; no `0.1.1` GitHub Release is claimed. Core/shared types
were not separately published, no Testnet transaction or B/C/shared write ran,
and structured core issue #235 remains open. Closeout repo review/merge and
Notion mirror sync remain pending.

---

## Closed — W4-D27-03 CLI GitHub Release published

The [GitHub Release `cli-v0.1.0`](https://github.com/Fatihmaull/evergreen/releases/tag/cli-v0.1.0)
was published 2026-09-27 08:53:54 UTC after #259 merged. The remote annotated
tag `c6180613` peels to `3d2ffa57fd081a973deac625f49aa1457f0dd74e`,
the source used for npm `0.1.0`; it is distinct from the Action's `v1` tag.
The public body follows the [reviewed notes](releases/cli-v0.1.0.md), with
release-medium link/heading adjustments, and discloses the archived-TTL
display defect [#235](https://github.com/Fatihmaull/evergreen/issues/235).
The presentation fix in #262 is **not** in the immutable npm `0.1.0`; it was
later published separately as npm `0.1.1` under W4-D27-04. This historical
release is public, not a draft or prerelease. Readback was verified and
tracking PR #263 merged. Notion sync remains pending.

## Current — W4-D26-02 guides merged; current Action example in review

Rakha drafted the [engine](ENGINE-SETUP.md) and [Action](ACTION-GUIDE.md)
guides against the shipped entry points and the external `@v1` Action run;
Fatih merged them in [#258](https://github.com/Fatihmaull/evergreen/pull/258)
on 2026-09-27.
The repository cron is decide-only: it does not receive a
signer secret or call `engine:execute`. The latter is a bounded local operator
path with an attempt journal, not a turnkey unattended live scheduler. A guide
can explain those boundaries but cannot certify READY outcome 4 without a
separate operator trying a non-guinea-pig contract. On 2026-09-29, a
[separate fixture run](https://github.com/rakhargo/evergreen-check-smoke/actions/runs/36581018892)
at commit `8197119` verified `Fatihmaull/evergreen@v1` with CLI `0.1.1`:
green succeeded; red failed at threshold exit 1 as intended. The original
`0.1.0` run remains historical. The Action guide's user example now pins
`0.1.1` on a separate review branch; this does not clear the unrelated-human
READY outcome 3. Notion sync for `W4-D26-02` is pending.

---
## Current — W4-D25-03 public Action tag verified

The remote annotated tag `v1` peels to the same Action commit `2a4ab0a`
that passed the SHA-pinned external test. The separate
[fixture run 36255608415](https://github.com/rakhargo/evergreen-check-smoke/actions/runs/36255608415)
used `Fatihmaull/evergreen@v1`: green succeeded at exit 0, red failed
at threshold exit 1, both on Testnet A with declared keys and CLI 0.1.0.
[Original Brave/Spectacle screenshots and tag readback](evidence/2026-09-26-action-v1-tag/README.md)
are recorded. `W4-D25-03` remains In progress pending Fatih's review
and merge of this evidence. The separate-repo test's unrelated-human
caveat stays with `W4-D25-02`. Notion sync for `W4-D25-03` is pending.

## Current — W4-D25-02 external Action path verified technically

The independent [fixture repository](https://github.com/rakhargo/evergreen-check-smoke)
ran `Fatihmaull/evergreen` pinned to main `2a4ab0a` with published CLI
`0.1.0` against Testnet A. [Run 36254970083](https://github.com/rakhargo/evergreen-check-smoke/actions/runs/36254970083)
shows the green job succeeding with four healthy entries at 17,280 ledgers
and the red job failing with Action exit 1 at 2,000,000. Both used the
same declared keys; setup and npm resolution succeeded. The
[dated record](evidence/2026-09-26-external-action-smoke/README.md)
binds the fixture commit, workflow, keys and job links. This proves the
separate-repository consumer path, while an unrelated human has not yet
run it. `W4-D25-02` remains In progress until that stronger acceptance
question is decided; `W4-D25-03` still needs tag `v1` and screenshots.
No transaction or protected-contract write. Notion sync for
`W4-D25-02` is pending.

---

## Current — W4-D22-13 app-aware gates in review

On a branch separate from the Action-guide update, Rakha reproduced [#196](https://github.com/Fatihmaull/evergreen/issues/196)
with two failing regression tests: `check:locale` ignored unpinned formatting
under `apps/web/src`, and ESLint did not apply the TTL-comparison rule to
browser `.mjs`. The repository locale gate now walks app source while excluding
generated public bundles and test fixtures; ESLint shares the same policy
restriction between TypeScript and browser JavaScript. Both tests turned green,
as did the focused locale and lint gates. The full gate is required before
publication, and Fatih review remains;
the separate browser-CI task #197 is not claimed here. Notion sync for
`W4-D22-13` is pending.

---

## Current — W4-D26-05 Neon defaults measured; usage/decision pending

Rakha created a personal Free-plan `Evergreen Preflight` project in the AWS
Singapore region with one `production` branch. Read-only Neon Console readback
shows the primary compute autoscaling from **0.25 to 2 CU**, with scale-to-zero
after **5 idle minutes**; it was later observed suspended. Billing displays
**100 compute hours per project**. The project currently reports **0 CU-hours
since Sep 27**, but the console warns usage metrics may lag by an hour and are
not updated for inactive projects. This is a measured configuration ceiling,
not an observed average under the intended workload or a verified quota reset
date. [Issue #260](https://github.com/Fatihmaull/evergreen/issues/260) was **closed on
2026-10-01 with the decision deferred past 2026-10-02**: Neon is not adopted for
this submission. The SOW names no database, so hosted adoption moves no §6.2 row;
usage measured at 0 CU-hours means nothing forces the call now; and `W4-D26-07`
and `W4-D26-08` are still open, so adopting first would mean migrating twice. The
work stays tracked at `W4-D26-06/07/08`. This operator did not open a
connection string or secret, change compute settings, run a schema migration,
or submit a Testnet transaction. W4-D26-05 is In progress; Notion mirror sync
is pending.

---

## ✂️ Current — `W3-D21-01e` cold start CUT 2026-09-25, carried to `B-D31-03`

**Recorded here per the `[-]` rule, because a task cut deliberately is a decision
and a task that quietly never happens is an oversight.**

The cold-start read was scheduled Thu Sep 24. By Sep 25 guinea-pig C's crossing is
that evening and three captures follow on Saturday, and the task's own window closed
Saturday. It is cut, not slipped, and carried forward as `B-D31-03` with a date after
submission.

**Why it costs less than it looks.** Under §6.2 it moves no row — documentation is
already an evidence type that exists, and D3's single absent type is the demo video.
Its purpose, rehearsing a cold reader's experience, has largely been served by
[`SUBMISSION-WALKTHROUGH.md`](SUBMISSION-WALKTHROUGH.md), which is the surface Kenny
actually reads and had every link verified end to end. What remains is
post-submission documentation quality: real, and not graded.

🔴 **What is genuinely lost, stated rather than glossed.** Fatih's unaided
comprehension could only be measured once, and it was never measured. The
instruction not to explain the engine to him was kept — nobody walked him through
it — so the resource was preserved right up to the point it expired unused. That is
the cost being accepted, and `B-D31-03` carries it as a debt rather than closing the
question.

---

## Current — C expiry observed at 12:02 UTC

The read-only collector observed C at 2026-09-26 12:02:42.713 UTC /
19:02:42.713 WIB, ledger 4,880,115. Both C end ledgers had passed:
instance 4,880,097 and persistent 4,880,099. The frozen v1 verdict
remains unverified / INVALID_SUBJECT_TTL, exit 2; a separate offline
assessment verifies the sealed source, embedded 00:01 UTC live C baseline
and unchanged controls, returning expiry-observed, exit 0. Raw JSON/RPC,
TXT, checksums, separate assessment and inspected native terminal
replay screenshot are in
[dated evidence](evidence/2026-09-26-c-expiry-1202/README.md). No
transaction, extension, restoration or email. Friday's Rakha slot remains
missed; Fatih's raw Friday fallback has not been received. Shared
acceptance of W3-D18-03 remains open; no checkbox is flipped to Done.
Notion mirror sync is pending.

## Current — C 06:00 UTC second decay checkpoint retained

At 2026-09-26 06:00:29.362 UTC / 13:00:29.362 WIB, the read-only collector
observed C at ledger 4,875,768 with 4,329 instance ledgers remaining.
The write guard refused C; strict offline replay returned crossing-refused,
qualifiesCrossing true, exit 0. The complete sealed five-RPC bundle and
inspected native Konsole/Spectacle replay screenshot are in
[the dated evidence](evidence/2026-09-26-c-crossing-0600/README.md).
The original 00:01 UTC baseline remains intact. Friday's Rakha slot remains
missed; Fatih's raw Friday fallback has not been received. No transaction
was sent. The later expiry observation is recorded above; it waited until
an observed ledger above 4,880,099, per merged #253. Shared acceptance
is still pending.
Notion mirror sync is pending.

## Current — C 00:01 UTC decay checkpoint retained

At 2026-09-26 00:01:34.722 UTC / 07:01:34.722 WIB, the read-only collector
observed C at ledger 4,871,461 with 8,636 instance ledgers remaining. The
write guard refused C; strict offline verification returned
crossing-refused, qualifiesCrossing true, exit 0. The complete sealed
five-RPC bundle and original Konsole/Spectacle replay screenshot are indexed
in [the dated evidence](evidence/2026-09-26-c-crossing-0001/README.md).
This is a valid live C baseline for later expiry assessment if the original
Friday bundle is unavailable. The first invocation at 00:00:07 UTC wrote no
bundle because the output parent did not exist; the successful observation
retains its actual 00:01 timestamp. Rakha's Friday slot remains missed, and
Fatih's raw fallback artifact has not been received. No transaction was sent.
The 06:00 UTC and later expiry observations are recorded above; Shared
acceptance remains pending.
Notion mirror sync is pending.

## Current — W4-D27-02 CLI 0.1.0 published

[`@evergreen-stellar/cli@0.1.0`](https://www.npmjs.com/package/@evergreen-stellar/cli/v/0.1.0)
was published manually from merged `main@3d2ffa5` using `pnpm publish` after npm
web/2FA authorization. Registry readback confirms public access, version `0.1.0`
and integrity `sha512-nh2/vlgolMDyEcM7tSrQkPAysIA4UsXeX0Vxx9hDqjA/KHaMhTsaViBsAC12+0HQVYNgcvJ1IRuvf0Pt4qFzJg==`.
A fresh registry install contains only the CLI under the Evergreen scope; the
installed binary exposes `--threshold`, scans Testnet A with exit 0 at the default
and exit 1 at `2000000`. No Stellar transaction, secret read or evidence rewrite
occurred. D1's npm row and D3's npm-link row are present; the demo video is the
only missing SOW evidence type. Notion mirror sync is pending.

## Current — Stage 2 no-go recorded; truthful guide merged

Fatih accepted Option 3 in #183: no-go for the direct passkey-kit adapter, no
automatic OpenZeppelin pivot without separate enforcement evidence, retain the
verified Stage 1 route, and ship policy scoping honestly as partial with full
scoping deferred to SOW 2. ADR-002 records that outcome through #230; #191 merged
the corresponding public guide and task reconciliation. No provider was deployed,
no policy-signer transaction occurred and no historical evidence was rewritten.
The remaining funder/lead scope conversation is a human action.

## Current — real dashboard live; web and CLI/engine ownership remain split

**Two agents work this repository, split by path.** The standing statement of
who owns what is in `BACKLOG.md` beside the web rows; neither track edits the
other's paths, and nobody edits `docs/evidence/`.

- **The real dashboard merged in #234**, replacing the production placeholder
  with twelve routes and making the SOW `D3.dashboard` evidence type present.
- Browser scan/runtime guards cover route completeness, read-only bundling,
  rendering and fabricated figures. Rent is available through the read-only path.
- **Still on the CLI/engine track:** an archived entry may be returned with
  `liveUntilLedgerSeq: 0`; core exposes raw zero/negative figures and the CLI can
  print them while correctly labelling the entry expired. The dashboard confines
  raw TTL reads and refuses to render those fabricated values.

## Current — original engine alert screenshots captured

The two messages from the accepted Sep14 scheduled A-save proof are now retained as
[dated Gmail screenshots](evidence/2026-09-22-alert-screenshots/README.md): the
confirmed instance extension and the critical shared-code write-guard refusal.
Their visible subjects and bodies match the original intents, Resend IDs and
transaction/entry data. They were captured on Sep22 from the original messages;
no email was resent and no Stellar interaction occurred. The original Sep14 record
stays unchanged. SOW Deliverable2 now has all four evidence types; the policy-signer
guide merged in #191 while the named capped-signer capability remains Partial.
W3-D17-03 stays In progress pending Fatih's status reconciliation. Notion mirror
sync is pending.

## Reference — September21 final B observed; v1 verdict retained, assessment merged

> 🔴 **This is a tooling gap, not an evidence gap, and the difference matters to
> anyone opening this in October.**
>
> **The chain state at B's expiry was observed and recorded at the right moment** —
> three read-only attempts at 12:00:35, 12:02:24 and 12:04:29 UTC, each with its
> sealed bundle, raw RPC responses, embedded Sunday baseline and a native terminal
> screenshot. The observation is complete and committed.
>
> What the v1 tooling cannot do is **say "this is an expiry."** The verifier was
> written expecting an expired entry to be *absent*; the public `getLedgerEntries`
> contract instead permits a returned entry with `liveUntilLedgerSeq: 0`, which is
> what happened. The verifier therefore declines to classify a good observation.
>
> *"Slot 4 was missed"* and *"slot 4's verdict is unrenderable"* describe very
> different situations. This is the second. `W3-D18-03a` addresses it by assessing the
> sealed record offline, without modifying the frozen verifier or any existing bundle.

W3-D18-03a / #214 was merged in #216 as a separate offline assessment. It first
authenticates and replays the sealed original verdict with the existing verifier,
then evaluates the documented non-live response using the verified same-subject
live baseline and unchanged shared-code control. All three original final reads
produce separate `expiry-observed` reports; their original `unverified` verdicts
remain unchanged. Regression tests reject still-live/boundary data, absent or
invalid baselines, control changes, malformed zero representations and tampered
captures. Internal review and Fatih's technical verification completed before
merge; Shared acceptance of the broader D18-03 row remains separate. See the
[compatibility assessment](W3-D18-03a-EXPIRY-REASSESSMENT.md).

The19:00 checkpoint was collected with raw bundles and native screenshot, but three
attempts reproduce `unverified` / `INVALID_SUBJECT_TTL`, exit2. The public RPC returns
B instance/persistent data with `liveUntilLedgerSeq: 0` after the baseline end ledgers;
the current verifier only accepts their absence. [Evidence and interpretation](evidence/2026-09-21-b-crossing-1200/README.md).
No capture runtime changes, transaction or altered manifest. All31 fingerprints
match; the live Sunday baseline remains verified. Three prior checkpoints passed,
not four. [#214](https://github.com/Fatihmaull/evergreen/issues/214) is resolved and
W3-D18-03a is Done through #216. D18-03 remains In progress for C and final Shared
acceptance; no earlier blocker or pending merge is implied.

## Reference — September21 midday B checkpoint

Checkpoint3/4 observed06:00:30.776 UTC /13:00:30.776 WIB: B instance4,319 remaining
at ledger4,789,368; `crossing-refused`, `qualifiesCrossing: true`.
[Midday evidence](evidence/2026-09-21-b-crossing-0600/README.md) includes the complete
sealed raw bundle and an inspected native terminal screenshot of its later replay.
B/shared expiry ledgers unchanged, A/shared controls live, no transaction/email.
All31 capture-runtime hashes unchanged; publication checks isolated. Sunday#206
and morning#210 are merged. Final19:00 WIB expiry, C and acceptance remain open;
D18-03 stays In progress. Notion sync remains pending from the unavailable source.

## Reference — September21 morning B checkpoint

Checkpoint 2/4 captured at 00:00:19.735 UTC / 07:00:19.735 WIB: ledger 4,785,046,
B instance 8,641 remaining, `crossing-refused`, `qualifiesCrossing: true`.
[Morning evidence](evidence/2026-09-21-b-crossing-0000/README.md) retains the sealed
raw JSON/RPC and TXT bundle plus an inspected native terminal screenshot. A/shared
controls live; expiry ledgers unchanged from Sunday. No transaction or email.
Capture runtime retains all31 fingerprints without rebuild; publication worktree
is separate. Sunday #206 is merged and its live baseline remains preserved.
D18-03 stays In progress: today13:00/19:00 WIB, later C capture and final acceptance
remain open. Notion D18-03 mirror sync remains pending (data-source unavailable
in the most recent lookup); no completion is inferred from this checkpoint.

## Reference — September20 B checkpoint

B crossing observed at12:00:29.335 UTC, ledger4,776,408: instance17,279 remaining,
normal threshold17,280, `crossing-refused` and `qualifiesCrossing: true`.
[Sealed evidence](evidence/2026-09-20-b-crossing/README.md) includes five read-only
RPC calls and live A/shared controls. No transaction or email. Runtime01394cc
retained without per-capture rebuild; publication checks use a separate worktree.
Original capture remains available as Monday's live baseline. D18-03 stays
In progress: three Monday B checkpoints, C capture and final acceptance remain.
Notion D18-03 mirror validation/sync pending: canonical data-source lookup returned
`data_source_not_found` at preflight. Earlier acceptance decisions are unchanged.

## Reference — Sep18 observer startup and recovered incident verified

The installed systemd observer started automatically at07:00 WIB. Snapshot09:08
covers26 five-minute starts through09:05:25 healthy assessments and one observer-error
at07:30. Its critical email was provider-accepted and separately confirmed in the
recipient inbox; the observer recovered at07:35 and had no active incident at the
snapshot. Exact transport/root cause is not established by these logs. [Evidence](evidence/2026-09-18-watcher-startup/README.md).

This verifies actual startup, not just an armed timer, and a real observer-failure
notification/recovery. No runtime/policy change, extra mail or transaction was made.
D18-01 monitoring remains In progress; D18-03 and the B/C captures are not complete.
The rest of the Sep18 checklist, including fresh cadence evaluation, must not be
inferred from this bounded snapshot. Published in [PR #201](https://github.com/Fatihmaull/evergreen/pull/201), with summary in #104. Notion D18-01/03 notes synced, statuses remain In progress; full150-row presence check found no missing or phantom IDs. Fatih review/merge pending.

## Reference — reconciled September17 state

- **Accepted/closed:** #140 (alert/failure acceptance, all three template deliveries),
  #141 (independent GitHub observer with effective warn420/critical540), #128 (fixed
  fixture-clock race). #181 merged; #182 merged and main CI passed. D17-04 and
  D18-02a remain accepted under #166/#130; do not request their acceptance again.
- **Residual risk accepted, not removed:** engine and watcher share the Resend/mailbox
  delivery path. Manual wall-clock B captures do not depend on receiving an alert.
- **D17-03 remains In progress/Fatih:** technical evidence complete; #140 explicitly
  excludes this task's own status reconciliation from its closure. No further email
  is needed absent a new specific requirement. D18-01 remains In progress for actual
  scheduler/operational checks, not because observer acceptance is missing.
- **Operations:** pinned main0f14d65 watcher unchanged, warn420/critical540, armed for
  Sep18. Recheck actual startup on that date. `pnpm measure:cadence` supplies fresh
  measurements; do not restate a moving median as current policy.
- **People/times:** all four B capture slots are confirmed in the canonical
  `ops/crossing-schedule.json` (#180), Rakha primary/Fatih backup. Use generated
  runbook tables; reminders do not execute captures. Future B/C events and D18-03
  evidence collection are still open.
- **Stage2:** #162 report merged and #161 closed as historical provenance. The
  unresolved Shared D20-01 decision is now tracked in [#183](https://github.com/Fatihmaull/evergreen/issues/183).
  D19-01/02/03 remain Blocked; D20-02 conditional and D20-03 guide scope unresolved.
  No replacement architecture or final ADR/SOW decision is inferred.
- **W3 closeout:** D21 evidence review, fresh-machine test, independent Fatih cold
  start, READY decision and slack accounting remain Pending. W4 work is not part
  of this reconciliation. W3 checkbox totals remain17 Done,4 In progress,10 Pending,
  3 Blocked; no completion was inferred from an issue closure with narrower scope.

Earlier sections below are dated publication/history snapshots, not current status.

## Reference — D21 evidence/slack preparation, Sep17

Working on D21-01/D21-02 from mainbd7f245. [Verified preparation](W3-D21-PREPARATION.md)
records seven W3 integrity checks and comparable task-ID snapshots. A-save README
checksum drift was traced to #166 acceptance prose; original README bytes restored
against the unchanged manifest, acceptance preserved separately. No raw chain data,
transaction or older manifest changed. A manifest-inventory gate/regression now
protects these checks. Publish-dry-run's digest-only record is named accordingly.

Snapshot counts:115 early Sep5,123 late Sep5,144 checkbox+one standing Sep10,
148 checkbox+one standing now. Zero slack days are recorded as charged, but actual
effort/slack consumption cannot be inferred from these counts. D21-01/02 In progress;
all future-event, independent-test and Shared gate outcomes remain open. No watcher
startup is claimed before Sep18. Full gate886 tests passed; integrated integrity gate checks22 manifests/622 entries. No remaining actionable finding in this preparation scope. Published in [PR #192](https://github.com/Fatihmaull/evergreen/pull/192); Notion D21-01/02 is In progress with the verified outcome. Full150-row presence check found no missing or phantom IDs. Fatih review/merge and final W3 gate remain pending.

## Earlier — Acceptance publication snapshot, Sep16

Auditing D17-03 and D18-01 against main8b78efd. Success/failure email evidence was
already present; the previously untested approachingCritical template has now
been sent once with an explicit historical/disposable label. Provider acceptance and Rakha's inbox confirmation recorded. The local technical
checklist is complete; no final acceptance is inferred for #140/#141 or D17-03. No new transaction or A/B/C proof.

Installed watcher remains the accepted pinned main0f14d65 runtime, warn420/critical540,
armed for Sep18. Do not re-pin merely to update diagnostic wording. Four capture
slots are confirmed, Rakha primary/Fatih backup per ops/crossing-schedule.json.
Stale handoff prose is being reconciled through generated tables, not another manual
schedule. Watcher independence covers GitHub observation, not email delivery: it
shares Resend/mailbox with engine alerts. #140/#141 acceptance remains Fatih's call.
Full gate882 tests and final schedule/link/evidence checks passed. [Technical closeout](W3-ACCEPTANCE-CLOSEOUT.md) is ready locally. Published in [PR #181](https://github.com/Fatihmaull/evergreen/pull/181); acceptance requested in #140/#141, with Notion D17-03/D18-01 notes synced. Full150-row presence comparison found no missing or phantom IDs. Fatih acceptance remains pending.

## Earlier — September15 readiness snapshot (superseded by #177/#180/#181)

Sep15 operational checks completed against main5998862. A separate email-only
watcher is installed and armed for Sep18 00:00 through Sep21 18:00 UTC; critical540,
warning30, finite dated calendar and checksum-checked runtime. User linger enabled.
Early service run returned inactive/exit0; real GitHub preview and sandbox replay
verified warning/deduplication without sending. B/C captures are before-action and
verified;16 capture tests and full pnpm check (865 total tests) pass. No new transaction or email.

All18 engine-cron job starts in the refreshed sample: median174.37min, max368.58min;
ongoing gap and Sep18 state must still be checked on the day. [Readiness/handoff](W3-SEP18-READINESS.md),
[evidence](evidence/2026-09-15-readiness/README.md). D17-04, D18-02a/#130 and observer
acceptance are not inferred from merges. Existing Fatih-primary/Rakha-backup handoff
still needs confirmation. No claim of unattended B observation. [PR #163](https://github.com/Fatihmaull/evergreen/pull/163) publishes readiness evidence for Fatih review. Notion D18-01/03 remains In progress with the publication outcome. Explicit acceptance/handoff confirmation is requested in #130; no acceptance is inferred.

## Earlier — W3-D19 blocker published for Shared decision

Read-only Testnet28 metadata, captive-core-matching source and offline envelope
checks identify an enforcement mismatch: passkey-kit signs contract invocation auth,
not the native TTL transaction's G-address payer signature. Direct adapter is a
no-go recommendation, not a final Shared/ADR decision or a deployed-wallet test.
[Issue #161](https://github.com/Fatihmaull/evergreen/issues/161) tracks what would
unblock W3-D19-01/02/03, now Blocked. W3-D20-01 is In progress for Shared review.
[Findings](W3-POLICY-SIGNER-FEASIBILITY.md) and reproducible evidence are published in [PR #162](https://github.com/Fatihmaull/evergreen/pull/162) for Fatih review. Stage1 and B/C observation remain unblocked. No provider
installation, deployment, new transaction or timer activation. Notion D19-01/02/03 is Blocked and D20-01 In progress, linked to #161/#162. All-ID presence check found no missing or phantom rows (150 mirrored). Full local gate passed 865 tests; offline reproduction passed separately. No final ADR/SOW change has been made.

## Earlier — W3-D15-02b merged

Per-entry temporary retention is implemented and internally reviewed on
`feat/W3-D15-02b-temporary-policy` (runtime commit 2c3a28a), from main 5998862.
Default-off and repeated-registration veto apply at decision and refreshed execution;
critical opted-in temporary urgency survives alert deduplication. Full check passed
878 tests after the publication CI clock-coverage correction (#128). The disposable-key Testnet extension confirmed expiry 4,686,093 → 4,785,404;
all four setup/extension receipts and explorer captures are retained. One critical
test email reached Rakha's inbox. [Implementation](W3-D15-02b-IMPLEMENTATION.md),
[review](W3-D15-02b-REVIEW.md), [evidence](evidence/2026-09-15-temporary-policy/README.md).

New local watcher preparation uses critical540 above main's 480-minute floor;
offline tests cover inactive and missed-run behavior. The old historical config
is untouched and no timer was activated. No new A proof or B/C/shared-Wasm write.
Merged as #160 after review; the escalation test was strengthened to fail when the escalation is removed. Implementation, review and evidence are merged; the older pending-review language is superseded. Notion D15-02b is Done for verified implementation with PR state explicit. Full presence diff: 148 checkbox tasks, one standing obligation and one mirrored retired ID match 150 rows; no missing or phantom IDs.


## Earlier — W3-D17-05 closed; D17-04 evidence landed


**`W3-D17-05` is met.** #146 merged on top of #142–#144 and the #152 diagnostic fix: all three named failure modes — RPC timeout, insufficient balance, missed run — rehearsed against the real runner with committed receipts. Its offline assertions require **both** the failed-bump alert and a distinct `EXECUTION_INCOMPLETE` diagnostic with unique IDs; reverting #152 underneath that test makes it fail, so it pins the behaviour rather than tolerating it. #145 was never a functional dependency.

**`W3-D17-04` has its evidence, and acceptance is Fatih's.** #147 carries the success/liveness receipts and #146 the failure receipts; the gate needs both and neither alone. No live email or transaction was repeated to publish either — the original A transaction and its receipts are preserved as recorded.

**`W3-D18-02a` remains In progress** pending Shared acceptance in #130. No Shared acceptance is inferred from a code merge or from B/C control confirmation. **#145** — the reusable save harness — and **#155** — B/C observation capture, which is Saturday's machinery and wants to be in well before the crossing — are the two still open.

The corrected pre-flight stands: September 18 readiness, a real-threshold probe with `BELOW` unset, explicit manual-versus-scheduled provenance, and the C crossing capture the unchanged date gate requires. Isolated fixtures verified B-only red, B+C green, C rehearsal red.

## Earlier — Deliverable 1 row 3 met; D17 channels merged

## Earlier — W3-D18-03 crossing capture published

Read-only B/C collector, offline verifier and operator instructions are reviewed and published in [PR #155](https://github.com/Fatihmaull/evergreen/pull/155) from `feat/W3-D18-03-crossing-capture`, directly against main `91ad650` (#154). Full post-review `pnpm check` passed (852 tests), including cross-locale gate regression. [Raw preparation captures](evidence/2026-09-14-bc-capture-preparation/README.md) preserve the original source `2ac20f4` and bytes; B/C remain before action and the B rehearsal cannot qualify. No new transaction, email or timer was run.

D18-03 remains In progress; actual crossings/expiry and Shared acceptance remain outstanding. #146 and #147 have since merged; #145 remains open. The identical test-only fixture clock correction arrived with #146; it is retained once. See [implementation](W3-D18-03-IMPLEMENTATION.md), [operator guide](W3-D18-03-CAPTURE.md) and [closed internal review](W3-D18-03-REVIEW.md). Notion D18-03 is synced to In progress with the PR outcome. Full presence check: 148 checkbox tasks + one standing obligation + one retired ID match all 150 Notion rows; no missing or phantom IDs.


**SOW §6.1 row 3 is met.** Fatih's terminal captures are committed at [`evidence/2026-09-14-d1-capture/`](evidence/2026-09-14-d1-capture/README.md): four entry types, both output modes, cost, archive prediction, and the three-contract scan that resolves the shared code entry to `shared with 2 other contracts`. Deliverable 1 now stands at **three of four rows met**; row 2 (npm publish) is `W4-D27-02`, ~Sep 29, and remains correctly open.

Accepted only after checking the build-freshness markers, not the images — `sharingStatus`, `blastRadiusAtLeast`, a non-empty `issues` array, `expires ~:` — plus every TTL row's arithmetic and `rent + fees = total` in both modes. The folder was renamed from `2026-09-16-` to its actual capture date and `.DS_Store` files were dropped before committing. #126 closed.

## Earlier — W3-D17 notification channels: email live-verified, stubs reconciled

#137 merged as 1ab4921: D17-01's `EmailChannel`, its live-delivery evidence and completed tracking are on main. #138 is reconciled onto that main. Both export sets are kept because they are disjoint, and D17-01's completed status is restored everywhere this branch's older base still showed it open — that stale row was a snapshot of an earlier main, not a reversal of the verified result.

Rakha authorized the reviewed one-email test and clarified the operating preference: carry each task through relevant, necessary e2e validation rather than stopping at mocks or asking again for already-authorized tests. This includes relevant email and Testnet transactions; preserve Testnet-only, capped-purpose operation, B/C/shared-Wasm guards and the existing review/publication workflow. Do not expand tests merely to force a completion claim.

The published EmailChannel made exactly one real Resend POST, accepted as 7c9ac428-8a6c-43e6-936e-5d774aa88462 at 2026-09-14T05:45:24.973Z. [Evidence](evidence/2026-09-14-email-channel-live/README.md). Rakha separately confirmed “Sudah masuk inbox”. API read-back was unavailable with the sending-only key and the mailbox connector returned tool-not-found; recipient confirmation provides the final inbox evidence. Exactly one send, no credential-scope expansion. D17-01 is Done for the implemented/verified channel. D17-03/04/05 engine outcome and automatic-alert proof remain separate. No Stellar transaction was needed. The evidence follow-up landed in #137. Notion read-back confirms Done/Rakha with the matching email ID and separate recipient confirmation.

Rakha approved [the local stub plan](W3-D17-02-PLAN.md). Working on feat/W3-D17-02-channel-stubs from main cbd2a7e. D17-02 is Done/Rakha for the defined local stub behavior. [Internal review](W3-D17-02-REVIEW.md) found no blocking issue and required no production change; Fatih review/merge remains. Two unavailable transports now implement the existing interface, with typed rejection and no side effects. [Implementation report](W3-D17-02-IMPLEMENTATION.md). Fresh full pnpm check passed 728 tests (643 Vitest + 85 Node); both built exports were exercised in a guarded fresh process, and removing each rejection fails its tests. No live provider interaction is needed for a deliberately unavailable stub. Rakha explicitly authorized publication. [PR #138](https://github.com/Fatihmaull/evergreen/pull/138) publishes reviewed implementation 731bbf4 directly against main, with Fatih requested as reviewer.

Rakha authorizes relevant, necessary e2e tests without repeated permission requests. For deliberately unavailable stubs, validation is a built public API refusal test: exports reject without network or credential access. This is not a claim of e2e Telegram/webhook delivery. A real Telegram/webhook send would exceed this task's scope. D17-04/05 remains the September 18 operational priority; B/C/shared-Wasm guards remain intact.

## Earlier — W3-D17-01 published for Fatih review

Rakha approved [the D17-01 plan](W3-D17-01-PLAN.md) and local implementation. Work is on feat/W3-D17-01-email-channel based on main cbd2a7e, including Fatih's merged templates/idempotency changes. The unchanged NotificationChannel interface now has a Resend EmailChannel, explicit-send rehearsal command and validated record input. The reviewed D17-03 wording correction avoids claiming unchanged TTL/safe retry after unverified post-state. The W1 email probe is a retired help-only shim; historical evidence remains. [Implementation report](W3-D17-01-IMPLEMENTATION.md).

[Internal review](W3-D17-01-REVIEW.md) reproduced and fixed one P2 input-consistency defect: ContractData keys now require exactly their encoded owner, while ContractCode can still name multiple consumers. Eight regression cases were added. Fresh full pnpm check passed: 714 Vitest + 79 Node = 793 tests, unchanged gates. Built-command tests use offline provider fixtures. The owner-check mutation was detected and restored, with focused tests passing afterwards. No blocking finding remains in the local review scope. Rakha authorized publication after review. [PR #137](https://github.com/Fatihmaull/evergreen/pull/137) publishes implementation b4514f9 directly against main cbd2a7e, with Fatih requested as reviewer. No merge or auto-merge was performed. D17-01 stays In progress/Rakha pending actual delivery validation. D16-01 remains code-complete/merged with live validation pending. Publication is limited to the reviewed code, tests, docs and coordination; no operational seed read, real email, RPC or transaction is authorized. Notion read-back confirms D17-01 In progress/Rakha with #137, D17-03 In progress/Fatih with the proposed template correction, and D16-01 In progress/Rakha with #122 merged and live validation pending. All-ID presence validation found 149 registered IDs / 150 Notion rows, no missing or duplicate IDs; sole extra is the known retired Dropped ~~W3-D18-02~~. Local D15-02b and handoff files remain separate.

**D16-01 is no longer waiting for review:** Fatih approved and merged #122 on Sep 13, after adding direct execution-selector guard coverage. #120/#121 are also merged. Report it as **implementation complete/merged; live validation pending**. Retain In progress until controlled Testnet validation, currently also tracked by #130. #129 supplies real unsigned simulation, not a successful submitted bump. Proposed efficient closeout: after the email channel is ready, one separately authorized A execution can supply both D16 validation and the success-alert half of D17-04; a manual command does not prove D18-02a's unattended claim. Failure-alert proof remains separate. B/C/shared Wasm remain protected; W2 A proof authorization is not reused.

Fatih has taken and merged D16-02/02b (#135/#134). D16-03 output/history and D17-03 templates are available (#131); actual email delivery is still pending. D18-01 is In progress under Fatih because the delivered cadence is far below the declared 15 minutes; `pnpm measure:cadence` reports the current figures and `WORST_OBSERVED_SCHEDULER_GAP_MINUTES` carries the recorded worst. Next priority is D17-01, then D17-02 and D17-04/05 before **Friday September 18**. #125 temporary policy remains a Shared decision and does not block this sequence. #128 is **closed 2026-09-16**: a clock race reaching `review boundaries`, which #146's `Date`-only hooks did not cover, fixed in #160 with a deterministic reproduction that failed before the fix. It was never a reproduced production fault.

**Template integration finding addressed locally:** the failed/live wording now states that extension success could not be verified and requires inspecting intent, transaction and current TTL before retrying. It no longer claims unchanged TTL or a safe retry from a failed outcome alone. The approved D17-03 correction is covered by regressions and published for Fatih review in #137. Notification config validation and preview/provider-acceptance/inbox distinctions are implemented.

## Earlier — W3-D16-01 published for Fatih review

Rakha authorized the local execution plan. Working on `feat/W3-D16-01-engine-execution` from #121 head cdecdb8; #120/#121 were still open without new review feedback at startup. D16-01 remains In progress locally: implementation, offline checks and internal review are complete; Fatih review/merge and controlled Testnet validation remain. [Implementation report](W3-D16-01-IMPLEMENTATION.md) and [verification](evidence/2026-09-13-engine-execution/verification.json). [Internal review](W3-D16-01-REVIEW.md) found no blocking issue in the local slice; six additional cases and two detected/restored mutations strengthen the safety evidence. Fresh full `pnpm check` passed (619 Vitest + 85 script tests). Initial scan errors still fail the whole run closed, even when another key is readable; ordinary protected skips do not block A. Scope is instance/persistent execution, actual simulation by default, per-payer fee caps, validated Signer path, write-before-send recorder and no replacement after uncertainty. Core primitives remain the implementation basis.

Rakha explicitly authorized publication after internal review. [PR #122](https://github.com/Fatihmaull/evergreen/pull/122) publishes reviewed implementation 19f9275 and requests Fatih's review. It targets #121 (`feat/W3-D15-02-thresholds`, cdecdb8), which remains open alongside #120. Retarget #122 to main before merging/deleting #121's branch, then reconcile it with merged main and recheck CI. No merge or auto-merge was performed. Publication does not authorize live RPC/signing/submission. D15-02b remains a separate unpublished local draft. Notion read-back confirms W3-D16-01 is In progress/Rakha with the PR link, verified outcome and remaining Testnet gates. Presence validation found 149 registered IDs / 150 mirror rows, no missing or duplicate IDs; the sole extra is the known retired Dropped ~~W3-D18-02~~. The first Notion connection returned 404; the alternate configured connection succeeded. Initial PR CI caught a documentation-only retired-ID reference missing strikethrough; this publication follow-up corrects it without changing the gate or execution code.

## Earlier — local W3-D16-01 execution planning

Rakha approved continuing local planning for D16-01 while D15-02b remains a separate Shared draft. [Local execution plan](W3-D16-01-PLAN.md) proposes the initial instance/persistent path, reuse of existing core execution/signing/confirmation primitives, explicit public payer/fee inputs, bounded pre-send retries and same-hash handling after uncertainty. Per-run execution is separated from D16-02 recovery/serialization and D16-03 history; unattended live activation and any new Testnet transaction require their later concrete gates. D16-01 remains Pending/Rakha; no implementation has started.

Publication preference clarified by Rakha: planning, implementation and internal review stay local; GitHub comments, Notion writes and pushes wait for an explicit publish request. This overrides the earlier inference that a Shared owner permitted publishing draft planning. This turn only read GitHub for dependencies (#120/#121 still open at refresh), inspected local source and wrote local planning notes. No external message/mirror update, branch, commit, push, live RPC, seed read or transaction. The previous D15-02b draft and previously sent comment are preserved, not silently removed or republished.

## Earlier — W3-D15-02 published in stacked PR #121

Rakha approved publication after internal review. [PR #121](https://github.com/Fatihmaull/evergreen/pull/121) targets `fix/W3-D15-04-engine-decisions` (#120 at dda2530); Fatih is requested as reviewer. Reviewed implementation c32918e and review checkpoint dbd8203. D15-02 is Done for verified branch implementation, but #121 is open and unmerged. Coordination remains in #104; D15-02b remains Pending/Shared.

Stack order: retarget #121 to main before merging/deleting #120's branch, then reconcile with merged main and recheck CI before merging #121. Do not merge the child into the parent branch. Fatih handles both merges. Fresh pre-publication pnpm check passed 638 tests with unchanged gates; final-head remote checks are verified separately. No new RPC/transaction, secret access, operational config change or scheduler activation during publication.

## Earlier — W3-D15-02 internal review complete; ready for publication

[Review](W3-D15-02-REVIEW.md) of 53cd395 against parent #120 at dda2530 found no blocking issue and required no production changes. Four review cases add direct coverage of independent shared-consumer horizons, high legacy action overrides and zero thresholds. Full pnpm check passed 638 tests (556 Vitest + 82 Node) with unchanged gates. Two review mutations fail; restored source exactly replays the saved A observations and renders warning-only output without a network call.

D15-02 is Done for verified branch implementation; no child PR or merge yet. #120 remains the parent dependency and Fatih handles PR review/merge. D15-02b remains Pending/Shared. No new live RPC, secret access, transaction, funding or scheduler operation during review. Publication is the next checkpoint. Notion read-back matches Done/Rakha with the branch-qualified outcome; all-ID presence diff found 149 registered IDs / 150 rows, no missing or duplicate IDs, and the one known retired Dropped predecessor as extra.

## Earlier — W3-D15-02 implemented; awaiting internal review

[Implementation report](W3-D15-02-IMPLEMENTATION.md). The stacked branch adds optional warning config, validated inheritance, engine health/threshold metadata and visible runner output. Warning-only entries do not become bump candidates or liveness alarms, even when shared/temporary impact is critical. Existing target, payer agreement, duplicate-policy and guard behavior from #120 remains. D15-02 is In progress/Rakha until review checkpoints; D15-02b remains Pending/Shared. No PR for D15-02 yet. Notion mirrors In progress/Rakha with the implementation outcome. All-ID presence diff found 149 registered IDs / 150 mirror rows, no missing or duplicate IDs; sole extra is the known retired Dropped predecessor.

Full pnpm check passed 634 tests (552 Vitest + 82 Node); three deliberately reintroduced failures were caught, sources restored. Read-only A at ledger 4648013 showed warning for instance/code with zero candidates and no liveness alarm under warning=2000000/action=17280. The real built runner returned exit 0 and printed both horizons and action-needed=no. [Captured evidence](evidence/2026-09-13-engine-thresholds/README.md). No transaction, seed read, workflow activation, main merge or change to operational config. Standard sandbox restrictions on git subprocess and RPC were resolved by approved bounded execution, not code changes.

## Earlier — W3-D15-02 implementation started, 2026-09-13

Rakha authorized implementation after checking latest publications. #120 is still open at dda2530, without Fatih feedback; main remains cc0fb16. Starting `feat/W3-D15-02-thresholds` from #120's head, preserving that PR's scope. D15-02 is In progress/Rakha; D15-02b remains Pending/Shared. Scope follows [the plan](W3-D15-02-PLAN.md): optional warning config, validated inheritance, two-tier engine assessments and visible warning-only output, with unchanged action/target/liveness safety. No CLI exit migration, operational config change, transaction or scheduler activation. WIP branch is pushed before implementation; internal review precedes PR publication.

## Earlier — W3-D15-02 planning, local and not published

Rakha requested the next plan. [D15-02 draft](W3-D15-02-PLAN.md) proposes optional warnBelowLedgers, retaining the existing action field, one resolved two-tier policy per key, visible warning-only output, and unchanged action/liveness alignment from #120. D15-02 remains Pending/Rakha and D15-02b Pending/Shared. No code, new branch, commit, push, live RPC or transaction during this planning step. #120 remains open at dda2530 without Fatih feedback on this refresh; the draft will move to its own implementation branch after review, not be appended to #120.

Source check: HealthThresholds/constants exist, but assessEntry and the current CLI/engine still consume a single threshold. The plan adds an engine-facing two-tier assessment without silently migrating CLI semantics. Sync anomaly (2026-09-12, W3-D15-02): Notion's Task title still said one threshold in ledgers OR days; the corrected repo row requires warning/critical tiers and needsAction. The mirror title is aligned to the current row; status/owner already agree. [Coordination in #104](https://github.com/Fatihmaull/evergreen/issues/104#issuecomment-5646828107) explicitly records Rakha planning D15-02 before implementation so the task is not duplicated. Temporary auto-bump remains a separate Shared decision before any live temporary-entry path.

## Earlier — W3-D15-04 published in PR #120

Rakha approved publication after internal review. [PR #120](https://github.com/Fatihmaull/evergreen/pull/120) targets main cc0fb16 from `fix/W3-D15-04-engine-decisions`; Fatih is requested as reviewer. Code/review corrections are at 73a9050, reviewed documentation at 46b4b7b. [Issue #119](https://github.com/Fatihmaull/evergreen/issues/119) is linked for closure on merge. W3-D15-04 remains Done for verified branch implementation; PR is open and unmerged. Fatih handles merge.

Fresh pre-publication full pnpm check passed 575 tests with unchanged coverage gates. The PR includes the initial reproductions, corrected engine/liveness behavior, seven mutation checks and read-only A observations. No new transaction, signature, protected override or scheduler activation during publication. Final-head remote CI is verified separately; local check results are not a claim about remote CI.

## Earlier — W3-D15-04 internal review complete; ready for publication

[Review report](W3-D15-04-REVIEW.md): review of 79e9124 found two P2 issues, both reproduced and fixed in 73a9050. Repeated contract registrations no longer discard prior payer/target/threshold policies; consistent duplicates still work. Liveness now reports deleted temporary data as non-restorable while preserving restore guidance for archived entries. No blocking findings remain in the reviewed correction scope.

Full pnpm check passed 575 tests (497 Vitest + 78 Node), unchanged coverage gates. Focused suite passed 75 tests. Reintroducing last-row policy selection fails four review tests; unconditional restore fails one. The current compiled engine exactly replayed the existing read-only A snapshots without a network call. No new transaction, seed access, scheduler action, PR or merge. W3-D15-04 is Done for verified branch implementation; publication is the next checkpoint and Fatih still handles review/merge. Issue #119 stays open. Notion read-back confirms Done/Rakha with the branch-qualified outcome. Full presence diff: 149 registered IDs / 150 mirror rows, no missing or duplicate IDs; sole extra is the known retired Dropped predecessor.

## Earlier — W3-D15-04 implemented; awaiting internal review

[Implementation report](W3-D15-04-IMPLEMENTATION.md), [Issue #119](https://github.com/Fatihmaull/evergreen/issues/119). The existing core engine now preserves remaining-TTL targets using an observed network ceiling, refuses expired candidates, requires shared payer/target agreement, and uses one effective threshold map for decisions and liveness. Guard refusals stay recorded skips; no second engine or workflow change. W3-D15-04 remains In progress until internal review/publication checkpoints; Fatih's existing task ownership is unchanged.

Verification: 24 new regression cases, 69 focused tests green, full pnpm check 569 tests (491 Vitest + 78 Node) with unchanged coverage gates. Five deliberate regressions each fail the relevant tests. Read-only A validation at ledger 4640020 produced exact target 2000000 under a 1500000 per-contract action threshold, shared-code refusal and liveness alarm; the actual built script returned 0 with normal config and 1 with the validation override. [Captured observations](evidence/2026-09-12-engine-decision-correction/README.md). No signature, submission, protected override, config deployment or scheduler dispatch. No PR/merge yet. Notion W3-D15-04 mirrors In progress/Rakha with the implementation outcome; all-ID presence check found 149 registered IDs / 150 rows, no missing or duplicate IDs, and only the known retired Dropped predecessor as extra.

## Earlier — W3-D15-04 corrective implementation

Rakha authorized adapting to merged main and opening an issue for the reproduced problems. Tracked in [Issue #119](https://github.com/Fatihmaull/evergreen/issues/119), assigned Rakha and mentioning Fatih. Starting W3-D15-04 on `fix/W3-D15-04-engine-decisions` from cc0fb16. Scope: target semantics and real network ceiling, expired-entry refusal, explicit shared-key policy conflicts, and identical effective thresholds for decisions/liveness. Existing decide-only entry points and B/C/shared guard remain in use. D15-01/D15-03 remain Fatih-owned and Done; no replacement engine is being built. Test first, full check and read-only A validation, then internal review before PR publication. No signing, submission, cron activation or protected override. Planning notes/handoff have been preserved; the pre-switch stash is retained as a backup.

## Earlier — startup refresh found D15-01 already merged; correction scope needs reconciliation

After Rakha approved the D15-01 plan, git fetch advanced origin/main to cc0fb16 (#118). #113 was approved by Fatih and merged; #107 closed. #115 records D15-01/D15-03 as Done under Fatih, #116 records read-only A dogfooding, and #117/#118 provide the decide-only fallback cron. Notion status/owner for D15-01, D15-03, D18-00 and W2-D10-04 match the updated main rows; their older Notes are historical text. No duplicate feature branch or engine implementation was created.

[Startup reproduction](evidence/2026-09-12-engine-startup-review/README.md) on a clean cc0fb16 export: 37 existing tests pass; four new expectations fail. Config target is used as a delta (518400 becomes 535680 with remaining 17280); expired instance still receives extend; shared key elects the first payer; and an override can request action while global-threshold liveness stays false. All checks were offline and production source was unmodified. The next proposal is a focused correction of the existing module, not a second engine. No new task was claimed and no correction was published.

#114 changes B's intended outcome: detect crossing, refuse extension, and capture expiry. A supplies the separate save proof. Old statements below about saving B are superseded by that merged decision. Protected keys remain protected. The local approved plan is labeled superseded pending adjustment to this changed implementation/ownership context. No transaction, config activation, schedule dispatch or GitHub message occurred in this startup reconciliation.

## Earlier — W3-D15-01 planning, local and not published

Rakha requested context refresh and a plan before implementation. [Local plan](W3-D15-01-PLAN.md) proposes a single-run engine reusing current core, with explicit threshold/target mappings, per-key decisions, payer conflict handling, protected-key refusal and liveness wiring. W3-D15-01/02/02b/03 remain Pending; W2-D10-04 remains In progress. No engine implementation, new branch, commit, push, GitHub message, schedule, signature or transaction in this planning session. These local planning notes are not part of published #113.

Fetched origin/main is ba72ea8 (#112). #113 remains OPEN at b77495f with successful CI/Cloudflare checks and no Fatih feedback; #107 remains open. #105 is merged despite the older status entry below. The final #104 comment says dismissal of #102's review was unnecessary: unresolved conversations were the actual merge gate; the two findings remain correct. No repeat post-review or A live proof is needed.

Notion validation was read-only: 149 rows, no duplicate IDs, no missing registered IDs; all D15 rows match status/owner. Main has 147 registered IDs; the #113 branch has 148. W2-D14-04 exists in #113 but not main, and the one other extra is the known retired Dropped predecessor. No mechanical correction is warranted. No task status changed in this session. Rakha clarified that work should proceed as soon as dependencies allow, without waiting for historical day-block dates. The plan is now scoped specifically to W3-D15-01; it consumes existing config overrides but leaves new two-tier config fields, transaction execution and scheduling to their own tasks. September 18 remains the hard gate; no intermediate date is treated as a reason to wait. B/C and shared Wasm protections remain in force.

## Earlier — W2-D14-04 published for review in #113

Rakha approved publication after internal review. [PR #113](https://github.com/Fatihmaull/evergreen/pull/113) targets main ba72ea8 from `fix/W2-D14-04-evidence-integrity`; Fatih is requested as reviewer. Reviewed implementation d8307a9, review record 537722f. Existing [Issue #107](https://github.com/Fatihmaull/evergreen/issues/107) is linked for closure on merge; no duplicate issue was created. Task remains Done for verified branch implementation, while the PR is open and unmerged. 22 new regressions and full 537-test check passed; all 130 original non-tool/non-manifest files are unchanged. No transaction or runtime CLI change during publication. Fatih handles merge; final-head CI is checked separately.

## Earlier — W2-D14-04 internal review complete

[Pre-publication review](W2-D14-04-REVIEW.md) found no blocking issue and required no code correction. Fresh integrity suite passed 22/22; full pnpm check passed 537 tests with coverage. Both manifests verify, and all 130 original non-tool/non-manifest files remain byte-identical to origin/main ba72ea8. No runtime CLI change, secret read or chain transaction. #107 remains open; PR publication awaits Rakha's next checkpoint, and Fatih handles merge.

## Implementation record — W2-D14-04

Both evidence verifier entry points now check SHA256SUMS before semantic verification and remain read-only. Shared helper rejects corrupt/missing files, invalid manifests, duplicate paths and path escapes. New suite: 22 tests; full pnpm check: 537 tests passed. Manual proof verifies 103 manifest entries, storage advice 29. Compared with origin/main ba72ea8, all 130 original non-tool/non-manifest files across both bundles remain byte-for-byte unchanged. Only the two verifier scripts and their own manifest hash lines change inside the evidence folders. [Implementation report](W2-D14-04-INTEGRITY.md).

Task Done refers to the verified branch implementation, not a PR or merge. #107 stays open for review/publication. No signature, transaction, secret access or runtime CLI change. All-ID presence verified: 148 registered / 149 Notion rows, no missing IDs; sole extra is the known retired Dropped predecessor ~~W3-D18-02~~.

## Start record — W2-D14-04 evidence-integrity correction (#107)

Starting from origin/main ba72ea8 on `fix/W2-D14-04-evidence-integrity`. Previous review and proof branches remain preserved. #102/#105 are merged; #106 fixes were post-reviewed, and W2's closeout remains accepted. New frozen correction ID W2-D14-04 tracks the separately assigned #107. Both advertised evidence verifiers will check SHA256SUMS first and remain offline. Tests precede implementation. Raw RPC, original screenshots and recorded JSON outcomes must remain byte-for-byte unchanged; only verifier tooling, its own manifest entries and documentation may change. No new signing, transaction or live Notion automation run.

## Earlier — D11-01/02/03 evidence publication snapshot

Rakha approved publication after internal review. [PR #105](https://github.com/Fatihmaull/evergreen/pull/105) targets main c3ba97b from `docs/W2-D11-02-live-proof-plan`, with Fatih requested as reviewer. Reviewed evidence head: 2bab347. The PR links #103 for closure on merge; #98 remains superseded context. No new issue duplicates #103. Evidence/plan/tracking only; runtime diff against main is empty. D11-01/02/03 remain Done for the verified live proof, but its evidence PR is **open, not merged**. Final-head CI is checked separately. No further transaction or task started; Fatih handles merge.

## Earlier — D11-01/02/03 internal review complete

[Internal review](W2-D11-02-REVIEW.md) reproduced and fixed one P2 in the offline verifier: changing attempt fee metadata could produce a false envelope-fee summary. The verifier now binds fee/sequence/payer/key/target to the signed transaction, verifies its signature and successful receipt, and checks the receipt's own A-instance TTL state/update. Six corrupt copies fail and the original passes. Full pnpm check passed 470 tests with coverage; all raw RPC/screenshots are unchanged. No new chain operation or runtime change. Evidence remains on this branch, no PR yet; #103 stays open for publication/review, Fatih handles merge.

## Completed live proof, evidence branch

One Testnet transaction confirmed at ledger 4,626,423: `e18e0822d7131b6dc4ffb0953d880baf91135bc0e7a1e3ee40b4ea5071a4115a`. A instance only, +1,000 requested, target 1,400,168. Expiry increased 6,025,589 → 6,026,591; the extra two ledgers are plan-read to inclusion delay. Fee ceiling 25,000; envelope maximum 15,073; actual charged 5,064 stroops, decoded from the raw receipt and matching explorer. Exactly one send; initial NOT_FOUND polls did not trigger another transaction. B/C instance/persistent and shared-code expiry controls (five keys) stayed unchanged.

[Complete evidence](evidence/2026-09-12-manual-extend-proof/README.md): hash, full unedited RPC, actual explorer screenshot, before/after CLI screenshots and raw output, pre-send source/bundle identity, and offline verifier. Screenshot readiness and expected payer match were verified before send; no secret was printed or recorded. D11-01/02/03 meet their behavior/evidence criteria on this branch; #103 stays open for internal review/publication, #98 is superseded. Runtime was already merged in #86/#100; the new evidence is **not merged main**, and no new PR has been created.

Full pre-send pnpm check passed 470 tests with coverage. Offline proof verification passed; three corrupted temporary copies (wrong expiry, changed control, missing screenshot) were rejected. Final evidence-tree pnpm check also passed 470 tests with coverage. All-ID presence: 146 registered / 147 mirror rows, no missing IDs; only retired Dropped ~~W3-D18-02~~ is extra. The actual private seed was checked absent from all 103 evidence files without printing it. Notion must copy this branch-qualified outcome. No further task or second transaction is started.

## Earlier — W2-D11-02/03 proof preparation, 2026-09-12

Rakha authorized execution of the approved plan. Preparing real screenshot capture and the bounded RPC recorder on existing branch `docs/W2-D11-02-live-proof-plan`. Explorer screenshot saving now works through CUA; a local read-only ttyd terminal will display a real CLI scan for capture. No secret read, signature or send at this point. Real ttyd scan screenshot and CUA explorer screenshot have both been saved and inspected. Private key presence and expected public payer match were verified without printing the secret. D11-02/03 are now In progress for the before-scan and controlled proof. Existing transaction bounds and #103 remain unchanged.

## Earlier — synchronized main; W2-D11-02/03 plan

Integrated `origin/main` at `c3ba97b` (#101) into the existing `docs/W2-D11-02-live-proof-plan` branch. Fatih merged #86, #88 and #97; #100 adds the B/C and shared-code write guard, #99 evaluates coverage in the canonical check, and #94 adds warning/critical tiers. Runtime files match this merged main. #102 remains OPEN at `06041e5c`: explicit dry-run, multi-contract CLI, automatic Notion mirroring and the W2 review are not imported into this branch.

**Current ownership and state:** D11-01 remains In progress pending live behavior; D11-02 is Blocked only on verified evidence-capture readiness; D11-03 Pending. Primary coordination is [#103](https://github.com/Fatihmaull/evergreen/issues/103), with #98 retained as superseded context. The earlier #86 review dependency is resolved. Rakha's existing approval remains A instance only, +1,000 ledgers, maximum 25,000 stroops, own dev payer, at most one Testnet transaction. [Updated execution plan](W2-D11-02-LIVE-PROOF-PLAN.md). No secret read, signing or transaction during synchronization.

**Plan clarification:** #103's advice to choose N greater than the current remaining TTL conflicts with the merged helper: N is added to current remaining, then capped at maxEntryTtl - 1. Keep +1,000; inspect fresh target, footprint and fee, and prove increased absolute expiry after confirmation. Fee magnitude alone cannot establish a no-op. No protected-key override is in scope, and the guard does not automatically expire on a date.

**Tracking reconciliation:** D12-01/#88 and D12-02/#97 are now merged, including raw validation artifacts. W2-D14-02d's canonical pipeline is present on main, whose CI passed at `c3ba97b` (run 34628204489). #95/#89/#96 remain open coordination issues, not evidence of unmerged code. Removed main's duplicate Pending D12-02 row while retaining its completed row, matching the correction already proposed in #102. Notion notes were stale publication snapshots, not unsupported completion claims; mirror updates follow this repo record.

**Validation:** full `pnpm check` passed: 434 Vitest + 36 Node = 470 tests, with coverage evaluated (93.88% statements, 88.69% branches, 93.75% functions, 95.67% lines). Runtime diff against origin/main is empty. All 19 preflight checksum entries passed unchanged. All-ID presence is 146 repo IDs / 147 Notion rows, no missing IDs; sole extra is intentionally retired Dropped ~~W3-D18-02~~. Sync metadata and the updated plan remain branch work until a later reviewed publication; Fatih handles PR merges.

## Historical Sep 11 — W2-D11-02 execution readiness blocked

Rakha approved the bounded A-instance proof (+1,000 ledgers, max 25,000 stroops, own public dev payer, at most one Testnet transaction). D11-02 is Blocked under [#98](https://github.com/Fatihmaull/evergreen/issues/98), assigned to and mentioning Fatih: #86 remains OPEN at `ccf7374` without formal review, and actual scan/explorer screenshot saving must be ready before send. In-app explorer screenshot display worked, but file persistence and terminal captures remain unverified. D11-03 stays Pending. No secret read, signing or transaction; Fatih handles merge. This readiness record is branch work, not merged main. All-ID presence verified: 146 repo IDs / 147 Notion rows, no missing IDs; the sole extra is the intentionally retired Dropped ~~W3-D18-02~~.

## Earlier — W2-D11-02/03 live-proof planning

**Concrete plan prepared:** [D11-02/03 request](W2-D11-02-LIVE-PROOF-PLAN.md) and [raw preflight](evidence/2026-09-11-live-proof-preflight/README.md). At ledger 4,619,313, A instance remaining 1,406,276 plus 1,000 resolved to 1,407,276; unsigned envelope fee 15,073 stroops, proposed cap 25,000. Real payer/sequence observed; one operation, one instance key, zero writable keys/signatures. Captured XDR is expired and must never be reused. Browser screenshot fallback worked through CUA after Chrome DevTools reported no executable; actual terminal before/after capture and image-file saving are still execution readiness items. #86 formal review and explicit live request approval remain pending. No secret read or transaction; D11-02 planning In progress, D11-03 Pending.

Rakha requested a concrete next-task plan. D11-02 is In progress for planning/preflight only on `docs/W2-D11-02-live-proof-plan`, based on #86 at ccf7374. D11-03 remains Pending. Scope is A instance only, public Rakha payer, bounded fee and complete evidence; no secret read, signing or transaction. #86 still awaits Fatih formal review, and Fatih handles merge.

## Earlier — W2-D11-01 implementation, 2026-09-10

**Synchronization complete:** #86 and #88 are synchronized with main #93 (`96ebe2d`) independently, and their local combined tree passed 446 tests plus unchanged coverage thresholds. [Shared validation report](evidence/2026-09-10-pr-sync/README.md) records per-branch tests (D11 428, D12 376), actual CLI-only tarball installation, and the fresh-output pipeline proof. W2-D14-02d is verified on both branches; #95 remains open pending main integration. #89 remains the integration/review thread. No force-push, PR merge, live RPC or transaction. Final remote CI is checked on the newly pushed PR heads separately.

**Main #93 synchronization:** merged `origin/main` `96ebe2d` without rewriting branch history. Preserved the one-CLI-package bundle, source aliases, publish/bundle checks and machine-readable sharing caveats. Planner now distinguishes advisory coverage/sharing issues from unreadable entries. The real payer/sequence regression was commissioned: replacing the fetched sequence with synthetic zero failed (1 instead of 13), then the original implementation was restored. Full check passed 392 Vitest + 36 Node = 428 tests; coverage passed unchanged thresholds. A CLI-only tarball installed with a fresh cache outside the repo, no core/shared-types siblings; installed bundle help/extend help and offline fixture scan passed, including expected low-TTL exit 1 and new JSON sharing caveats.

**Shared pipeline correction W2-D14-02d / [#95](https://github.com/Fatihmaull/evergreen/issues/95):** bundle checks previously ran before dist was built, and CI omitted the new checks. Typecheck now precedes artifact checks; CI runs canonical pnpm check. The same corrective commit is being reused in #88; D12 and combined validation are recorded when complete. No PR merge or chain operation.

**Dedicated D11 handoff:** [Issue #87](https://github.com/Fatihmaull/evergreen/issues/87) now tracks W2-D11-04, assigned to and mentioning Fatih, at Rakha's request. Earlier coordination was only in the broad #69 thread. The previously missing prerequisite (published D11-01 seam) is available in PR #86; Fatih is asked to confirm start or identify the precise remaining blocker. D11-04 stays Pending, ownership unchanged. #87 tracks handoff resolution rather than automatically declaring the implementation Done; #69 remains the broad W2 discussion.

**Published for review in [PR #86](https://github.com/Fatihmaull/evergreen/pull/86)** after Rakha approved publication. Base main `ed16bc2`; reviewed implementation `f162fc0`. Fatih is requested as reviewer. The PR contains the D11 command, guarded signing/submission, confirmation-envelope fix, unsigned simulation evidence and review report. D11-01 remains In progress; D11-02/03 remain Pending for the separately reviewed live proof. No merge or live transaction. D11-04 stays Fatih-owned on the agreed seam; Issue #69 remains the coordination thread. Local full check passed 414 tests and coverage passed unchanged thresholds. GitHub checks are verified against the PR's final head separately; this publication update changes tracking Markdown only.

### Pre-publication review record

**Review complete, ready for publication approval:** [D11 review report](W2-D11-01-REVIEW.md). One P1 confirmation-binding finding was reproduced and fixed; no remaining blocking code finding identified in scope. Final full `pnpm check`: 378 Vitest + 36 Node = 414 tests, all gates passed. Coverage: 92.46% statements / 86.60% branches / 92.03% functions / 94.22% lines, unchanged thresholds. All-ID mirror presence remains 145 registered / 146 rows, only the intentional retired predecessor extra. #84/#85 are integrated at `ed16bc2`. No PR, merge or live transaction; D11-01 remains In progress pending full live evidence.

**Review correction:** reproduced a P1 confirmation-binding defect: SDK 17.0.1 synthesizes `getTransaction().txHash` from the request. A matching echo could accept a different returned transaction envelope. `confirmExtension` now recomputes the Testnet transaction hash from the returned envelope for SUCCESS and FAILED and refuses absent/mismatched envelopes. The regression failed before the fix and passes after it; the existing executor keeps rejected confirmations submitted/unconfirmed and never sends a replacement. No public submit/dry-run CLI interface changed. #84's new quickstart and #85's task closure notes are integrated; overlapping docs retain the manual-extension instructions and current D11 status. Full gate/coverage verification follows this integration. No PR or live transaction.

**Implementation ready for Rakha review; task remains In progress.** The WIP branch `feat/W2-D11-01-manual-extend` implements instance/default and explicit-key extension, public-payer simulation, per-entry capped targets, aggregate fee limits, local guarded signing, one-shot submission, bounded exact-hash polling and TTL post-verification. Live execution needs explicit submit/key-variable/budget flags. Main #82/#83 (config and coverage) is integrated at `25ed1fc`; the manual command keeps explicit payer selection. No PR, merge, real signature or live submission is claimed.

**Verified evidence:** actual unsigned CLI simulation on A's instance at ledger 4,601,296 resolved 1,424,293 + 1,000 to target 1,425,293 with a 15,073-stroop envelope fee. [Raw RPC and CLI bundle](evidence/2026-09-10-manual-extend-simulation/README.md) records the allowlisted read/simulation methods; shared Wasm was only read, not selected for extension. D11-02/03 remain Pending for a separately reviewed live request.

**Coordination:** Fatih accepted the D11-04 boundary in [#69](https://github.com/Fatihmaull/evergreen/issues/69#issuecomment-5615849537). His task waits for the published stable seam: `runExtendCli` delegates to `executeExtensions`, where only `submit === true` can resolve a signer. D11-04 owns explicit dry-run flag/help and independent no-sign/no-send acceptance checks. A branch handoff is enough; no ready PR is required to start his work.

**Source-verified correction within D11:** Stellar core rejects extendTo above maxEntryTTL minus one, and uses inclusionLedger plus extendTo as the new expiry floor. The shared target helper, cost cap display and primer are corrected together; regression tests distinguish the setting from the operation ceiling. No transaction at the ceiling was sent.

**Validation:** final `pnpm check` passed on the #82/#83-integrated tree: 375 Vitest + 36 Node tests (411 total), typecheck, lint, formatting and repo guards. `pnpm test:coverage` also passed: 92.41% statements, 86.47% branches, 92.03% functions, 94.19% lines, with #83 thresholds unchanged. The first coverage run found branches at 83.93%, below 84%; added tests cover confirmed/failed/malformed responses, unsigned sends, missing budgets and actual CLI dispatch. All-ID mirror presence is 145 registered / 146 rows: no missing IDs or duplicates, only the intentionally retired Dropped predecessor ~~W3-D18-02~~. This final tracking edit records verified results; the implementation remains unmerged branch work.

### Implementation start record

Rakha approved execution of the reviewed plan. Implementation starts on `feat/W2-D11-01-manual-extend` from the #81-integrated plan. D11-01 is In progress; D11-02/03 remain Pending and no live transaction is authorized by this step. D11-04 remains Fatih-owned: the core default simulation belongs in D11-01; his explicit dry-run flag/help and independent acceptance checks will use the same execution seam. A #69 start notice answers that work begins now, ahead of Monday; it is not a completion/merge promise.

### Earlier planning snapshots

**D11 plan revision after #81:** integrated `origin/main` at `ebe8e15` into the existing planning branch. [D11-01 plan](W2-D11-01-PLAN.md) now defines the file map, sequential implementation/test checkpoints, public payer and aggregate fee-cap options, signing/confirmation rejection tests, and the review/publication boundary. D11-01 stays In progress for planning; no runtime code or live transaction. D12's basic-only cut from #81 is preserved. Fatih's new #69 request for Monday branch availability needs an explicit answer; a draft ownership/boundary reply is in the plan and has not been sent. No calendar commitment or D11-04 ownership transfer has been made. Rakha confirmed npm username coordination happened directly; this does not assert the invitation or publishing access is complete.

**Plan validation:** full `pnpm check` passed on the #81-integrated planning tree (280 Vitest + 36 Node tests); the first sandbox attempt failed to spawn `git`, and the same full gate passed with the required process permissions. Final edits record this outcome only. All-ID Notion presence check: 145 registered repo IDs, 146 rows, no missing IDs or duplicates; the sole extra is the intentionally retired Dropped predecessor ~~W3-D18-02~~. D11-01 is In progress/Rakha, D11-02/03 Pending/Rakha and D11-04 Pending/Fatih. These are planning-branch records, not merged-main implementation claims.

Local `main` was synchronized to remote `ad18ad4` (#80, merged during this turn), and planning lives on `docs/W2-D11-01-plan-and-sync`; old feature branches were preserved. Runtime was not edited. The integrated #80 tree passed full `pnpm check`: 280 Vitest tests plus 36 Node script tests (316 total), typecheck, lint, formatting and repository guards. #80's published CI and Pages also passed. Subsequent edits update tracking Markdown only. Local and remote validation are reported separately.

**Current task truth:** #60 and #63 are merged; ADR-006 is Accepted as amended in #66. Reconciled stale D8-03 to Done and D10-02 to Done from merged CLI behavior/tests (#66/#70/#71/#75/#77). D10-02's completion does not claim the future Action exists; it must enable `--require-declared-scope` at W4-D25-01. D10-04 stays In progress for engine integration. Updated AGENTS' stale ADR-006 pointers. These tracking corrections are on this planning branch, not yet merged into main.

**Next work:** W2-D11-01 is In progress for planning only; see [the implementation plan](W2-D11-01-PLAN.md). Keep #80's `--ledgers N` increment interface and per-entry target helper, default simulation, explicit entry selection and submit, and verified before/after TTL. D11-02/03 remain Pending for controlled A evidence after implementation review. D11-04 remains Fatih's task; coordinate the dry-run/CLI interface boundary before implementation. No implementation, signature, chain transaction or new live scan in this synchronization.

**Avoid duplicate work:** Fatih's D9-01/02/03 is merged in #78 and remains his ownership; CLI cost wiring merged in #80 during planning and is now included. Rakha has no local rent implementation to reconcile. D12-01/02 follows D11; W1 is closed apart from the separately tracked recurring obligation. Existing npm admin requests in Issue #64 remain unchanged.

**Mirror recovered, 2026-09-10:** Notion MCP schema fetch and data queries succeeded. Updated and fetched back exact IDs D8-03 (Done), D8-04 (merged outcome), D10-02 (Done), D11-01 (In progress, planning only); Notes distinguish branch tracking corrections from merged runtime. Confirmed D9-01/02/03 remain Done/Fatih, D11-02/03 Pending/Rakha and D11-04 Pending/Fatih. Full presence comparison: 145 registered repo IDs, all present; 146 Notion rows including the intentionally retained Dropped predecessor ~~W3-D18-02~~. No missing active IDs or unexplained extra rows in this query. Recurring W1-D4-09 is included through its table registration, not only checkbox parsing. Task Tracker stays a week-gate snapshot. No new task IDs, runtime edits or transactions.

## Historical handover and execution log

The entries below retain their original dated state; current merge/ADR/task state is the section above. In particular, the Sep 9 Proposed/open-PR notes are historical and must not drive new work.
## Earlier — W2-D12-01 implementation
## Earlier — W2-D12-02 read-only validation

**Published after Rakha approval:** [PR #97](https://github.com/Fatihmaull/evergreen/pull/97), stacked on optimizer #88 at `38e6543`; [Issue #96](https://github.com/Fatihmaull/evergreen/issues/96) tracks review/acceptance, assigned to and mentioning Fatih. Reviewed validation `99ee901`; final publication tracking edits are Markdown only. Fatih is requested as reviewer and handles merge. Retarget this child before #88's branch is deleted, then synchronize/revalidate after the parent lands. D12-02 remains Done for verified branch work, not merged. No new live read, quote, signing or transaction. Local full check passed 376 tests; final-head remote CI is checked separately.

### Internal review record

**Internal review complete:** [D12-02 review report](W2-D12-02-REVIEW.md). Fixed a P2 verification gap: empty post-read and mismatched registry copies previously passed the offline verifier. It now binds post-read key completeness, published Wasm, network settings, key encoding and expected exits/counts to raw evidence. The valid capture passes; four temporary-copy mutations fail for the intended reasons. All 15 original raw RPC/provenance files remain byte-identical. Fresh full pnpm check passed 376 tests. No production code or new live read/transaction. Ready for PR + issue publication after Rakha's instruction; Fatih reviews and handles merge.

**D12-02 Done on its validation branch, not a new PR or merge.** [Evidence and semantic assessment](evidence/2026-09-11-storage-advice-validation/README.md): reused the Sep 10 A baseline; B/C/B returned two contracts, five entries and three recommendations with expected exit 3 for absent temporary keys. Blend TestnetV2 returned instance/code and two source-defined persistent reserve keys, matching the publisher's Wasm hash; three conditional recommendations and exit 0. The known reserve config/accounting roles fail the disposable-data condition, so no migration or savings claim is made. All current prices remain unavailable.

**Verification:** raw request/response text saved; offline replay matched keys, TTLs, recommendations and Blend payload roles. B/C expiry ledgers were unchanged in an immediate post-read. Full pnpm check passed 340 Vitest + 36 Node = 376 tests. Only getNetwork/getLedgerEntries reached Testnet; no simulation, invocation, signing, transaction or runtime source edit. Ready for Rakha result review before publication. This branch is stacked on #88; D11 #86/#87 and integration #89/#95 remain separate.

### Validation start record

Rakha approved the next task on 2026-09-11. D12-02 is In progress on `test/W2-D12-02-storage-advice-validation`, stacked on #88 (38e6543). Scope: reuse A evidence, read B/C shared-key advice and validate one independently published third-party Testnet contract. Record provenance and raw responses; no arbitrary storage enumeration or fabricated keys. No runtime feature, transaction or PR publication in this execution step.

## Earlier D12 implementation record

**Synchronization complete:** #88 and #86 are synchronized with main #93 (`96ebe2d`) independently; the local combined tree passed 446 tests and unchanged coverage thresholds. [Shared validation report](evidence/2026-09-10-pr-sync/README.md) includes per-branch checks (D12 376, D11 428), installed CLI-only tarballs, and a fresh-output pipeline proof. W2-D14-02d is verified in both branches; #95 and #89 remain open for actual main integration after review. No force-push, PR merge, live RPC or transaction. Final-head remote CI is checked separately after push.

**Main #93 synchronization:** merged `origin/main` `96ebe2d`, resolved the CLI import conflict by retaining both coverageIssues and analyzeStorage, and applied the same W2-D14-02d pipeline correction as #86 (Issue #95). New advisory sharing/coverage issues no longer suppress optimizer findings or masquerade as read errors; actual read failures still suppress unsupported advice. The pre-fix CLI tests reproduced two missing-finding failures. Full check now passes 340 Vitest + 36 Node = 376 tests, coverage passes unchanged thresholds. A newly built CLI-only tarball installed outside the repo with fresh cache and no core/shared-types siblings; the installed bundle's offline scan retained machine-readable sharing caveats and all three optimizer findings. No live RPC or transaction; registry downloads only. Combined-tree verification under #89 follows separately.

**Published in [PR #88](https://github.com/Fatihmaull/evergreen/pull/88)** after Rakha approved publication; Fatih is requested as reviewer. Reviewed implementation `7a5a99c`, base main `ed16bc2`. D12-01 remains Done for verified implementation, not merged; D12-02 remains Pending. No new live read, quote, signing or transaction. Full local check passed 362 tests; coverage passed unchanged thresholds. Final-head GitHub checks are verified separately.

**Integration coordination:** [Issue #89](https://github.com/Fatihmaull/evergreen/issues/89), assigned to and mentioning Fatih, tracks the concrete overlap with D11 PR #86 in CLI dispatch/wiring and core exports. Preserve both paths, synchronize the second PR after the first merge, and validate the combined tree. This is coordination, not a fabricated current blocker or new task ID. D11-04's existing handoff stays in #87; ownership is unchanged.

### Pre-publication review record

**Review complete:** [D12 review report](W2-D12-01-REVIEW.md). No blocking correctness finding identified against refreshed main `ed16bc2`; clarified “1.95x higher” to “1.95 times the temporary rent” without changing numerical data or behavior. Fresh full `pnpm check` passed 326 Vitest + 36 Node = 362 tests. D12-01 remains Done on its verified branch, not merged; D12-02 remains Pending. Ready for PR publication after Rakha's instruction; no new live read or transaction during review. D11 #86/#87 remain separate.

### Implementation delivery record

**D12-01 Done on its implementation branch, not merged:** `scan --optimize` is implemented and verified on `feat/W2-D12-01-basic-storage-advice`, based on main #85 independently of D11. It adds evidence-qualified temporary retention, persistent durability and shared-code recommendations, optional existing cost quotes, and labelled partial context. No shared-types change, payload-size/duplicate-content heuristic or transaction path. It preserves scan exits and non-optimize behavior. Rakha result review is the next checkpoint; no D12 PR exists.

**Validation:** full `pnpm check` passed 326 Vitest + 36 Node tests (362 total on this D12-only branch); coverage passed unchanged thresholds: 94.41% statements, 88.01% branches, 96.84% functions, 95.78% lines. The initial tests failed before implementation; a null/missing quote-context test reproduced an exception and passed after sanitization. Build artifacts loaded with bundled evidence from an empty directory without repo fixtures. [Actual read-only A evidence](evidence/2026-09-10-storage-advice/README.md) includes human/JSON output and raw RPC: four entries, three appropriate recommendations, current settings 720/120960, temporary remaining over 1.4M ledgers. Only getNetwork/getLedgerEntries were permitted; no pricing, payer lookup, signing or submission. Current prices were correctly unavailable.

**Coordination:** [D12 scan-only boundary notice](https://github.com/Fatihmaull/evergreen/issues/87#issuecomment-5616743484) was sent to Fatih. #86/#87 stay separate; no D11 code was removed from its branch. The broader D12-02 guinea-pig/third-party validation remains Pending. D12-01's Done means this branch meets its implementation definition of done, not that it is published as a PR or merged to main.

### Implementation start record

Rakha approved execution. Work starts on `feat/W2-D12-01-basic-storage-advice` from the reviewed D12 plan and main #85. D12-01 is In progress for implementation; D12-02 remains Pending. New core/CLI advice modules and scan-only opt-in integration; no D11 signing/submission code is changed. Review precedes PR publication.

### Earlier planning record

Rakha requested the next-task plan. [D12 basic storage advice](W2-D12-01-PLAN.md) is on `docs/W2-D12-01-optimizer-plan`, created directly from `origin/main` `ed16bc2` (#85), not stacked on D11. D12-01 is In progress for planning; D12-02 remains Pending. No runtime edit, optimizer implementation, new live read, quote or transaction. The plan proposes opt-in `scan --optimize`, pure core recommendations, optional reuse of existing per-key cost quotes, and unchanged scan exits.

**Evidence boundaries:** existing health/sharing warnings must not merely be duplicated. Basic advice uses observed key metadata, historical rent comparisons and current-or-labelled-historical settings; no oversized/byte-duplicate claims without payload evidence. Corrected the D12 row's conflation of sampled remaining TTL (688/120,927) with configured minimum lifetime (720/120,960). The plan distinguishes same encoded size from identical contents, isolated adjacent-ledger deletion proof from B's later absence, and historical rent from current savings. No rule change to W3 temporary retention policy.

**D11 remains separate:** PR #86 is open with implementation review completed and prior final checks green; Issue #87 is assigned to Fatih for D11-04 handoff, with no reply at this check. D11 runtime is not present on this planning branch because it is not merged. Its task status is In progress in its published branch/Notion even where main's checkbox still says Pending. Preserve both branches; address a concrete D11 review blocker first if one arrives. Shared CLI edits must be reconciled with #86/#87 before D12 implementation.

**Planning validation:** conflict-marker and registered-task-ID checks passed (145 registered IDs); diff whitespace check passed. No runtime tests are claimed for a Markdown-only plan. Notion D12-01 was updated to In progress/planning only and D12-02 remains Pending. Full presence comparison: 145 repo IDs / 146 Notion rows, no missing IDs; sole extra is the intentionally retired Dropped predecessor ~~W3-D18-02~~. The plan is published on its branch, with no PR or merge.

## Earlier main snapshots

## 🔚 Session 1 ends here — 2026-09-10

**Session 2 owns everything from now.** There is no work waiting on Session 1 and no handoff message to chase: what it produced is in the repo.

**Where Session 1's output lives**

| What | Where |
|---|---|
| Week 1 closeout, 51/51 | `BACKLOG.md` § Week 1 review outcome, [`W1-REVIEW.md`](W1-REVIEW.md) |
| Deliverable 1 readiness and the recapture instruction | [`EVIDENCE.md`](EVIDENCE.md) § Deliverable 1 — readiness at the Sep 16 gate |
| The recurring drift obligation | `BACKLOG.md` § Recurring obligations — closes when B crosses ~Sep 20 |
| Product definition of done | [`READY.md`](READY.md) — four things a stranger must be able to do |
| Five mirror anomalies and their causes | § Sync anomaly log below |

**The two-session rules are historical from this point — marked, not deleted.** The `[S2]` prefixes on headings below, the split ownership note in § Week 2 execution log, and the pull-before-write discipline all describe an arrangement that ended on 2026-09-10. **They stay because a reader opening a Sep 10 commit needs to know why those prefixes are there**; deleting them would leave the prefixes unexplained and invite someone to re-derive the arrangement from scratch. Read them as history. Do not follow them as current process, and do not add new `[S2]` prefixes.

**What outlives the arrangement, and is not historical:** [`CONVENTIONS.md` § Coordination between sessions belongs in the repo, not in messages between agents](CONVENTIONS.md). That rule was written by Session 2 when it was told to message Session 1 and instead wrote the boundary into a file — four indistinguishable peers were listed and none could be identified with enough confidence to message. **It applies whenever this happens again**, with any number of sessions, and it earned its place: a directive in a context window expires silently, cannot be read by a session that joins later, and can be misdelivered.

**Open, with Fatih:** two Notion rows need manual deletion — ~~W3-D21-03~~ and ~~W4-D23-04~~, both marked `Dropped` and retitled `DELETE THIS ROW`. They never existed in the repo, so per the provenance test in `CONVENTIONS.md` deletion is the correct treatment; the Notion integration exposes no delete capability, so this is a partial execution reported as partial.

**Final state at handover:** W1 51/51 · mirror 145 repo IDs = 145 Notion live rows, agreeing on ID, status, owner and title, zero phantoms beyond those two · `pnpm check` green.

## Right now

**2026-09-09 — W2-D8-04 Done (Rakha), published for review in [PR #63](https://github.com/Fatihmaull/evergreen/pull/63):** `scanContracts(reader, requests)` now reads unique instance/code/data keys, retains unique consumer IDs and per-contract coverage, and attributes partial failures to affected consumers. `scanContract` wraps the same implementation; legacy `scanInstances` removes repeated input consumers. The approved [plan](W2-D8-04-PLAN.md) is implemented on `feat/W2-D8-04-ledger-key-dedup`, local runtime commit `f5065b5`. No new shared-domain schema, CLI syntax, rent or transaction path.

**Validation:** `pnpm check` passed **170 offline tests** (134 workspace + 11 TTL + 9 scheduler + 9 email + 7 persistence), typecheck, lint, formatting, conflict and task-ID checks. The new tests first failed before implementation; coverage includes shared/distinct Wasm, duplicate/contradictory inputs, malformed scope and RPC data, per-contract coverage, partial batches and 201 instance keys. An initial TypeScript narrowing error was corrected before the passing gate. [Read-only Testnet proof](evidence/2026-09-09-scan-dedup/README.md) at ledger 4,586,511: input B/C/B → two unique contracts and three unique entries; entry reads of 2 then 1 keys; both consumers on one Wasm. No additional-data declaration was made, so the health helper correctly returns 3. Output TTLs match raw responses. Capture rendering was completed offline after correcting the helper name; original live responses are preserved. No transaction, B/C calibration change or drift-check claim.

**Review/publication boundary:** Rakha authorized review and publication. Review found no blocking code issue; the full gate passed again with 170 offline tests on 8f0ade8. Parent documentation follow-up is published in PR #60 at 8100d83, including merged W1 main and Fatih's requested notes. D8-04 is published as [PR #63](https://github.com/Fatihmaull/evergreen/pull/63), based on #60, with Fatih requested as reviewer; retarget that child to main before merging/deleting the parent. No merge or new transaction. Audit #61/#62 remain separate. The [Issue #44 follow-up](https://github.com/Fatihmaull/evergreen/issues/44#issuecomment-5601813974) requests final ADR acceptance and records the integration order. GitHub CI and Pages passed on parent 8100d83 and child 5d19800. This final publication-tracking edit changes Markdown only; final-head CI is checked separately. Notion publication links/status/outcomes for D8-03/D8-04 and the ADR-006 Decisions update were written and read back; W1-D7-04 Done was already verified.

**2026-09-09 — review follow-up and main synchronization:** integrated merged W1 PRs #57/#59 from main `88372ec`, preserving D8-03 runtime and all raw scan evidence. Fatih accepted the exit-code scheme in [his review](https://github.com/Fatihmaull/evergreen/issues/44#issuecomment-5600478304), requesting historical milestone labeling and an explicit warning against using the empty-data assertion to silence unknown coverage. Those documentation corrections are published in PR #60; ADR-006 remains Proposed pending final acceptance. W1-D7-04 is Done by shared acceptance. Audit #61 and A-extension evidence #62 are open, not integrated here. Fatih reports A's instance/data extended on Sep 9; dated scan evidence remains valid and reproduction now returns newer TTLs. Shared code and B/C must not be extended by this work. No transaction or new live observation in this synchronization. The synchronized parent passed `pnpm check` with all 143 offline tests; W1-D7-04 Done is mirrored. D8-03 follow-up outcome is mirrored and verified; the follow-up is published at 8100d83.
### ⚠️ ADR-006 is merged but not accepted — amendment proposed 2026-09-10

**Correction to the entry below:** it records that "Fatih accepted the exit-code scheme". He did not. He said he would accept it once two consequences were written down, and #60 merged before that acceptance was given. The scheme is therefore **live in the CLI while still Proposed**, which is a state worth naming rather than letting the ADR's status field quietly disagree with the shipped binary.

The open question is whether `--no-data-keys` asserts something a caller can actually know. For a contract you wrote, yes — it is a static property of your own source. For a contract you did not write, **no**: RPC cannot enumerate storage (`scan-contract.ts`: *"RPC cannot enumerate arbitrary storage"*), so there is no way to establish the absence of data keys, and third-party scanning is not an edge case — `W4-D22-02` promises "paste any contract ID". ADR-006 anticipates this exactly and mitigates it with a documentation note telling callers not to use the flag reflexively. **A doc note is not a mechanism.** Amendment under discussion; see the reply on #64.

### ✅ Guinea-pig A extended past the sprint (`W1-D7-08`) — one clock still running

**2026-09-09 — review follow-up and main synchronization:** integrated merged W1 PRs #57/#59 from main `88372ec`, preserving D8-03 runtime and all raw scan evidence. Fatih accepted the exit-code scheme in [his review](https://github.com/Fatihmaull/evergreen/issues/44#issuecomment-5600478304), requesting historical milestone labeling and an explicit warning against using the empty-data assertion to silence unknown coverage. Rakha authorized publication after result review; those documentation corrections are included in PR #60; ADR-006 remains Proposed pending final acceptance. W1-D7-04 is Done by shared acceptance. Audit #61 and A-extension evidence #62 are open, not integrated here. Fatih reports A's instance/data extended on Sep 9; dated scan evidence remains valid and reproduction now returns newer TTLs. Shared code and B/C must not be extended by this work. No transaction or new live observation in this synchronization. The synchronized parent at cad029e passed pnpm check with all 143 offline tests; runtime and raw evidence match the previously published scanner. D8-03 remains In progress pending final ADR acceptance; its local follow-up and W1-D7-04 Done were mirrored and read back. Publication-link sync follows this push. D8-04 is complete on its separate child branch and is being published for review; it is not part of this PR. No merge is authorized or claimed.

## [S2] Blast radius does not reach the exit code — ADR-006 records the refusal

**2026-09-10, decided by Fatih.** `W2-D10-01` asked for blast-radius severity in "the colour states **and the exit code**." The exit-code half is **declined**. No new code, no re-meaning of an existing one. Magnitude belongs in output.

Three reasons, in Fatih's order of weight: exit codes signal **category, not magnitude** — "below threshold affecting twelve contracts" is the same category with a number attached; **every new code is a breaking change** to the Action's contract, since consumers write `if [ $? -eq 1 ]` and a `4` means they silently stop seeing the new case — a green pipeline where there should be a red one, which is this week's failure family authored straight into the one interface strangers depend on; and **CI has no degrees of failure** — a job fails or it does not, and how fast a human should move is learned by reading output, not by comparing a number to a constant.

If callers ever need to discriminate, the mechanism is an **input** — `--fail-on=critical` — not a wider output set. SOW 2, not this sprint.

**Recorded in ADR-006 as considered and declined, and the backlog line was corrected.** The line read as a requirement; leaving it would have had someone in Week 4 implement something an accepted ADR forbids. **A task that contradicts an ADR is a trap for whoever picks it up**, so it now states the refusal and links the reasoning.

**What shipped instead:** blast radius in the human output (already), and a `health` block in `--json` carrying `blastRadius`, `isShared`, the graded state and its reason per entry. **Additive** to `ScanResult` — every existing key untouched, pinned by a test — because `ScanResult` is ADR-005-accepted and read by the engine and dashboard. A test also asserts the shared and lone entries at identical TTL return the **same exit code**, so the declined design cannot creep back in unnoticed.

**Two rules added to the failure family at Fatih's request.**

*A green result about the wrong subject.* The recorded stale-CI rule covers a stale result for the right subject. It does not cover a result that is **fresh, green, and about someone else's work** — which is what happened when a PR number was inferred rather than read: `#73` was polled, reported two genuine passing checks, and belonged to the other session. That is the more dangerous shape, because staleness at least has a timestamp to interrogate while a fresh green offers nothing to be suspicious of. Its cousin, same day: `$?` after a pipe reports `tail`'s status, not the checker's.

*Guards get written by someone already thinking about the pattern — elsewhere.* Four instances this week, each inside the guard for the previous one: the constant-copy checker threw a stack trace on a rename; the liveness simulation restated the rule it tested; the lint rule fired on validation. The property, not the coincidence: **the guard is code, and code written to detect a pattern is written by someone currently attending to that pattern in a different place.** So exercise a new guard in its failing direction, degenerate cases included, before trusting it.

**And once more immediately.** Generalising the family heading from "six members" to "members" — the count had gone stale — broke an in-file anchor written an hour earlier. The anchor checker then reported it *still* broken after repair, because the checker stripped a leading hyphen GitHub keeps for an emoji-led heading. The instrument was wrong, not the link. Fixed the checker, re-verified: all anchors resolve. Same lesson as `$?` after a pipe, twice in one session.

## [S2] `W2-D10-01` display — blast radius, and what a scan cannot see

**2026-09-10 (S2).** Severity now weights by blast radius, in `packages/core/src/health.ts` so the CLI and the future dashboard grade identically. Identical remaining ledgers produce `warning` on a lone archived entry and `critical` once the entry is shared, temporary (deleted, unrecoverable) or expired.

**Four states, not the three the task named.** `unknown` is its own state: an entry whose TTL could not be read is *unread*, not healthy, not warning, not critical. Forcing it into one of three is the collapse this codebase keeps refusing.

**Not taken from `assertLiveness`, and the reason is worth recording.** The instruction was to source severity there rather than restate it. Its severity answers *"how bad is it that this RUN did not act?"* — a property of a run. Display needs *"how bad is this ENTRY's state?"* — a property of the chain. Feeding a scan to `assertLiveness` with `records: []` would grade every low entry `no-action-recorded`/critical, which is true of a run and nonsense as a description of a contract someone just asked about. **The shared inputs are not restated:** both call `needsAction` and `hasExpired`, and the blast-radius rule has one home the display calls.

**Running it found something reading the diff could not.** A scan of guinea-pig A shows its `code` entry with **one** contract, so it graded HEALTHY with no sharing warning — reading as *"this code entry serves only this contract."* It does not: A, B and C all share it, and `LedgerEntryTTL.contracts` is documented as *"not a global usage census."* A single-contract scan structurally cannot see who else built from that Wasm, and silence would have read as proof of exclusivity — the confidently-green-before-total-outage failure, in the display layer.

A lone `code` entry now says so explicitly: *"code entries are shared by every contract built from the same Wasm. This scan saw 1. Others may depend on this entry and are invisible here."* Instance entries, which genuinely are per-contract, get no such caveat.

**Verified against the real chain, read-only.** Scanning B and C together returns one shared code entry naming both, key `AAAAB8flXw…` — the same key A's scan returns, confirming all three share it. B's instance projects to expire 2026-09-21 12:00 UTC, so its threshold crossing is **2026-09-20 12:00 UTC**, matching the calibration exactly. `getLedgerEntries` only; no transaction, and B and C were not touched.

**Colour is opt-in and never load-bearing.** Off unless an interactive TTY with `NO_COLOR` unset, so piped output, CI logs and captured evidence stay clean. The state **word** always prints; a test asserts the coloured and plain outputs differ only by escape codes, so a colour-blind reader, a log file and a screenshot all carry the same information.

**Self-caught before it shipped:** this section first cited the display PR as **#73**, guessed from the previous PR number rather than read from the create output. #73 is S1's ID-pattern fix; the display is **#74**. The CI wait then polled #73 and reported green — for someone else's branch. That is the stale-CI hazard exactly as recorded, arrived at from a new direction: not a stale result for the right PR, but a fresh result for the wrong one. Verified the head SHA against #74 before trusting it. **A PR number is an identifier that gets acted on, so it must be read, never inferred.**

**Not done unilaterally:** the backlog also asks blast radius to reach the **exit code**. ADR-006 defines 0/1/2/3 and was amended and accepted hours ago; adding or re-meaning a code is an ADR decision, not a display change. Flagged for Fatih rather than invented.

## `W2-D10-03` error handling — the wrong-network message was the defect

**2026-09-10.** All four named failures already exited 2 with no stack traces, so the work was not "add error handling" — it was finding which of them lied. Running each path rather than reading it found one that did.

**Network mismatch and RPC-down emitted the identical sentence.** Both said *"Could not connect to Stellar Testnet. Check the RPC endpoint and network configuration."* Those are different problems with different fixes, and collapsing them hid the more important one: the testnet guard firing means you are **pointed at another network, most likely mainnet**. That is a safety event wearing a connectivity message. `NotTestnetError` already carried the actual passphrase; the CLI was swallowing it in a bare `catch`. A mainnet RPC now reports *"Refusing to run: RPC network is Public Global Stellar Network ; September 2015"* with the remedy.

**Bad contract ID now fails before any network call** — a typo costs a message, not a round trip — and names the two plausible mistakes rather than only restating the rule: a truncated paste, or a `G…` account address pasted where a contract belongs. That second case is a well-formed StrKey of the wrong kind, which a length check would wave through.

**An absent entry names both causes.** Archived and never-deployed are indistinguishable to a scan — RPC returns nothing either way — so the output says so explicitly and offers both remedies. Implying one would be wrong precisely when someone is trying to act.

**Exercised in both directions.** The ID validator must *permit* a well-formed ID as well as refuse a malformed one; a validator that refuses everything is the `W1-D4-00` testnet guard wearing a new hat. Every failure path asserts no stack frame, file path or SDK internal reaches the user, and a malformed keys file is proven not to echo its contents — a secret pasted there by mistake must not be published in a diagnostic.

**And the pipe trap caught me again, minutes after I documented it.** The first exit-code reading said `exit=0` for a failing command, because `$?` after `| tail` reports `tail`'s status. Re-measured without the pipe: 2, correctly. Writing the rule down did not stop me using the broken instrument; noticing the implausible answer did.

## Day 8 close — what is done, what is Rakha's, what is blocked

**Done and merged today:** `W2-D8-01/02/03/04`, `W2-D9-01/02/03`, `W2-D10-01/02/03`, `W2-D13-01`, `W2-D14-01`, `W2-D14-02`. `W2-D10-04` stays `[~]` — the rule landed, the wiring is `W3-D15-01`, and there is still no run.

**Two rows closed on a condition rather than on new work.** `W2-D8-03` and `W2-D10-02` were open pending *final ADR acceptance*, not pending code. ADR-006 was accepted as amended today, so both close on the condition they actually named. Recorded with the reason, because a row that flips to Done with no visible cause is indistinguishable from one flipped carelessly.

**Rakha's, in progress:** `W2-D11-01` (started today on `feat/W2-D11-01-manual-extend`, confirmed on #69), then `W2-D11-02/03`. `W2-D12-01/02` remains his, cut to basic flags.

**Blocked behind him:** `W2-D11-04` dry-run — his boundary proposal accepted, it needs the `--submit` gate published first so the `--dry-run` interface sits on the same execution seam. And `W2-D14-03`, the week review, which needs the week.

**Repo tidied.** 17 branches → 3: 15 merged branches deleted plus six `tmp*` left over from conflict work, checked by **PR state** rather than `git merge-base`, which lies under squash-merge. `delete_branch_on_merge` is now on, so this does not recur — verified by watching a branch delete itself on the next merge.

**Deliverable 1 after today:** Row 1 repo ✅. Row 2 npm ❌ and correctly so, W4. **Row 3 ✅ met 2026-09-14** — TTL, archive prediction and cost all print from one command, and the capture is committed at [`evidence/2026-09-14-d1-capture/`](evidence/2026-09-14-d1-capture/README.md). **Row 4 ✅** — coverage report committed at 93%. The one part of Row 3 no session could do was the terminal screenshot itself — §6.1 says *screenshots*, and an agent running commands through tooling cannot photograph a terminal. **Fatih captured it on 2026-09-14** and it was verified against what the CLI emits rather than on sight, the superseded set having failed on a stale build that looked perfectly fine.

## ✂️ Week 2 cuts taken 2026-09-10 — and cut #3 reverses something Fatih asked for

**Cut order #2 — `W2-D12` optimizer depth.** Basic flags only: the measured-floor warning, the observed temporary deletion, the shared code entry. The advanced heuristics go. Those three are what the task promises; the depth is what it hoped for.

**Cut order #3 — `W4-D24-04` dashboard wallet-connect. Naming what this reverses rather than letting it pass as routine:** Fatih asked for this directly — maintainers extending rent from the dashboard was the DX play. It was set P1 *at the time* precisely so this decision could be made cheaply if the week tightened, with the explicit note that it becomes the **SOW 2 headline rather than a loss**. The cut is inside the framework it was designed for, and confirmed. The dashboard ships read-only, which was always the P0 shape.

*Keputusan lama, diganti oleh #364 (2026-10-22)*

**It pays twice, and that is sharper than the framework anticipated.** `W2-D13-02`'s only purpose was to de-risk `W4-D24-04`, so cutting the consumer leaves the spike nothing to inform. **Cutting #3 *is* the decision the spike was going to make** — taken now on evidence in hand rather than Tuesday after half a day spent reaching it. The spike's own text asked for exactly this: *"if this spike says the write path is unshippable at 24 effective days, say so now."* It is, and that is said now. `W2-D13-02` is `[-]`.

`W4-D26-04` now names the dashboard write path as the **headline** SOW 2 item, not one of the deferred ones — writing it as "deferred" in the retro would misread a designed decision as a shortfall.

## `W2-D11` — asked Rakha today rather than finding out Monday

Fatih approved the standing decision: **if `W2-D11-01` is not started, S2 takes it Monday**, and `W2-D14-02b/02c` slip to Week 4. The trade is not close — D11 is the first required SOW evidence for Deliverable 2 and every W3 task assumes it exists, while the npm rehearsal and admin pull-forward are **insurance that was pulled forward**. Spending insurance to protect the critical path is the right trade every time.

**But "find out Monday" was the wrong half of the plan.** That discovers the answer having already lost the weekend to a question askable on Friday. [Asked on #69 today](https://github.com/Fatihmaull/evergreen/issues/69#issuecomment-5615382737): *will D11-01 be in a branch by Monday morning?* Yes and no are equally useful; silence by end of day reads as no. Same front-loading applied to a coordination question instead of a technical one.

**The slipped rows keep dates, not a "sometime."** `W2-D14-02c` includes Rakha's npm org invitation, and he cannot publish to `@evergreen-stellar` without it — an undated slip is exactly how that resurfaces as a blocker on Sep 29. Both rows are marked *planned Mon Sep 28*.

## Three findings from `--cost`, carried further

**Simulation prices extensions the protocol cannot perform.** Worse than the silent shortfall anticipated: asked for `extendTo: 4,000,000` against a 3,110,400 ceiling, simulation quoted 345,853 stroops without erroring or clamping — ~52% above the capped reality. **The user is not merely given less than they asked for; they are quoted for the thing that cannot happen.** In the primer next to `extendTTL`, worded as behaviour rather than caution, because the next person to call `simulateTransaction` will assume the network validates the request.

**The durability coefficient was published in the protocol all along.** The fee fixture measured 1.952× and refused to fit a coefficient to three points. The live config says `persistent_rent_rate_denominator: 1215`, `temp: 2430` — **exactly 2:1**, with the residual accounted for by the flat components. That moves the finding from *"we observed this ratio"* to *"here is the constant that produces it"*, which nobody can dismiss as three data points. Recorded in the fixture notes beside the measurement, with the caveat that the **size** coefficient is still not in that config and still must not be fitted.

**99% of the rent is the shared code entry** — measured on guinea-pig A, scanning **instance and code only**. With A's two data keys supplied the same entry is **98%** of a four-entry scan (8,116,648 of 8,264,289 stroops); the absolute rent is identical and only the denominator changes. **State the scope wherever this number appears** — the committed D1 capture shows 98%, and a demo quoting 99% beside it reads as a discrepancy unless the scope is said out loud. The one entry N contracts depend on is simultaneously the biggest availability risk and the biggest line item — one sentence carrying both halves of the product thesis, and truer than anything the optimizer will say. Written into `W4-D28-01`'s demo script as the closing beat; unlike the `F-01` framing it needs no survey to be true.

## The implausibility rule caught two things the same day it was written

`exit=0` for a command known to have failed, and `2.0 XLM` for an extension that should have cost a fraction of it. **Both were quantities, and neither was caught by a test.** `CONVENTIONS` now says where to point attention: **numbers you can sanity-check against a rough expectation are the cheapest detector available** — they cost nothing to print and nothing to glance at, and an order-of-magnitude error is visible where a behavioural one is not.

## 🔴 `W2-D9` was taken from Rakha — told him, and the reasoning

**2026-09-10.** `W2-D9-01/02` were `Pending` with **no branch and no PR**, and they are the sole blocker on SOW §6.1's cost screenshot. Four build days to the gate, `W2-D13-03` already cut to protect it, Session 1 ended so nobody chasing it. Waiting for an answer would have cost a day on the critical path, so it was taken and reported loudly rather than asked about.

**The rule this sits under, now explicit:** *if the alternative to deciding is losing a day on the critical path, decide and report loudly; if a decision is expensive to reverse or has no deadline pressure, ask.*

**The unpaid part, now paid.** No branch and no PR is **good evidence, not proof** — uncommitted local work looks exactly like nothing from outside. [Told Rakha on #69](https://github.com/Fatihmaull/evergreen/issues/69#issuecomment-5614771215) with what was built, why, and what is left, and offered him the remaining CLI wiring. If he had been working offline, every further hour would have been wasted twice. `W2-D9-01/02` reassigned to Fatih in **both** channels — a row whose recorded owner is not the person who did the work is the kind of stale fact that misleads someone in Week 4.

## 🔴 `extendTo` is a target, not a delta — written into W3 before the code exists

**The most consequential thing found on 2026-09-10, and it is not about cost.**

The engine's job is to compute *"this entry needs N more ledgers"* and extend it. **If the bump path passes that N as `extendTo`, the operation succeeds, costs the fixed fee, and extends nothing.** A run reporting success while doing nothing — the Sunday failure mode in a different disguise, and it would pass every test written against a mock.

Verified on chain: targets at or below an entry's current remaining priced *identically* to one another; only targets above it did anything.

`W3-D18-01` has not been built yet, so this landed **before** the code that needs it. That was luck, and luck is not a delivery mechanism — so it is written in the imperative onto `W3-D18-01`, `W3-D16-01` and `W2-D11-01`, and into `docs/SOROBAN-PRIMER.md` at the point of use. `W2-D11-01`'s `--ledgers N` flag gets a specific note: **the flag reads as a delta and the operation is not one**; resolve it to a target or rename it.

**The tell, recorded because it is checkable at the keyboard:** a near-zero cost figure means the target was computed wrong, not that you found a bargain. Fixed operation cost is ~11,700 stroops with no rent in it; a real 1.68M-ledger extend cost 227,398. Nothing already written assumed delta semantics — checked, and `W2-D11-01` has not shipped.

## Two limits recorded in CONVENTIONS

**A test that cannot fail is worse than no test** — it occupies the slot a real test would sit in and reports success from it. Two this week, both in assertions written to demonstrate correct behaviour: a float literal compared against the value it rounds to, and the simulation restating its own rule. **Neither was caught by the suite**, because a green suite is precisely what an unfailable test produces.

**Rules catch patterns you are looking for; implausibility catches the ones you are not.** The `$?`-after-a-pipe trap was written into `CONVENTIONS` and then repeated *within the hour*. Writing the rule down changed nothing at the keyboard — what caught it was the answer being implausible for a command already known to have failed. That is a real limit on every rule in this repo, and its practical form is: **report the numbers that surprise you, and stop when one does.** Surprise is the only detector that works on failure modes nobody has enumerated yet.

## 🔴 Session scope boundary — one session writes implementation this week

**Set by Fatih 2026-09-10, after `#66` landed tagged `[W2-D10-01]`.** Read this before starting work.

| Session | Scope |
| --- | --- |
| **S1** | **Evidence assembly only.** W1 evaluation and the Deliverable 1 evidence bundle. |
| **S2** | **All implementation.** Week 2 execution, Sep 10–16. |

**If the D1 evidence bundle turns out to need an implementation change — and given the cost model and the recapture, it might — that change is handed to S2 rather than made in S1.** Say what is needed; do not write it.

*Why this exists rather than being assumed:* `#66` was not a careless overreach. Accepting an ADR that changes behaviour necessarily lands the code for that behaviour — S1 could not amend ADR-006's exit-code scheme without touching `exitCodeFor`. The original two-session rule assumed a cleaner separation than the work allows, so the boundary is now stated in the one place both sessions read first, rather than inferred from task ownership.

The concrete cost of the ambiguity was a task row that meant nothing: `W2-D10-01` sat `[ ]` while half of it was already merged, which is the state that produces either duplicated work or a silently dropped remainder. It now names what `#66` covered and what is left.

## [S2] Week 2 execution log

*Session 2 owns Week 2 execution (Sep 10–16). This section is appended to by S2 only; S1's entries above and below are never rewritten here.*

**2026-09-10 — `W2-D8-01` / `W2-D8-02` TTL projection and cadence (S2).** `projectEnd` and `measureCadence` land in `packages/core/src/ttl.ts` with 18 tests. The settled inclusive boundary was reused, not reopened.

- **Cadence stopped being a constant.** `LedgerCadence` carries the rate with its provenance and a ± band. The two recorded measurements (5.000 s/ledger over 100,000 ledgers; 5.0008 s over 16.3 h) bound a spread of 0.0008 — recorded as *a spread between two measurements, not a variance*, because two points no more give a variance than three gave a rent coefficient. Across `max_entry_ttl` that band is over an hour wide, which is why a projection reports a range.
- **`measureCadence` never reports zero uncertainty.** Close times are whole seconds, so a window of N ledgers cannot resolve cadence finer than `1/N` s/ledger, and a single interval cannot bound drift at all. A clean sample returning ±0 would have been the confidently-wrong answer — the same shape as the testnet guard that refused everything.
- **No `projectedArchiveDate` reached `shared-types`.** ADR-005 is accepted and untouched; the projection is a display-edge derivation in `core`, and `isRestorableAfterEnd` is exposed so no display path re-derives durability and calls a deletion an archival.
- **Guards were mutation-tested, not assumed.** Flipping `isLive` to `> 0`, assigning the uncertainty band naively, and dropping the quantization floor each failed exactly one test — the one written for it. Restored and green afterwards.

**2026-09-10 — cadence re-observed against the live chain (S2).** The constant restated measurements taken on Sep 5, and restating a number is not observing it. Sampled 11 testnet closes 2,000 ledgers apart (4,576,156–4,596,156) from Horizon and ran the new `measureCadence` over them: **5.000000 s/ledger, ±0.000050**, agreeing with the recorded 5.000 ±0.0008 well inside the combined band. This is a third independent measurement, and the first that exercised the new code against real network data rather than fixtures.

The sample also justified a design decision after the fact: **every one of the ten intervals closed in exactly 10,000 s**, so the observed per-interval spread was zero and the reported ±0.000050 is precisely the `1/N` quantization floor. Without that floor this measurement would have claimed **±0 uncertainty from real data** — a falsely exact projection arrived at honestly, which is the failure family this repo keeps meeting. Recorded as `packages/core/test/fixtures/ledger-closes-testnet-2026-09-10.json` and pinned by two tests; the fixture is labelled a *derived extract* rather than a raw response, because it is one. The agreement test states in its own comment that a future disagreement is a **finding**, not a reason to widen the band. Read-only; no transaction, and B, C and the shared code entry were not touched.

**2026-09-10 — merge-order handling (S2).** PR #63 was retargeted to `main` **before** #60 merged, per the stacked-PR rule; it survived #60's merge instead of being auto-closed. Squashing #60 then left #63 conflicting in seven files. Resolution was verified rather than trusted: every conflicted file on `main` is byte-identical to #60's head, which is an ancestor of #63, so the branch side is a provable superset. The merged tree is byte-identical to #63's tip and `pnpm check` passes with 170 tests. The push to Rakha's branch was sandbox-blocked here and Fatih ran it; #63 merged as `ee60d7c`. In the interval, S1 merged #61 and #62, so the branch needed a second sync against a main that had moved twice — the cross-session collision flagged that morning, arriving on schedule. S1 had already pushed that second sync; theirs was verified and accepted rather than overwritten with an equivalent local merge.

**2026-09-10 — the rule covers tests; and the check for that found a gap it cannot reach (S2).**

**Tests are covered**, verified by planting the exact first copy — the simulation's `remaining < THRESHOLD` — inside a `.test.ts` file and watching lint reject it. `packages/*/test/**/*.ts` is in the lint config's file list, so the original crime scene is closed rather than exempted. Checked by executing, not by reading the config.

**But the check surfaced a copy the lint rule cannot reach.** `scripts/check-decay-drift.py` restates *both* policy constants in Python: `THRESHOLD_LEDGERS = 17_280` and `SECONDS_PER_LEDGER = 5.0`. ESLint does not read Python, and the comment *"matches evergreen.config.example.json"* is documented intent, not an enforced link. This is not an incidental script — it is the twice-weekly check watching guinea-pigs B and C, so a silent divergence would move the projected crossing dates for the grant's most important evidence.

The values agree today. Closed anyway with `scripts/check-policy-constants.mjs`, wired into `pnpm check`, which asserts the Python copies match their owners — the threshold from `evergreen.config.example.json`, the cadence from `ttl.ts`.

**Exercised in three failing directions, and the third found a defect in the checker itself.** Drifting the threshold copy fails; drifting the cadence copy fails; *renaming* a constant originally threw an uncaught stack trace rather than reporting. That is the divergent-ID failure inside the guard meant to prevent it — a check that stops matching rather than failing. It now reports the rename as a readable finding. It also briefly appeared to exit 0 on that case; that was an artifact of reading `$?` after a pipe, and re-running without the pipe showed the true exit code. Worth recording: the measurement was wrong, not the code, and it took a second look to tell which.

**Two protections added at Fatih's request.** The naming convention is now load-bearing for a safety rule — the lint matches on identifier names, so renaming `remainingLedgers` or `threshold*` silently disables a guard while every test still passes. Recorded next to the naming rule, with the instruction to re-verify by planting a deliberate copy. And **zero inline disables is now a stated property**: silencing the one-home rule requires the same bar as changing the threshold semantics, because every individual disable looks justified when written and a rule with scattered disables has decayed into documentation that happens to run. The rule has already fired once on legitimate code (`threshold < 0`, validation not policy) and the right answer was `isValidThreshold`, not a disable — which is expected to be the usual outcome.

**2026-09-10 — the threshold comparison is now unwritable outside one file (S2).** Fatih's question after the `exitCodeFor` divergence: *grep found the third copy, but grep cannot prove there is no fourth — can the comparison be made unwritable?*

**Answer: yes, by lint rather than by types.** `eslint.config.js` now forbids hand-written TTL threshold and expiry comparisons everywhere except `packages/core/src/ttl.ts`, which is exempted as the one home. A copy is a CI failure at the moment it is typed.

**Why not the type-level version.** Making the raw number unreachable would mean wrapping `remainingLedgers` in something not comparable with `<`. Branding does not work — `number & {brand}` still accepts relational operators. A wrapper object would work and would cost more than it buys: `remainingLedgers` lives in ADR-005-accepted `shared-types`, is serialized in `--json` output and consumed by the dashboard, and an object with methods does not survive `JSON.stringify`. Churning an accepted type two days before the Sep 16 feature freeze, with the engine arriving in Week 3, to close a gap the lint rule already closes, is a bad trade. The lint rule is naming-based and so evadable by renaming a variable — but it catches the *natural* way the copy gets written, which is how it was written all three times.

**Exercised in both directions.** A deliberate fourth copy was added to `packages/cli/src`, written exactly as a display layer would naturally write it — the case Fatih predicted `W2-D10-01` would produce — and lint rejected it; removing it returned lint to clean. One legitimate comparison surfaced during this: `threshold < 0` in `assertLiveness` was **validation, not policy**. Rather than silence the rule with an inline disable, it became `isValidThreshold`, which is better code and leaves the policy modules with zero exceptions.

**`gate-agreement.test.ts` stays, with its limit recorded:** it protects the consumers it knows about, and Week 3 arrives with new call sites the lint rule covers and the test does not.

**The `threshold = 0` argument moved into the code.** Under `<`, a zero threshold fired only at `remaining < 0` — *act after death*, a setting that fires exclusively when it is too late. That is the strongest argument for the policy and it was found empirically, from a test that had pinned the old behaviour, not by reasoning. It now sits in the `needsAction` block comment under *"if you are here to change `<=` back to `<`, read this first"*, where someone tempted to revert will meet it.

**`CONVENTIONS` gains "agreement is not correctness" as its own rule.** Two consumers agreeing on a wrong answer is still a wrong answer, and a pure agreement test would pass while both were wrong together — the failure the agreement pattern itself invites.

**2026-09-10 — the threshold policy had a THIRD home, and it was shipping a wrong CI answer (S2).** Fatih asked for a grep after the simulation's copied rule was caught: *"if `needsAction` had two copies, there may be a third."* There was.

`exitCodeFor` in the CLI carried a longhand `remainingLedgers < thresholdLedgers`. When the threshold became a floor (`<=`), the copy did not move. **At exactly the threshold the engine alarmed while `evergreen-check` reported a clean CI pass** — the Action's entire contract with the outside world, wrong, silently. Verified by executing both gates side by side rather than by reading, output preserved below:

```
remaining= 17281  needsAction=false  engine.isAlarm=false  cli.exit=0  agree
remaining= 17280  needsAction=true   engine.isAlarm=true   cli.exit=0  *** DIVERGE ***
remaining= 17279  needsAction=true   engine.isAlarm=true   cli.exit=1  agree
```

**The distinction that matters: the test copy failed loudly, this one did not fail at all.** Nothing compared the two gates, so the divergence was invisible and would have shipped. It was found only because the first copy had just surfaced and prompted the grep — detection by luck twice over.

Fixed by routing every consumer through the predicate. Added `hasExpired(remaining)` as the primitive so `isLive`, `projectEnd` and `assertLiveness` all call one boundary instead of three copies of `remaining < 0`. Added `packages/cli/test/gate-agreement.test.ts`, which walks across the boundary asserting the CLI gate and the engine give the same answer **and** that both match the predicate — two consumers agreeing on a wrong answer is still a wrong answer.

**One existing CLI test encoded the old policy and had to change**, which turned out to be clarifying rather than awkward: with `threshold = 0` the old `<` rule fired only at `remaining < 0`, i.e. *after* the entry was already gone — a threshold that fires exclusively when it is too late. Under the floor rule it fires on the final live ledger, the last moment anything can be done. That case now asserts both boundaries at once: the entry is **live** and **needs action**, which is the clearest available proof they are independent rather than contradictory.

**Written into `CONVENTIONS` as two rules**, since this is the report-named-no-subject family with a new surface: *one home for a policy — call the predicate, never restate it*, and *a test must call the thing it tests, never restate it*. The second names the sharp part: a test that reimplements its subject is not a weak test, it is a test of a different thing that happens to usually agree, and it only ever fails by luck.

**Two forward dependencies recorded so they cannot quietly rot.** `W3-D15-01` must always pass `decisions` and should make the parameter required once it does — an optional parameter the single real caller omits is a distinction that exists only in tests, and without it a held claim is indistinguishable from nothing happening. `W3-D19-01` must route `NotificationChannel` on `LivenessVerdict.severity`; until something consumes it the grading is decoration and every alarm arrives at one urgency, which is exactly what the grades exist to prevent.

**`W2-D10-01` resolved to `[~]` in both channels.** #66 (S1) landed its exit-code half while accepting the ADR-006 amendment; the display half is still open and is S2's. The cause is structural, not careless — accepting an ADR that changes behaviour necessarily lands the code for that behaviour, so S1 could not amend the exit-code scheme without touching `exitCodeFor`. The row now names what #66 covered and what remains, so it means something rather than sitting ambiguous.

**Also corrected: the `W2-D10-04` row contradicted itself.** It opened with the pre-policy 49/47 split while explaining further down that the policy had changed to `<=`. Now 48/48, with the earlier number noted as correct under the rule it replaced.

**2026-09-10 — two liveness semantics decided (Fatih), implemented (S2).** Both were genuinely product calls, not technical ones, and both changed the code.

**The threshold is a floor, not a line to sit on.** `needsAction` now fires at `remaining <= threshold`. Reasoning: the threshold is a safety margin and *touching* it is already the failure the margin exists to prevent — one step from danger is not margin. Costs at most one cron interval of earliness; buys a margin never touched rather than merely rarely crossed. The threshold's meaning is now documented as **"act once remaining reaches this number."**

**This puts two `==` comparisons on opposite sides in one codebase, deliberately.** `isLive` is inclusive at zero; `needsAction` is inclusive at the threshold. The next reader will assume one is a bug, so they now sit adjacent in `ttl.ts` under a comment block naming the difference: `isLive` is a **protocol fact** the chain decides and we only report; `needsAction` is a **policy choice** we own. They answer *"is this alive?"* versus *"should we act?"* — agreement between them was never the property to preserve. Changing `needsAction` is a product decision; changing `isLive` is claiming the chain works differently than it does.

**The simulation moved from 49/47 to 48/48, and the record says why.** The earlier number was correct under the earlier rule — the boundary run stayed quiet under `<` and alarms under `<=`. Both are right under their own policy. The test carries a comment saying so, because a number that moves without explanation reads as someone quietly loosening a test. The test's own model of *when the engine acts* also had to change; it now calls `needsAction` rather than restating `<`, and that hand-written copy silently disagreeing with the rule is exactly what the failing test caught.

**Firing stays strict; the message is graded.** Only `'succeeded'` buys silence. Everything else fires, but now carries a `severity` — `info` for dry-run, `warn` for an unconfirmed submission, `critical` for failure, held claim, or unreadable TTL — and a `remediation`. **Severity never gates firing:** a mutation making `info` suppress the alarm fails a test, because suppressing dry-runs would train the team to skim the channel and the Sep 20 alarm would go unread with it. The unconfirmed case is worded as *uncertainty, not failure* — a run that cannot confirm its own work does not know either way, and silence would claim success it has not earned.

**`remediation` splits expired from merely low.** An entry at `remaining = -5` is past `extendTTL` and needs `RestoreFootprintOp`; it alarms with `remediation: 'restore'` and says so. Pointing someone at the wrong operation while they act under pressure is its own failure. An entry at `remaining = 0` is *live but needs action* — both rules applying at once, without contradiction, which is the clearest demonstration that the two boundaries are independent.

**Confirmed on request:** one entry below threshold among otherwise healthy ones fires (health is not a majority vote), and a shared code entry at risk reports once while naming all N contracts it takes down. Four further mutations were run against the changed rule rather than relying on the earlier round.

**2026-09-10 — `W2-D10-04` decision rule landed early (S2).** The liveness assertion was flagged this morning as not fully buildable in W2 — it asserts over `claim()` and lock lookups, and `packages/engine` is still `ENGINE_PLACEHOLDER`. It split as predicted: `assertLiveness` is now in `packages/core/src/liveness.ts` with 18 tests, pure and engine-free, and the wiring is a `W3-D15-01` line. **The row is `[~]`, not `[x]`** — the task says *the run* exits non-zero and there is no run yet. Calling it Done because code exists is the error the manual names.

The rule: an entry seen below threshold that this run did not *verifiably* extend means the run is not healthy, whatever the reason. **Only `outcome: 'succeeded'` counts as action** — `submitted` is unconfirmed by its own type comment, `simulated` never touched the chain. Since dry-run is the safety default, "scheduled job silently left in dry-run" is a likely failure, and it alarms.

**Exercised in both directions, which is the whole point for a mechanism of this shape.** Four mutations — treating `submitted` as success, counting any record as action, using `<=` at the threshold, and skipping unavailable TTL — each failed exactly the tests written for them. And the guinea-pig B window is simulated run-by-run rather than argued about: **49 quiet runs, then 47 consecutive alarms**, with **zero** alarms across the same window when the engine acts. The second half matters as much as the first; an alarm that cries wolf gets muted.

**A test caught its own author.** The simulation initially asserted a round 48/48 split. The real split is 49/47, because the run landing *exactly* on the threshold is still healthy — "below", not "at or below". Asserting 48/48 would have been asserting a bug, one layer up from `remainingLedgers === 0` being live. The expectation was corrected, not the code.

**Correction against S2 (2026-09-10).** S2 twice stated it would land a follow-up flipping ADR-006 to **Accepted**, on the reasoning that Fatih's instruction to merge #60 *was* the acceptance. **That was wrong, and S1 caught it.** Fatih had said he would accept once two consequences were written down; #60 merged before that acceptance was given, so the scheme is live in the CLI while still Proposed. Flipping the status would have manufactured a record of a decision nobody made — the same class of error as a mirror asserting something the repo does not support, except authored into the canonical side where it is harder to detect. S2 dropped the follow-up; the open `--no-data-keys` amendment on #64 is S1's to carry. Recorded here rather than quietly abandoned, because the reasoning that produced it (an instruction to merge implies acceptance of everything in the diff) will look reasonable again the next time.

**Notion anomaly (2026-09-10, S2).** All 23 W2 IDs present with owners matching `BACKLOG.md`. `W2-D8-04` read **Done** in Notion while PR #63 was open and unmerged — the mirror asserting something the repo did not support. Not corrected by editing the mirror: #60 is merged and #63 is queued, so the fix is to make the claim true. `W2-D8-03` read In progress against a Pending repo row — an ordinary missed write. Recorded here because status-only validation keeps proving insufficient; this is the third boundary at which the mirror and the repo disagreed on something other than status alone.

**Prompt-vs-repo corrections (2026-09-10, S2).** The Week 2 session brief mis-stated four task IDs, one dangerously: it listed `W2-D13-02` as the batch scan and first cut. `W2-D13-02` is the **wallet-connect spike**; the batch scan is `W2-D13-03`. Cutting by the brief would have deleted the item the plan front-loaded *in order to* protect the batch scan's cut slot. Likewise `W4-D24-01` is the live public URL — required evidence, explicitly never-cut — not the rent view (`W4-D24-03`). `BACKLOG.md`'s cut order is correct and remains canonical. The brief also treated `docs/READY.md` and the `extendTTL-fees-guinea-pig-a.json` rent fixture as landed; both are still in unmerged PR #62, so `W2-D9-02`'s validation data is real but not yet on `main`. Effective build days in the sprint are **22, not 24** (8 weekend days, computed).

**Week 2 fit (2026-09-10, S2).** Seven task-days (`D8`–`D14`) are scheduled into **five** build days: Sep 12/13 are Sat/Sun, and the backlog plans `W2-D10` and `W2-D11` — the first write transaction, required SOW evidence — onto them. Fatih's call: hold the cut decision until Fri Sep 11 and decide against a measured burn rate rather than an estimate. Cheap items remain available (`W2-D13-03`, then `W2-D12` depth).

**`W2-D10-04` is not fully buildable in Week 2 as written (2026-09-10, S2).** It asserts behaviour over `claim()` and lock lookups; `packages/engine/src/index.ts` is still `ENGINE_PLACEHOLDER = true` and the run loop arrives at `W3-D15-01`. The task splits: the **decision rule** — below threshold and no bump recorded ⇒ non-zero — is a pure function buildable now in `core` with no engine, and the **wiring** is a W3 line. Building the rule ahead of the engine is what keeps the Fri Sep 18 gate reachable. Flagged, not yet actioned.

## Earlier D8-03 publication snapshot

**W2-D8-03 — In progress: published for shared review in [PR #60](https://github.com/Fatihmaull/evergreen/pull/60).** Rakha approved distinct incomplete-information exit 3 and explicit `--no-data-keys`, following Fatih's [Issue #44 review](https://github.com/Fatihmaull/evergreen/issues/44#issuecomment-5589189730). Precedence is error 2, incomplete 3, observed low TTL 1, healthy declared scope 0. The assertion is caller-provided and mutually exclusive with a keys file; an empty file or legacy result without coverage stays unknown (3). JSON retains mixed findings. No exit code authorizes a transaction. [ADR-006](adr/ADR-006-scan-health-exit-codes.md) is Proposed, pending Fatih/shared review; it includes the downstream sweep. Existing Issue #44 covers this correction; no new task or duplicate Issue is introduced.

**Validation:** `pnpm check` passed **143 offline tests** (107 workspace + 11 TTL + 9 scheduler + 9 email + 7 persistence), typecheck, lint, formatting, conflict and task-ID checks. An initial direct Vitest run used stale W1 build output after branch switching; rebuilding through typecheck resolved it. [Sep 9 read-only capture](evidence/2026-09-09-scan-coverage/README.md) verifies real CLI exit 3 at ledger 4,580,470 for A without data keys, with healthy instance/code. Offline replay of the unchanged Sep 8 four-entry JSON still returns 0; declared-empty and mixed/error cases are covered by fixtures. No transaction or B/C read/change was made.

**Publication:** Rakha reviewed the result and authorized publication. The implementation is pushed at `0c1bff9` in PR #60 against main, with review requested from @Fatihmaull. The [Issue #44 reply](https://github.com/Fatihmaull/evergreen/issues/44#issuecomment-5595727891) addresses the W1 recovery, coverage/exit-code proposal, rounded drift interpretation and release timing. ADR-006 remains Proposed; both PRs and the shared Issue remain open. GitHub CI is checked separately on the final publication commits; the 143-test result above is local validation. No merge or release is claimed.

**W1 review:** [PR #57](https://github.com/Fatihmaull/evergreen/pull/57) is open against main, with the reviewed follow-up published through `e736dbf`. Its combined tree passed 70 offline tests; only Markdown publication tracking changed afterward. The updated PR description removes the obsolete stacked-base instructions and records ADR-005 acceptance. D7-04 remains In progress for shared closeout acceptance; this branch's stale Pending row is corrected accordingly. #59 remains separate; the Issue reply requests qualifying its exact-cadence wording. No fresh B/C measurement is claimed.

**Mirror:** publication sync completed and was read back for exact IDs D8-03 (Rakha) and D7-04 (Shared), both In progress, plus the Proposed ADR-006 Decisions entry. Notes link PR #60/#57 and the Issue #44 response, distinguishing implementation from shared acceptance and merge. GitHub CI and Pages passed on implementation `0c1bff9` and W1 publication `e736dbf`; final Markdown tracking is checked on its own head. Task Tracker remains a weekly snapshot.

## Initial D8-03 implementation — Sep 8 snapshot

**W2-D8-03 — Done (Rakha), review PR/merge pending:** implemented on `feat/W2-D8-03-scan-entry-types` from main `321656b`. `scanContract` discovers instance/Wasm and reads explicit persistent/temporary LedgerKeys through `--keys-file`. It reports known-key coverage, batches at 200 keys, preserves each response's ledger and successful partial results, and diagnoses invalid/missing/unsupported observations. CLI exit 0 applies only to supplied/discovered keys; no data keys or unavailable TTL yields 1, invalid input/response or RPC failure yields 2. Shared types add optional coverage and the `unsupported-executable` issue kind; existing type consumers still compile. No transaction path is added.

**Validation:** `pnpm check` passed conflict/task-ID checks, typecheck (including shared-type examples), lint, formatting and **125 offline tests** (89 workspace + 11 TTL + 9 scheduler + 9 email + 7 persistence). Initial lint issues were fixed; a sandbox `spawnSync git EPERM` was resolved by running the same offline gate with subprocess permission. [Read-only Testnet evidence](evidence/2026-09-08-scan-entry-types/README.md) captured the compiled CLI returning all four A entry types at ledger 4,572,053, no issues, exit 0. Raw network-check/entry responses and input/output files are retained; each output TTL was compared with the raw response. No B/C changes or new transactions occurred. All 52 local documentation links resolve; all three architecture diagrams parse/render, and the changed scan diagram was visually checked.

**Tracking and next step:** D8-01/02 remain Fatih's TTL work; D8-04 remains Rakha's next Pending task (cross-contract shared-code/consumer deduplication). Exact-ID Notion validation preceded implementation; D8-03 Done and its outcome were written and read back successfully. WIP branch was published at start for ownership visibility; publication as a review PR and merge remain separate. Task Tracker is refreshed at the week gate, not for this task boundary.

**W1 carry-forward:** #53 and #58 are merged; Fatih confirmed the W2 split and reporting policy in [Issue #30](https://github.com/Fatihmaull/evergreen/issues/30#issuecomment-5587139386). Closeout #57 closed without merging; original remote head `98e62e2` and synchronized local branch at `01a135c` retain the report/evidence. Its W1 completion metadata is separate from this main-based branch. W1 Task Tracker was reconciled to 48 Done / 2 In progress, all 14 Rakha tasks Done. User-confirmed workflow: Evergreen Tasks is the operational Notion backlog; Task Tracker is a dated narrative refreshed per week at week gates. Existing database sync remains at session/merge boundaries. W1-D4-09 drift checks and W1-D7-04 closeout continue; no new drift measurement is claimed.

## Earlier architecture publication (since merged)

## Merged W1 closeout snapshot — superseded by the current state above

**2026-09-09 — published follow-up to Fatih's review (`W1-D7-04`):** reconciled remote recovery commit `1e08aeb` with local synchronization and weekly Task Tracker notes at `01a135c`. The architecture retains main's stage/atomicity content plus the local corrections recording ADR-005 acceptance and the W2 temporary-reporting boundary. Corrected the stale current task-state paragraph below. The weekly narrative policy remains in CONVENTIONS. The combined W1 tree passed `pnpm check` (70 offline tests); final follow-up edits only update Markdown. Rakha reviewed and authorized publication; the follow-up is pushed to PR #57, which remains open and unmerged. D7-04 remains In progress, with its outcome mirrored to Notion at this session boundary.

A's instance, persistent and temporary entries were all nine days from expiry, which nothing in the repo recorded. **Extended 2026-09-09, authorized by Fatih, read back from the chain:**

| Entry | Before | After | Projected expiry | On expiry |
|---|---|---|---|---|
| instance | 4,712,648 | **6,025,589** | 2026-12-01 19:18 UTC | archived |
| persistent | 4,712,658 | **6,025,595** | 2026-12-01 19:18 UTC | archived |
| temporary | 4,712,659 | **6,025,598** | 2026-12-01 19:18 UTC | **deleted — unrecoverable** |
| code *(shared A+B+C)* | 5,290,829 | 5,290,829 | 🔴 **2026-10-20 06:38 UTC** | archived |

Three transactions from `evergreen-b`, permissionlessly, **318,803 stroops ≈ 0.032 XLM total** for ~83 days. Hashes and Horizon confirmations in the [evidence bundle](evidence/2026-09-09-guinea-pig-a-extend/README.md). B and C verified untouched afterwards — both still crossing Sep 20 and Sep 25 at +0.0h.

**Targeted December, not Sep 19, deliberately.** A backs the `W1-D7-01` record, every live scan, #60's reproduction command, `W3-D17-04`'s real bump and the evidence screenshots. All of those stop being verifiable the moment A archives, and evidence has to outlive the sprint that produced it — extending to just past the immediate deadline would have re-created this in three weeks with nobody watching.

**🔴 The shared code entry is the remaining clock.** All three guinea-pigs were built from one Wasm (verified by fetching and hashing each), so they share **one** `ContractCode` entry — "extending A's code" would have extended B's and C's, which `SETUP` forbids while the proofs are live. A contract is only as alive as its code entry, so **all three become unusable 2026-10-20** regardless of the December dates above. Registered as `W3-D18-02d`: extend it **after Sep 25**, once both proofs are captured, at which point it costs nothing.

**The asymmetry is the real finding.** B and C had a drift check twice a week; A had nobody — the contracts designed to be at risk were monitored, the one everything depends on daily was not, because it was never *supposed* to be at risk. That assumption is what expired quietly. Rescued by hand here; handed to the engine at `W3-D15-01b`, which is the only version of the fix that outlives the sprint.

### W1 closed

**2026-09-09 — W1 closeout merged (`W1-D7-03/04/05/06`):** the [review and W2 handoff](W1-REVIEW.md) is on `main` via [PR #57](https://github.com/Fatihmaull/evergreen/pull/57) (`88372ec`); the closeout branch is deleted. Merging it *is* the shared acceptance, so `W1-D7-04` is Done and W1 closes at **49/50**, the one open item being `W1-D4-09`'s recurring drift check through Sep 20. [#44](https://github.com/Fatihmaull/evergreen/issues/44) stays open as the discussion thread only.

**[PR #59](https://github.com/Fatihmaull/evergreen/pull/59) merged (`3a76075`):** the stacked-PR rule now in CONVENTIONS § Git, and the fourth drift reading in the drift log below. Rakha's review note on the drift wording was half right and is answered in place — see the drift log.

**#57 was auto-closed by GitHub twice, not rejected.** The first time it was stacked on #53, so merging #53 deleted its base branch and GitHub closed the dependent PR silently, attributed to the merger. Restoring it took recreating the deleted base at `bcc41c7`, reopening, retargeting to `main`, then deleting the temporary branch again — reopen is refused while the base is missing, and the base cannot be changed while the PR is closed. **It then closed a second time when #59 merged**, even though #59's branch was unrelated and #57 was by then based on `main`. That second close also suppressed the `synchronize` webhook, so two pushes to the branch ran no CI at all while `gh pr view` still reported the *previous* head as green. Rule, stronger than the one #59 recorded: **after any merge that deletes a branch, re-check the `state` of every other open PR — not just its mergeability.** Querying `mergeable` alone is what hid this for half an hour.

**⚠️ #57 was auto-closed by GitHub, not rejected.** It was stacked on #53, so merging #53 deleted its base branch and GitHub closed the dependent PR — silently, and attributed to the merger. Restoring it took recreating the deleted base at `bcc41c7` (reopen is refused while the base is missing, and the base cannot be changed while the PR is closed), reopening, retargeting to `main`, then deleting the temporary branch again. **Rule for stacked PRs from here: retarget the child to `main` *before* merging the parent.** The child's own reviewed content was never at risk — only its PR record.

**Evidence:** a fresh instance scan passed against A on Sep 8. Nineteen historical Sep 5 bootstrap transactions were recovered as full RPC responses plus actual explorer screenshots, including A/B/C deployment, seeding and calibration. With the five unchanged setup/boundary records, the indexed W1 inventory contains 24 unique transactions. Late capture dates are explicit. No new transaction was submitted. See the [snapshot and recovery manifest](evidence/2026-09-08-w1-review/README.md).

**Task state:** 48 of 50 W1 tasks are Done on this review branch, including the architecture document merged in PR #53. `W1-D7-03`, `05`, `06` have concrete reports; the onboarding report explicitly does not claim unaided comprehension. `W1-D7-04` remains In progress for shared acceptance of the closeout in #44. ADR-005 and the W2–W4 carry-forward were already accepted in merged PR #58; temporary-entry auto-bump policy remains the separate W3 decision. `W1-D4-09` remains In progress through Sep 20. The scan milestone passed; W2 can start without treating those continuing items as finished.

**Review corrections:** aligned the inclusive TTL boundary in AGENTS/ONBOARDING, removed the obsolete W2 boundary experiment, reconciled setup/evidence descriptions, and clarified ADR-003: low TTL alone does not establish that an earlier transaction failed. Reconcile the known hash and validity bounds before constructing another transaction; uncertain outcomes remain submitted. Runtime/provider/timing and shared types are unchanged.

**Notion sync anomaly (2026-09-08):** all 50 W1 IDs were present and statuses matched before this closeout. Eleven historical Owner fields differed from BACKLOG: `W1-D4-00/04/04b/07/08/12/11/10/04c/05/06`. The repo assigns Fatih to ten and Shared to 04b; Notion had Agent, Shared or Rakha. Owner metadata was corrected to the formal backlog assignment while retaining historical executor notes. This repeated metadata drift shows that status-only validation is insufficient; compare IDs, status and owner at handoff boundaries. Final MCP read-back confirms all 50 W1 IDs, statuses and owners match. Project Brain now shows Sep 8/day 6, 24 days to deadline and 48/50 W1 tasks complete; Knowledge Base and Decisions link the review and recovered evidence.

**Validation:** final `pnpm check` passed conflict detection, typecheck (including negative type examples), lint, formatting and 70 offline tests. Verified all 19 recovered transaction bundles, 158 local documentation links and the new task references. Final publication review found [PR #56](https://github.com/Fatihmaull/evergreen/pull/56) registers the separate C spare-proof task. The earlier fallback reassignment was removed from this diff; the existing C row is retained and #56 is merged. Runtime/workflows/dependencies and original evidence match the baseline; .env content/permissions, stash and other prior branch heads are preserved.

**Coordination:** closeout commit `b490b0f` is pushed on the dedicated review branch. The [handoff comment on #44](https://github.com/Fatihmaull/evergreen/issues/44#issuecomment-5586317710) mentions @Fatihmaull, links the report and evidence, and requests architecture review plus the remaining shared decisions. The comment was read back. This was the initial WIP handoff. The [publication update](https://github.com/Fatihmaull/evergreen/issues/44#issuecomment-5586699923) now links #57 and records the #53/#56 merge order. Both comments were read back. The published review commit `105ccfb` passed [GitHub CI](https://github.com/Fatihmaull/evergreen/actions/runs/34238108025) and Pages checks. D7-03/04/05/06 plus Project Brain, Knowledge Base and Decisions carry the PR link; MCP read-back confirmed the links and retained statuses. #44 remains open for shared decisions; no merge was performed.

## Architecture publication

**2026-09-08 — architecture data-flow published (`W1-D6-02`):** owner Rakha, branch `docs/W1-D6-02-architecture-flow`, initially based on main `a7d500d` (PR #51), now synchronized with main `b0f0d0b` including merged PRs #52/#54/#55. [PR #53](https://github.com/Fatihmaull/evergreen/pull/53) publishes the reviewed documentation, with review requested from @Fatihmaull, and closes [#32](https://github.com/Fatihmaull/evergreen/issues/32) on merge. That issue's D6-03 mock RPC portion is already merged in #42. Repo and Notion matched before starting: D6-02 Pending; D6-03 and D6-04 Done. Changes are limited to ARCHITECTURE.md, this status entry and the D6-02 backlog row. Publication followed final local review and user authorization. The unused persistence artifact is now merged through [PR #52](https://github.com/Fatihmaull/evergreen/pull/52). Its source, dependency and evidence files match main; PR #53 still changes only the three documentation files.

**Outcome:** three Mermaid diagrams show dependencies, the actual instance scan and the planned engine flow. The document names the real shared-type fields and producer/consumer boundaries, a synthetic two-consumer/one-entry example, inclusive TTL semantics, optional rent, per-payer signer resolution, and simulated/submitted/succeeded/failed records. It records the accepted W3 Actions history / W4 Neon split and adoption prerequisites. Current limitations are explicit: scans read instances only; repeated input IDs remain repeated consumer references; unavailable TTL is skipped by the current CLI threshold helper. Broader discovery/consumer deduplication remain W2-D8-03/04, and future engine decisions must handle incomplete observations. No new product decision, runtime implementation or shared-type change is claimed.

**Initial validation:** `pnpm check` passed conflict detection, typecheck (including 17 negative type examples), lint, formatting and **63 offline tests** (34 workspace + 11 TTL + 9 scheduler + 9 email). That pre-sync count excluded the seven persistence tests subsequently merged in PR #52. All 22 document links were checked for valid local targets where applicable, and all 11 explicit task IDs resolve in BACKLOG. Final review parsed and rendered all three diagrams with Mermaid 11 in local Chromium and inspected their screenshots; rendering passed. **After integrating PR #52, a frozen-lockfile install and `pnpm check` passed all 70 offline tests** (34 workspace + 11 TTL + 9 scheduler + 9 email + 7 persistence), typecheck, lint, formatting and conflict detection. Runtime source, workflows, dependency files and original evidence match main; prior branch heads, stash and .env content/permissions are preserved. No new chain read/transaction, database run or email was needed: existing fixture-based tests and the merged scan proof cover the documented behavior.

**Mirror:** D6-02 is Done in both channels; its documented outcome and 63-test validation were read back by exact ID before publication. Publication sync records PR #53, the combined 70-test result and its pending review/merge state on the same row; the D6-04 merge outcome is mirrored as well. Earlier OAuth notes below are historical.

**Final review:** two diagram clarifications landed: unit tests enter through the mock reader without calling the network guard/SDK, and the engine resolves the public fee-paying account before envelope preparation/simulation, with signing gated by live opt-in. Existing shared types and code were rechecked; no blocking finding remains within this documentation scope. Temporary Mermaid rendering tools/screenshots are outside the repository; no dependency or runtime changes were added.

**Synchronization:** the earlier STATUS introduction conflict retained both task histories. The follow-up sync with #54/#55 merged cleanly, retaining the npm scope and ADR refinements from main. The architecture diagrams and shared-type mappings are unchanged; the PR diff remains three Markdown files.

**Next:** merged as [PR #53](https://github.com/Fatihmaull/evergreen/pull/53) on Sep 8; the conflict with main was resolved by keeping **both** the staged coordination table and the atomicity framing. No duplicate Issue was opened. The shared W1 review gate in #44 remains separate.

## Earlier session notes

### Sep 8 local synchronization and mirror notes — historical snapshot

The PR-closed and pending-sync statements in this dated record describe that earlier check; the current publication state is recorded above.

**2026-09-08 — W1 narrative mirror refreshed (`W1-D4-11`):** user confirmed Evergreen Tasks as the operational backlog in Notion and Task Tracker as a weekly narrative, refreshed at each week's closing review. All 50 W1 database IDs, owners and statuses matched the local canonical backlog. Updated the [Task Tracker W1 section](https://www.notion.so/3d2e2030b2ce81c48b03ebbe4f27e4b5), its snapshot summary and reading guidance via Notion MCP. Read-back confirms 50 unique task rows: 48 Done / 2 In progress, including **all 14 Rakha-owned tasks Done**. Recurring W1-D4-09 and shared closeout W1-D7-04 remain In progress; PR #57 is not represented as merged. Twelve missing rows were added, C's legacy alias was corrected to W1-D4-07, and formal owners were reconciled. Future-week sections are unchanged and explicitly labeled as unreviewed drafts. Database statuses were already correct and were not rewritten; no fresh drift measurement or Testnet transaction was performed.

**Mirror anomaly / workflow concern:** the manual W1 snapshot retained an obsolete C ID and owner assignments even after the database had been corrected. This is another manifestation of the recorded metadata drift: multiple manually maintained surfaces can preserve stale claims independently. The agreed boundary is now explicit in CONVENTIONS and the Notion page: operational database at session/merge boundaries, dated narrative snapshots at week gates, with presence/owner/status validation.

**2026-09-08 — local closeout synchronization (`W1-D7-04`):** the user requested codebase synchronization before discussing publication or changing Notion. Local main was fast-forwarded from `b0f0d0b` to `321656b`, including merged PRs [#56](https://github.com/Fatihmaull/evergreen/pull/56), [#53](https://github.com/Fatihmaull/evergreen/pull/53) and [#58](https://github.com/Fatihmaull/evergreen/pull/58). The existing `docs/W1-D7-03-week-one-review` branch is now integrated with that main. Both main and the combined closeout tree passed `pnpm check`: conflict detection, the 132-task ID check, typecheck, lint, formatting and all 70 offline tests, after resolving the sandbox's subprocess permission failure. Original evidence and all three architecture diagrams are unchanged; runtime code, workflows, tooling and dependency files match current main. No unresolved conflicts or missing local links in the review and architecture documents remain.

**GitHub publication state:** #53 merged at `59c3cf8`. #57 closed without a merge when its architecture base branch was deleted at 14:51:04 UTC; the closeout head `98e62e2` is still preserved locally and remotely. No human comment, inline review comment or formal review on #57 was returned by GitHub during this check. Its report and recovered evidence are not in main. Reopening/retargeting it, or publishing a replacement linked to it, remains a separate step; no remote write is part of this synchronization.

**Decisions and task state:** Fatih authored and merged #58, accepting ADR-005 and confirming the W2–W4 carry-forward. Temporary-entry near-deletion reporting belongs in W2; auto-bump policy remains W3-D15-02b. These decisions no longer await acceptance. This branch retains 48 Done / 2 In progress in W1: D7-03/05/06 reports are complete, D7-04 awaits review of the synchronized closeout, and recurring D4-09 continues through Sep 20. The integrated backlog has 132 tasks; W2 remains 23 Pending.

**Remaining Notion catch-up:** W1 Task Tracker is now refreshed as described above. Database outcome/publication notes remain pending for W1-D6-02 and W1-D7-03/04/05/06, alongside the accepted ADR-005/carry-forward knowledge notes and the Project Brain; these were outside the requested W1 Task Tracker correction. Also pending: the missing W3-D18-02c database row and the swapped W2-D13-02/03 database task descriptions. The W1 database statuses and owners already match the repo. These remaining discrepancies are recorded, not claimed corrected.


**W1-D6-04 decision is Done:** PR #48 accepts Actions + Node 24 and PostgreSQL on Neon, adopted in W4 after the Sep 20 proof. PR #49 resequences W3 history/coordination; PR #50 adds the downstream-sweep requirement. PR #51 subsequently corrected Stage 1 alerting deadlines and stale evidence task IDs. Local main was fast-forwarded to `a7d500d`, and PR #48/#49/#50/#51 are integrated into `chore/W1-D6-04-persistence-spike`. This supersedes the earlier plan to complete hosted validation before #32: no W1 hosted database is required, and D6-02 is now unblocked.

**Artifact publication:** per [the review on #30](https://github.com/Fatihmaull/evergreen/issues/30#issuecomment-5582108192), retain the original executable spike and evidence as an experiment unused by the engine/scheduler. The README and setup instructions now name its limits: pending work needs chain reconciliation; history currently accepts successful outcomes only. Original scripts and raw outputs are preserved. ADR-003 keeps the accepted runtime/provider/timing, clarifies the conditional Neon usage scenarios and row-claim pooling scope, and records the affected future task IDs. No hosted provisioning, engine implementation or live Stellar transaction is part of this publication. `pnpm check` passed all 70 offline tests plus conflict detection, typecheck (including 17 negative type examples), lint and formatting. Original source/dependency/evidence hashes and environment match the preservation snapshot. Published as [PR #52](https://github.com/Fatihmaull/evergreen/pull/52), with review requested from @Fatihmaull and closing link to #30. Publication commit `9390d72` contains the integrated artifact and passed [GitHub CI](https://github.com/Fatihmaull/evergreen/actions/runs/34212071469). Merge remains a separate review step.

**Mirror check:** D6-04 Done and D6-02 Pending agree with merged main. Repo-to-mirror catch-up created the missing W4-D26-05 row from its exact frozen backlog ID. **Sync anomaly (2026-09-08, W3-D16-03):** Notion retained an obsolete task title and Owner Shared while main assigns the current history task to F; corrected its title/owner and added the canonical scope, preserving the original review notes. Both future tasks remain Pending. D6-04 and Decisions were updated with PR #52 and the current accepted decision, then fetched again to verify the link, outcome and Done status. Both corrected future rows were read back by exact task ID; no future implementation is claimed.

**Next:** plan only D6-02's architecture data-flow work in #32. The mock RPC task D6-03 is already Done through PR #42; no duplicate harness work. Implementation of #32 has not started.

## Recent history — superseded states are dated below

**2026-09-08 — PR #45/#47 synchronization (`W1-D6-04`):** local `main` is now `1fc9f2d`; the persistence branch integrates both documentation PRs. The only conflict was the D6-04 backlog description: retained In progress, explicit ownership and the completed local checks. ADR-003 keeps Pages hosting separate and narrows the Workers unknown to deployment, cron, signing and D1, using the already recorded local import/XDR/Testnet read result. Actions + Node + PostgreSQL remains Proposed; hosted provider selection and validation remain open. No code, dependency or original evidence changes are part of this synchronization. `pnpm check` passed conflict detection, typecheck (including 17 negative type examples), lint, formatting and **70 offline tests**. The initial sandbox attempt could not spawn `git` (`EPERM`); rerunning with the required process permission passed. Source/evidence/dependency hashes, `.env` content/permissions and the stash match the pre-sync snapshot.

**Coordination published:** merge commit `edf99e5` is pushed on `chore/W1-D6-04-persistence-spike`. The user-authorized [follow-up on #30](https://github.com/Fatihmaull/evergreen/issues/30#issuecomment-5581340743) mentions @Fatihmaull, links the original evidence, and requests agreement on Actions + Node + PostgreSQL plus a Neon/Supabase preference. The proposal remains open; no provider has been selected or provisioned and no new PR was opened. At session start all four relevant Notion IDs (D5-01, D5-02, D6-02, D6-04) were present and matched repo statuses/owners. D6-04 stays In progress; D6-02 stays Pending. The user's sequence remains hosted validation and completion of #30 before planning #32. The W1 review must report any unfinished work and its explicit schedule impact; no completion date or W2 cut is claimed here. The GitHub comment was read back exactly. Notion MCP publication sync completed for the exact D6-04 task row and Decisions; both were fetched again and verified with the follow-up link, In progress status and open proposal.

**2026-09-08 — PR #42 synchronized (`W1-D6-04`):** local `main` was fast-forwarded to `c636cf7`; `chore/W1-D6-04-persistence-spike` now integrates [PR #42](https://github.com/Fatihmaull/evergreen/pull/42), including the CLI scan, core reader/TTL logic and offline mock RPC. The only merge conflict was in BACKLOG: retained D6-03 Done from main and D6-04 In progress from the active spike. Both the core SDK dependency and the spike's `pg` dependency are retained. Combined `pnpm check` passed conflict detection, typecheck (including 17 negative type examples), lint, formatting and **70 offline tests** (34 workspace + 11 TTL + 9 scheduler + 9 email + 7 persistence). The initial offline install lacked cached policy metadata; a normal frozen-lockfile install fetched it and passed without changing locked versions. CLI/core match merged main exactly; persistence scripts, original evidence, `.env` content/permissions, shared-types source, local checkpoints and stash are unchanged.

**Execution order confirmed by the user:** synchronize first, then settle the provider discussion and complete the hosted database test for #30; only afterward plan #32's remaining architecture documentation. The [Neon/Supabase comparison on #30](https://github.com/Fatihmaull/evergreen/issues/30#issuecomment-5579790710) has been posted with a tentative recommendation and the choice explicitly open. No reply was present at this sync check. No provider provisioned or new PR opened. D6-02 remains Pending; D6-03, D7-01, D7-02 and D7-07 are Done through PR #42.

**Mirror catch-up:** all six relevant IDs were present. Four Notion rows were behind merged main (D6-03, D7-01, D7-02, D7-07 still Pending); updated them to Done with the merged outcomes and PR link, then read back all six IDs/statuses. This was a missed mirror update, not unsupported completion. D6-04 stays In progress. D6-04's final synchronization outcome (70 offline tests, PR #42 integrated, hosted testing before planning #32) was mirrored via MCP and read back successfully.

**2026-09-08 — local persistence spike ready for review (`W1-D6-04`):** [Issue #30](https://github.com/Fatihmaull/evergreen/issues/30), owner Rakha, branch `chore/W1-D6-04-persistence-spike`. Eight PostgreSQL checks passed: one winner under two-process contention, independent entries, expired-claim takeover with generation checks, pending-state protection, rollback, idempotent completion/history, preserved payer/signer/fee data, and reads after client/process replacement. A separate stopped-database check refused work and exited nonzero. [Evidence and reproduction](evidence/2026-09-08-persistence-spike/README.md). Local Workers SDK 17.0.1 import/XDR and Testnet A reads also passed; no deployment, cron, signing or D1 proof is claimed.

**Proposal and remaining scope:** retain Actions + Node and use PostgreSQL; [ADR-003 amendment](adr/ADR-003-toolchain-hosting-persistence.md#2026-09-08--local-persistence-spike-proposal-for-review) is Proposed. The user requested **local-result review before choosing Neon or Supabase**. Hosted connection/permissions/pooling validation remains outstanding, so D6-04 stays `[~]` / In progress. No provider provisioned, new PR or Issue created, email sent, or Stellar transaction submitted. WIP branch visibility is separate from PR publication; the next checkpoint is local-result review. D6-02 remains Pending for later work via #32; D6-03 is now Done through PR #42.

**Validation:** `pnpm check` passed conflict detection, typecheck including 17 negative type examples, lint, formatting and **47 offline tests** (11 workspace + 11 TTL + 9 scheduler + 9 email + 7 persistence). The dedicated database's temporary schemas were verified removed, and its container/volume and local Workers server were cleaned up. Original `.env` content/permissions, RPC fixture, shared-types source, email evidence and stash match the preservation snapshot. Notion MCP boundary sync completed and read back: exact task ID D6-04 remains In progress with the local outcome and deferred provider decision; Decisions mirrors the ADR-003 proposal and evidence links.

**2026-09-08 — persistence spike started (`W1-D6-04`):** Rakha owns this task following [handoff #39](https://github.com/Fatihmaull/evergreen/issues/39#issuecomment-5579179171); primary branch `chore/W1-D6-04-persistence-spike`, based on main `dc0a1e0`, tracked by [Issue #30](https://github.com/Fatihmaull/evergreen/issues/30). All six D6 task IDs and statuses matched Notion before claiming. Scope: platform evaluation, a small PostgreSQL contention/recovery probe, recorded results and ADR-003; hosted provider awaits review. No real engine, shared-type changes or live Stellar transaction. D6-02/03 remain Pending. Earlier email/mirror recovery notes are preserved in a separate documentation commit.

**2026-09-08 — email follow-up published (`W1-D5-04`):** [PR #40](https://github.com/Fatihmaull/evergreen/pull/40) integrates the preserved probe, nine offline tests and original delivery evidence from `chore/W1-D5-04-email-follow-up`, based on main `cdbbb77`, with review requested from @Fatihmaull. [Issue #37](https://github.com/Fatihmaull/evergreen/issues/37#issuecomment-5573281589) accepts the implementation and delivery proof; [handoff #39](https://github.com/Fatihmaull/evergreen/issues/39) requests this follow-up. The old email branch at `470d41c` remains a checkpoint. PR #40 merged on 2026-09-08 as `61fd0da`, closing Issue #37. PR #41 then merged as `dc0a1e0`; CI passed for both merge commits. Local main was fast-forwarded to `dc0a1e0` during this check.

**Validation:** `pnpm check` passed conflict detection, typecheck (including all 17 shared-types negative examples), lint, formatting and **40 offline tests** (7 shared-types + 4 other workspace + 11 TTL + 9 scheduler + 9 email). The configured `pnpm email:smoke` preview returned `status: "dry-run"`, `submitted: false`, and redacted addresses at `2026-09-08T03:24:50.267Z`. The source and tests retain the accepted local implementation; current shared types, their compiler checks and all earlier suites remain intact. Original `send-result.json`, `.env` content/permissions, the RPC fixture, old branches and stash match the preservation snapshot. No new provider request, email, or Stellar transaction occurred during this follow-up.

**Mirror sync — caught up 2026-09-08 from Fatih's session.** `W1-D5-04` and `W1-D6-01/01b/01c` now carry their merge outcomes and PR links in Notion.

**OAuth recovery verified later on 2026-09-08:** Rakha reconnected Notion; this session successfully read and updated the mirror via MCP. All 50 W1 IDs are present in both channels, with no missing or extra row. `W1-D1-03` was the only status mismatch (repo Done / Notion Pending); the committed date-confirmation outcome from PR #38 is now mirrored as Done. The email and three shared-types rows, plus Decisions, were updated and fetched again. Fatih concurrently merged PR #40 and refreshed those merge outcomes through PR #41; the final check confirms the email row says merged and Issue #37 is closed. The earlier OAuth failure is resolved. The original failure note below is historical.

**Next work:** [handoff #43](https://github.com/Fatihmaull/evergreen/issues/43) confirms #30 persistence/locking remains Rakha's task. PR #42 completed the mock RPC; #32 now contains only D6-02 architecture documentation. Per the user's sequence, finish the hosted test and #30 before planning D6-02. ADR-005 remains Proposed; discuss any required shared-type change on #30 before changing the merged types. Shared W1 review follows in [#44](https://github.com/Fatihmaull/evergreen/issues/44).

**Mirror sync was pending (2026-09-08):** Notion MCP rejected OAuth refresh with `invalid_grant` / grant revoked, confirmed again during publication. Pending: `W1-D5-04` follow-up completion and PR #40 link plus merge outcomes for `W1-D6-01`, `01b`, `01c` (PR #36 merged, Issue #29 closed; ADR-005 remains Proposed). Repo work continues; reconnect Notion before retrying the mirror. The existing Done email row reflects the accepted local delivery proof; the finished follow-up is published for review in PR #40. No email merge into main is claimed.

**2026-09-07 — shared types published for review:** [PR #36](https://github.com/Fatihmaull/evergreen/pull/36) publishes `W1-D6-01`, `01b`, `01c` from `feat/W1-D6-01-shared-types`, with review requested from @Fatihmaull. It merged as `41b91d3` on 2026-09-07, closing [Issue #29](https://github.com/Fatihmaull/evergreen/issues/29). The reviewed code is `c1c60ec`; its GitHub CI passed. ADR-005 remains Proposed. [Issue #37](https://github.com/Fatihmaull/evergreen/issues/37) records the completed local email proof and differences from merged PR #35 for validation; the email branch is still held, with no email PR or branch push. Publication sync completed via Notion MCP: the three shared-types rows link PR #36, the held email row links Issue #37, and Decisions records both publication outcomes. Task IDs, statuses and decision text were read back and verified.

**2026-09-07 — shared types final review complete (`W1-D6-01`, `01b`):** corrected a record-shape gap: failures before signer resolution and simulations no longer require an unavailable signer identity. Submitted/succeeded records still require it. The regression examples failed compilation before the correction and pass afterward. Negative examples independently reject a simulated hash, simulated after-state and missing signer on submitted/succeeded records. Repo and Notion matched at review start; both reopened tasks are complete locally again. TTL semantics (`01c`) are unchanged. No remaining blocking finding within this type-only scope. No publication in this review.

**2026-09-07 — shared types complete locally (`W1-D6-01`, `01b`, `01c`):** implemented on `feat/W1-D6-01-shared-types` from `main` `c592d2e`, tracked by [Issue #29](https://github.com/Fatihmaull/evergreen/issues/29). All nine shared types are exported with ledger-key scan/rent maps, explicit TTL availability and lifecycle, payer/signer separation, and bump outcome variants. The JSON config example is checked against typed usage and explicitly selects dry-run. No runtime SDK dependency was added. [ADR-005](adr/ADR-005-shared-domain-types.md) records representation choices as Proposed for review.

**Acceptance answer — can this shape represent one ledger entry serving N contracts, exactly once? Yes.** `ScanResult.entries` maps one canonical ledger key to one `LedgerEntryTTL`, whose `contracts` lists all known input consumers. The synthetic two-consumer example has exactly one code entry and one rent amount; JSON round-trip retains an integer stroop amount above the safe JavaScript number range. This validates representability, not a production deduplication algorithm or real cross-contract RPC discovery. Producers still enforce canonical keys, reference integrity and arithmetic consistency.

**Validation:** final `pnpm check` passed conflict-marker detection, typecheck (including the new test tsconfig), lint, formatting and all **31 tests** (7 shared-types + 4 other workspace + 11 TTL + 9 scheduler). The unmodified recorded Testnet A fixture fits all four entry kinds; synthetic cases cover shared consumers, unavailable TTL, multiple payers and outcome variants. Seventeen negative type examples are compiler-checked; the simulation/hash check now isolates that restriction from the separate after-state restriction. No live RPC read, signing, transaction submission or email was needed for this type-only task. Full data flow (`W1-D6-02`), mock RPC (`03`) and persistence (`04`) remain Pending. PR #36 merged and Issue #29 is closed; ADR-005 still awaits acceptance. Notion final-review sync completed via MCP: `W1-D6-01`, `01b`, `01c` are Done with the updated outcomes, and ADR-005 records the review correction. Read-back confirms all three IDs and the decision text; D6-02/03/04 remain Pending. The proposal remains Proposed for human review. Local `.env` content/permissions, the recorded fixture, held email branch and existing stash match the preservation snapshot; the reviewed 15-file scope contains no configured credentials or secret-pattern matches.

**Email hold history (superseded by the 2026-09-08 follow-up above):** the completed local `W1-D5-04` proof and integration are preserved on `chore/W1-D5-04-email-smoke` at `470d41c` (implementation `699a699`). The email code/evidence from that branch is not included here. Earlier preparation notes below describe main before that local completion. Issue #37 now records the overlap for validation; no email code or evidence files were published, and no additional email was sent.

**2026-09-07 — `W1-D5-03` runtime proof complete:** PR #24 is merged on `main`. Manual run [34110254224](https://github.com/Fatihmaull/evergreen/actions/runs/34110254224) and genuine `schedule` run [34111732199](https://github.com/Fatihmaull/evergreen/actions/runs/34111732199) both succeeded on `5509c44`. Node 24.20.0 / SDK 17.0.1 read A's Testnet instance, with **162,169** and **161,964 ledgers** remaining respectively. Both events and run IDs match the structured output; full logs and GitHub metadata are saved in the [runtime evidence](evidence/2026-09-07-scheduler-runs/README.md) on branch `chore/W1-D5-03-scheduler-evidence`. `pnpm check` passes all 25 tests. Task **Done**; evidence is published for review in [PR #27](https://github.com/Fatihmaull/evergreen/pull/27), with review requested from @Fatihmaull. [Issue #23](https://github.com/Fatihmaull/evergreen/issues/23) remains **open** until merge. No implementation/workflow edit, signing key, or transaction was needed. A single scheduled read proves automatic invocation, not a cadence guarantee or unattended bump. Notion publication sync completed via MCP: both exact task IDs are Done with PR/Issue links; the Decisions page links the published evidence. All updates were fetched again and verified.

**2026-09-07 — `W1-D5-03a` correction complete:** removed the conflict markers and redundant dated paths in `.prettierignore`, retaining the effective `docs/evidence/` exclusion. All 13 scheduler evidence files remain excluded from formatting; scheduler source remains checked. `pnpm check` passes all 25 tests. Tracked in [Issue #26](https://github.com/Fatihmaull/evergreen/issues/26), as a separate commit in [PR #27](https://github.com/Fatihmaull/evergreen/pull/27). The issue remains open until merge; Notion task is Done with the PR link, fetched and verified via MCP.

**2026-09-05 — Testnet environment setup:** local tooling, environment configuration, and account funding are verified. The setup changes are prepared for review; no engine scheduler is running.

**Merged 2026-09-07:** [PR #20](https://github.com/Fatihmaull/evergreen/pull/20) (setup, closing [#19](https://github.com/Fatihmaull/evergreen/issues/19)) and [PR #22](https://github.com/Fatihmaull/evergreen/pull/22) (TTL boundary, closing [#21](https://github.com/Fatihmaull/evergreen/issues/21)). Second-machine/account confirmation remains open.

| Task | Current result |
|---|---|
| `W1-D4-01` · in progress | Node 24.13.0, pnpm 11.25.0, CLI 28.0.0, Rust 1.98.1 + Wasm target verified locally. The rebuilt Wasm matches the deployed fixture. Current tooling confirmation on the second machine remains pending. |
| `W1-D4-02` · in progress | Developer account funded through Friendbot; separate bot account funded with 20 XLM Testnet. Keys remain in ignored local `.env`. The second developer's everyday account designation remains pending. |
| `W1-D4-03` · done locally | Testnet endpoint/passphrase configured and checked; developer and bot key placeholders documented. |
| `W1-D4-14` · done locally | ESLint and Prettier ignore generated Rust output; repository checks pass with build artifacts present. |
| `W1-D4-13` · **done** | **Boundary confirmed:** entry present at ledger **4,529,810** (remaining 0), absent at **4,529,811** (remaining −1). 412 raw responses, offline replay, 11 verifier tests. Confirms the documented inclusive boundary and the `remainingLedgers == 0` trap. |

**Validation:** `pnpm check` passes typecheck, lint, formatting, and the 5 existing placeholder tests. Earlier setup verification passed 3 Rust fixture tests and reproduced Wasm hash `c7e55f0a…bce98bfb`. CLI `ping --send=no` against guinea-pig A returned `"guinea_pig"`.

**Evidence:** two account-funding transactions have full unedited JSON RPC responses and explorer screenshots in [EVIDENCE.md](EVIDENCE.md). The developer and bot public keys are documented in [SETUP.md](SETUP.md).

**Notion:** `W1-D4-13` synced by Rakha via MCP with PR/Issue links, and the Knowledge Base records the verifier. Remaining rows reconciled on merge 2026-09-07.

**2026-09-06 — `W1-D4-13` published for review:** [PR #22](https://github.com/Fatihmaull/evergreen/pull/22) closes [Issue #21](https://github.com/Fatihmaull/evergreen/issues/21). The exact boundary remains confirmed by 412 raw responses. The verifier rejects malformed, unrelated, and duplicate entries; two regression tests failed before the fix and pass after it. `pnpm check` passes typecheck, lint, formatting, 5 existing placeholder tests, and all 11 verifier tests. The PR uses `chore/W1-D4-13-ttl-boundary`, based on `main`, and requests review from @Fatihmaull. Setup PR #20 is unchanged. Notion publication sync completed via MCP: the exact task ID is `Done` with PR/Issue links, and the Knowledge Base links the published evidence and records the 11-test verifier. Both updates were independently fetched and verified.

**Scheduler preparation history:** [PR #24](https://github.com/Fatihmaull/evergreen/pull/24) was published on 2026-09-06 and merged on 2026-09-07. It added the read-only SDK probe, manual/15-minute workflow, and nine offline regression tests. The original [local runtime record](evidence/2026-09-06-scheduler-smoke/README.md) remains preserved. The merged test command retains both TTL and scheduler suites (25 total tests). Current GitHub runtime proof is recorded above.

| Workstream | State | Owner | Task |
|---|---|---|---|
| Product, repo and tooling | Done | F/R/S | W1-D1/02/03; both-machine setup confirmed |
| Stellar foundation | Done; drift continues | F/R | A/B/C, permissionless proof, inclusive boundary; D4-09 through Sep 20 |
| Services and accounts | Done | F/R | npm namespace, Pages placeholder, Actions schedule, email delivery |
| Types, mock and persistence decision | Done | R/F | Shared types/mock merged; unused persistence spike merged #52; Neon adoption deferred to W4 |
| Architecture | Done | R | `W1-D6-02` merged in #53 (`59c3cf8`); broader discovery remains W2-D8-03/04 |
| W1 closeout | Done | R/F | `W1-D7-03/04/05/06` merged in #57 (`88372ec`); merging it *is* the shared acceptance |
| CLI | Initial instance scan complete | F | W1-D7-01/02/07 merged; four-entry coverage in review, PR #60 |
| Engine and dashboard | Future implementation | R/F | Stage 1 engine W3; functional dashboard W4 |
| W1 review and evidence | Reports complete; shared review open | S | 24 indexed txs and fresh scan; D7-04/#44 remains In progress |

## Blocked

*(nothing blocked)*

> Format when something blocks: `**[TASK-ID]** what's blocked · what was tried · what would unblock it · since when`. A blocker sitting here for more than a day gets escalated between Fatih and Rakha directly, not left in the doc.

## Decisions made

| ID | Decision | Date |
|---|---|---|
| ADR-001 | Auto-bump engine runs as a scheduled serverless job (5–15 min), not an always-on service | 2026-09-04 |
| ADR-002 | Policy signer via `stellar/passkey-kit` (Ed25519 + policy scoping); OpenZeppelin as fallback; custom signer contract out of scope | 2026-09-04 |
| **ADR-002 amendment** | **`extendTTL` is permissionless — the policy signer is not what makes Evergreen non-custodial. Week 3 splits: Stage 1 (plain funded account, critical path) / Stage 2 (policy signer, off critical path, still SOW-committed).** | **2026-09-04** |
| ADR-003 (part 1) | Toolchain: Node 24, pnpm workspaces, TypeScript strict, ESLint + Prettier, **Vitest** over Jest | 2026-09-04 |
| ADR-003 (scheduler) | GitHub Actions + Node 24 chosen; local, manual GitHub, and genuine scheduled reads verified. Hosting (D5-02) and atomicity (D6-04) remain open. | 2026-09-07 |
| **ADR-004** | **The user always pays their own extend fees. Apex never subsidises rent, in any phase.** | **2026-09-04** |
| — | Dashboard: **public read-only P0** (scan any contract, no wallet), wallet-connect + user-signed extend **P1** | 2026-09-04 *Keputusan lama, diganti oleh #364 (2026-10-22)* |
| — | Alerting: email in v1, behind a `NotificationChannel` interface so Telegram/webhook are drop-in for SOW 2 | 2026-09-04 |
| — | Official sprint window: 2026-09-03 → 2026-10-02 (supersedes the SOW's suggested 2026-08-17 start) | 2026-09-04 |
| — | **Commits carry no AI attribution.** The contributor list reflects the two people on the team. Enforced in committed `.claude/settings.json` (`attribution`), documented in CONVENTIONS. Existing commits keep their trailer — not worth a force-push. | 2026-09-05 |

## Scope changes from the original plan

All dated 2026-09-04, from the Phase 0 alignment pass. Every one has a reason; none were silent.

| # | Change | Why |
|---|---|---|
| 1 | **`extendTTL` confirmed permissionless** (Stellar state-archival docs: *"There is no access control for TTL extension operations"*). Empirical check queued at `W1-D4-06`. *(2026-10-15, `PH2-E0-03`: that quote could not be found in Stellar's docs. The property rests on the `W1-D4-06` measurement, not the quote.)* | The plan assumed the engine needed authority over user contracts. It does not. This reshaped Week 3, the payment model, and the dashboard. |
| 2 | **Week 3 split into Stage 1 / Stage 2.** Core loop proven with a plain funded account first; policy signer added after. | The never-cut unattended-bump proof moves ~5 days earlier and stops depending on an unverified third-party library. The old ADR-002 fallback (25–40h of Rust starting Sep 19 against a Sep 22 proof) never closed arithmetically; now it doesn't have to. |
| 3 | **Policy signer restated, not dropped.** SOW-committed; purpose is protecting the *self-hosting user's* hot key, not earning non-custodiality. | The SOW names it in Deliverable 2's description and evidence list. Resequencing is not dropping — Fatih raises the change with Kenny in W1, not at review. |
| 4 | **ADR-004 written: the user always pays.** Three mechanisms (dashboard signature / self-hosted engine / future hosted prepay), one invariant. Apex never subsidises. | Subsidy is unbounded cost and the hosted-billing non-goal in disguise. Now a hard rule in `AGENTS.md`. |
| 5 | **Data model must not foreclose multi-tenancy.** `BumpRecord.payer` distinct from contract; config N contracts × M payers; `Signer` an interface resolved per payer. | A single public engine is the SOW 2 direction. Cheap to preserve on Day 6, expensive to retrofit in Week 3. Design for it; do not build it. |
| 6 | **Dashboard split P0/P1 and the write path added.** P0 public read-only incl. **scan any contract**; P1 wallet-connect + user-signed extend. Overturns ARCHITECTURE's "no write path". | Scanning is a permissionless read, so serving strangers costs ~nothing and makes the instance a real utility. Wallet-connect became necessary for user-signed extends, but stays P1 because Week 4 cannot absorb it. Constraint held: the read-only layer must ship complete on its own. *Keputusan lama, diganti oleh #364 (2026-10-22)* |
| 7 | **Wallet spike pulled forward to `W2-D13-02`**, displacing batch scan (already cut-order #1). | Fatih's day, and the tx-building machinery from `W2-D11` is hot. `W2-D11` is Rakha's day, already 4 tasks, and carries the first required SOW evidence — crowding it risked evidence for convenience. |
| 8 | **Second guinea-pig (B) deployed `W1-D4-04c`**, kept deliberately out of the engine config. | The natural-decay proof needs weeks of aging. Deploying it in Week 3 would be too late. If the engine ever sees it, it will bump it and destroy the evidence. |
| 9 | **TTL floors measured at `W1-D4-04b`.** | Thresholds must be set against real numbers, and the floors decide whether the natural-decay proof is achievable in-sprint at all. |
| 10 | **Evidence rows now require three artifacts** — hash + full JSON + explorer screenshot — plus a `signer` column. | A testnet reset before review makes every explorer link dead. A hash pointing at a chain that no longer exists proves nothing. |
| 11 | **Replanned against 24 effective days** with an explicit 6-day slack ledger; D-numbers frozen as sequence positions with slippable planned dates. | The old plan assigned work to all 30 days including every weekend. Consuming slack is now a visible, logged event rather than silent drift. |
| 12 | **Week 4 reallocated:** `evergreen-check` Action, npm publish, and engine/Action docs move from Fatih to Rakha. | Week 4 was full before the write path was added and nearly all of it was Fatih's. The Week 3 rescope frees Rakha ~Sep 19. **Dependency: if Stage 2 runs long, these come back to Fatih — that is the first sign Week 4 is in trouble.** |
| 13 | **Rent model reads fee parameters from the network** rather than constants validated once. | A constant validated in Week 2 is quietly wrong by Week 4 after any protocol or network movement, and the cost estimate is the CLI's headline feature. |
| 15 | **`W1-D4-00` added: guinea-pig contract source.** Assigned to Fatih, not Rakha. | Work discovered mid-week (hard rule 8): `W1-D4-04` said "deploy a guinea-pig contract" but no contract source existed, and `deploy-guinea-pig.sh` was a stub. Rakha's D4 was already five tasks; writing the boilerplate for him means his day starts on the TTL floors and the permissionless check. |
| 16 | **History rewritten on `main` 2026-09-05.** `c8aea7b "test: protection probe"` removed. | An empty commit created while testing branch protection by actually pushing — before `enforce_admins` was on, admin bypass let it through silently. Removed while the window was cheap: zero clones, one contributor. See the note below. |
| 14 | Root `Evergreen-PRD.md` deleted (byte-identical duplicate of `docs/PRD.md`); bootstrap prompt archived to `docs/archive/BOOTSTRAP-PROMPT.md` with a not-a-source-of-truth header. | A duplicate drifts on first edit. The bootstrap prompt predates the permissionless finding and must never be read as authoritative. |

## `W1-D4-13` — exact boundary observed

The 2026-09-06 temporary entry was present at its final live ledger **4,529,810** (remaining 0) and absent at **4,529,811** (remaining -1). The 412 raw RPC responses confirm the inclusive boundary, consistent with the documented semantics. The [evidence record](evidence/2026-09-06-ttl-boundary/README.md) includes the seed transaction JSON and explorer screenshot. The earlier 189 samples remain unchanged and inconclusive.

The configured minimum is **720 ledgers**; **688** was remaining TTL at an earlier sample. This finding informs `W2-D8-01`. It is a temporary-entry expiry observation; the unattended-bump deliverable remains pending. B/C instance entries and their shared code are unchanged before/after this experiment. No new network transaction was needed during publication review.


## ⚠️ `W1-D6` (Tue Sep 8) matters more than its position suggests

`shared-types` was scoped on Sep 4 and has accumulated three findings since, with no change to its estimate:

1. **`Signer` as an interface** — Stage 1 and Stage 2 drop-in (ADR-002 amendment).
2. **`payer` distinct from contract, config as N contracts × M payers** — keeps the hosted direction open (ADR-004).
3. **`ScanResult` keyed by ledger key, carrying which contracts each entry serves** — the shared-`ContractCode` finding.

Naming the growth because the cost curve is steep: **an hour on Tue Sep 8, a simultaneous refactor across CLI, engine and dashboard in Week 3.**

**The third is a shape inversion, and it is the one to get right.** The instinctive model is contract-centric — a contract with its entries hanging off it — and that shape *structurally cannot* represent one entry serving twelve contracts without duplicating it. Which is exactly the bug we found on Sep 5.

The primary collection must be keyed by ledger key, with the contracts it serves as a property of the entry. Contracts are the input to a scan and a back-reference on the output.

> **Acceptance check, to be answered explicitly here before `W1-D6-01` is marked done:**
> *Can this shape represent one ledger entry serving N contracts, exactly once?*

Get it wrong and the rent double-count, the severity error, and the dedupe bug are all inherited downstream — then found and fixed separately, late.

## 📉 The `W1-D5` hosting decision (Mon Sep 7) is lower-stakes than when it was written

`W3-D18-00` gives us the real engine code running on a GitHub Actions cron. That is not only a fallback for the Sep 19 gate — it is a **proven floor**. Actions cron plus a hosted database is a viable production answer, not an emergency one.

So it has to be *reasonable*, not *right*. SDK runtime compatibility stays the first filter — a platform the SDK cannot run on fails before cost or ergonomics matter — but it is **timeboxed to one afternoon**. If Cloudflare's `nodejs_compat` story for the Stellar SDK is not settled by then, that ambiguity *is* the answer for a 24-day sprint: take Railway for the plain Node runtime, or defer and let the Actions runner carry it.

## 🔎 Week 1's most consequential finding: contracts share code entries

**Contracts deployed from identical Wasm share a single `ContractCode` ledger entry.** Found while staggering guinea-pigs B and C, which turned out to share one.

**Why it is a product finding, not a fixture detail.** Deploying N contracts from one Wasm is the factory pattern — per-user vaults, per-pair pools, per-market instances. One entry expires and every instance breaks simultaneously, while a naive per-contract scan reports each as healthy right up to the moment they all die together. That is the worst possible shape for a monitoring tool: confidently green immediately before a total outage. We found it because two test contracts happened to share a Wasm; a user finds it in production.

**Four requirements now tracked, not one footnote:**

| Requirement | Where |
|---|---|
| Dedupe by ledger key; `ScanResult` carries which contracts each entry serves | `W2-D8-04` |
| Rent summed per unique key — a per-contract sum charges a factory deployment N times | `W2-D9-01` |
| Severity weighted by blast radius — a shared entry at 3 days is N contracts at 3 days | `W2-D10-01` |
| Sharing visible in CLI output and dashboard, not just optimizer advice | `W2-D10-01`, `W4-D23-01` |

Plus **within-run** idempotency as its own task (`W3-D16-02b`) — distinct from the across-run overlapping-scheduler case and not covered by it.

**Positioning is being measured, not assumed** (`F-01`, a *floating* task — no day, nothing depends on it): how often do deployed testnet contracts actually share code entries? Common → headline capability and it leads the demo video. Rare → correctness requirement and a footnote. Never done → the demo leads with something else, which is fine.

## 🔄 Dual-channel sync — live from 2026-09-05

Evergreen is now tracked in two places. **The repo is canonical; Notion is a mirror.** Truth flows repo → Notion, never the reverse. Only agents write to Notion — Fatih and Rakha read it, so any disagreement is an agent error, never a human update to respect.

Workflow is in `AGENTS.md` § Dual-channel sync; the status vocabulary is in `docs/CONVENTIONS.md`. Sync happens at boundaries only — session start, session end, PR merge — never per commit.

**The board is agent-write / human-read.** Fatih has posted that rule at the top of the Project Brain page, addressed to both humans by name: ticking a box there will be silently reverted, task state changes go through the repo, and prose in the Knowledge Base and Decisions pages is theirs to write freely — nothing syncs over that. Noted here because the rule only holds while it is visible *where a person is standing when they are tempted*, and `AGENTS.md` is read by agents, not by Rakha.

### Sync anomaly log

Discrepancies in **either** direction get logged here with date and task ID. **Two in one week means the workflow itself is suspect** — we are now at three, one authored by each session and one by the repo session on Sep 10.

> **Why the presence diff exists, with a real catch attached.** `AGENTS.md` § A step 2 says to *"diff on presence, not only on status"*. On 2026-09-10 that rule caught `W1-D7-08`, and **a status-only check would have reported green** — all 50 rows present in both channels agreed on status and owner. The divergence was not a wrong row; it was a missing one, and a status comparison can only compare rows that exist on both sides. *Cited here rather than left as a rationale, because a rule with a catch attached survives review in a way a rule with an argument does not.*

| Date | Task | What | Resolution |
|---|---|---|---|
| 2026-09-10 | 15 rows, incl. `W3-D15-03`, `W3-D18-02a`, `W3-D18-02c` | 🔴 **Fifth anomaly — the mirror was systematically losing CREATED-but-untouched tasks.** § D said *set Status on every task you touched*; creating a task and touching one are different events, and only the second triggered a write. A task added on a day nobody worked it never reached Notion — and was then invisible to every status, owner and title check forever, because all three can only compare rows present on both sides. Three separate discoveries, one mechanism: `W1-D7-08`, `W4-D24-04`, then twelve more. The three older ones were orphaned by the Week 3 restructure — **the same incident that produced the title divergences and the retired ~~W3-D18-02~~, now with three distinct symptoms.** Two further rows (`W3-D18-02d`, and `W3-D21-01d/e` earlier) were invisible to the task-ID checker as well, because its suffix pattern was `[0-9a-c]`. | All 15 created. **Four-field read-back: 145 repo IDs, 145 Notion live rows, zero missing, zero phantoms beyond the two awaiting manual deletion, zero status or owner disagreements.** Also corrected 10 status/owner rows found by that read-back — 8 W3 owners were still wrong after the titles were fixed, because an owner-only divergence passes a title check exactly as a title-only divergence passed the owner check. `AGENTS.md` § D now requires creating a row for every ID *added*, and running the presence diff across **all** rows at every session end. |
| 2026-09-10 | `W2-D13-02/03`, all of W3, part of W4 | 🔴 **Fourth anomaly, and a divergence class nothing was checking: the TITLE.** A row can carry the right ID, right status and right owner while describing different work — and that reads green on every check we have. Worse than the other three, because ID/status/owner drift makes something look *wrong*, while a wrong title makes it look *right* pointing at the wrong task. Found because Fatih read `W2-D13-02` from Notion and instructed a cut of the batch scan; the repo has `-02` as the wallet-connect spike. **22 title divergences and 3 phantom rows across 115 rows.** Root cause is not one build error: the Week 3 two-stage restructure **repurposed IDs in the repo** — the incident that produced six wrong `EVIDENCE.md` rows and the retire-never-repurpose rule — and the repo was corrected while **the mirror never was**. `W2-D13-02/03` is separate and was a build-time swap. | `W2-D13-02/03` corrected and read back. **W3/W4 held for Fatih's decision** — 22 rewrites plus 3 phantoms, one of which (~~W3-D18-02~~) is a *formally retired* ID still live in Notion, so whether phantoms are deleted or marked Dropped is a real choice. Title comparison is now part of the mirror diff. |
| 2026-09-10 | `W1-D7-08` | **Repo ahead of Notion — a missed write, and the third anomaly this week.** The task was added to `BACKLOG.md` on Sep 9 as unplanned corrective work and the mirror row was never created. Repo 51 W1 rows, Notion 50. **A status-only check would have read green:** every one of the 50 shared rows agreed on status *and* owner, so nothing was wrong with any row that existed — the divergence was a row that did not. | Row created and **read back**: Notion now returns 51 W1 rows, 50 Done, 1 In progress, matching the repo on ID, status and owner with zero phantoms. Authored by the repo session, recorded rather than backfilled silently. |
| 2026-09-05 | ~~W1-D4-04d~~ → `W1-D4-07` | **ID divergence, not a false claim.** Notion had guinea-pig C as ~~W1-D4-04d~~ (following the 04b/04c pattern); the repo calls it `W1-D4-07`. Same work, genuinely done, two identifiers. | Notion renamed to `W1-D4-07`. Repo canonical. **This is the more dangerous failure than a wrong status** — the ID is the join key, so a divergent ID silently breaks every future sync on that row rather than showing up as a visible mismatch. |
| 2026-09-05 | `W1-D4-09` | Notion "In progress", repo `[ ]`. | **The repo was wrong, not Notion.** The drift check has started and runs until Sep 20. Repo corrected to `[~]`, and `CONVENTIONS` now states that recurring work is `[~]`. *Repo-canonical means the repo is where truth is authored — not that it is always right. When the mirror reveals a repo error, fix the repo, then sync.* |

### The workflow's first catch — the other side of the cost ledger

`W1-D4-10` shipped in PR #7's title and commit subject but had **no checkbox row in `BACKLOG.md`** — only prose mentions. A task ID used in shipped work with nothing registered against it: a quiet violation of hard rule 8, committed by the agent that wrote the rule down.

**It was found only because Notion had no row to match.** No amount of reading `BACKLOG.md` would have surfaced it, because the file was internally consistent — the gap was invisible from inside. That is precisely the one job a second surface exists to do: catch what a single source cannot see about itself.

Recorded here deliberately alongside the cost. The sync runs **~3–4 minutes per session** of wall clock, plus roughly **35k tokens** of Notion tool schemas loaded per session — a context cost, not a time cost, and the one more likely to bite. On day one it returned one repo defect, one ID divergence, and one repo error the mirror was right about. Both sides of that ledger get reported at the `W1-D7-05` gate, not just the pleasant one.

## ✅ W1-D4 is complete — reproducibility proven, not asserted

`W1-D4-01/02` closed 2026-09-07. Every Day-4 task is now done.

**The evidence that matters is the hash, not the version strings.** `stellar contract build` produced Wasm `c7e55f0ad89efb0600bc15048b155099fa4d97cee16466fa1244b3dcbce98bfb` on **both** machines — byte-identical to the deployed guinea-pig. Matching `--version` output only suggests reproducibility; a matching hash demonstrates it.

Node differs by patch (Rakha 24.13.0, Fatih 24.20.0) and that is deliberate: `.nvmrc` pins the major, and pinning a patch buys churn rather than safety. If a patch ever *does* change build output, the hash comparison is what catches it — which is the argument for comparing hashes in the first place.

Fatih's everyday account `fatih-dev` — `GA66NAB6SLNZY737IXYHSZCO53EX5R3INKGJW34VRH3RNLAVIA456TJW` — is funded and verified live on Horizon. Secrets stay in each machine's `~/.config/stellar/` and have never entered the repo.

## ✅ ADR-005 accepted · `W1-D6-02` merged · W2–W4 carry-forward confirmed

**W1 is 45/50 done.** Only the review-gate tasks remain, and Rakha has them drafted.

### ADR-005 — accepted, with what was actually endorsed

Three things carried it, recorded in the ADR so a future reader does not re-derive them:

- **Money as integer decimal text.** Stroop values above `Number.MAX_SAFE_INTEGER` round *silently* as JSON numbers, and a rent estimate that is quietly wrong is worse than one that fails. The cost — consumers must convert before arithmetic — is the right trade: an explicit conversion is visible, a silent rounding is not.
- **Explicit variants over sentinels.** `known`/`unavailable`, `simulated`/`submitted`/`succeeded`/`failed`. This is what keeps "no TTL" structurally distinct from "expiring now" — they collapse into `0` under any nullable-number model, and that collapse is the exact bug class this project keeps finding.
- **The signer seam is explicitly NOT a security boundary.** A seam described as security but not enforced as security is worse than no seam, because it invites trust it cannot carry.

Its **downstream sweep** says plainly that this decision changed no dependency — stated rather than left blank, because an unconsidered sweep and an empty one look identical.

### Carry-forward — the temporary-entry question was entangled, so it is split

`W3-D15-02b` **stays in Week 3** rather than being settled early. But two decisions were riding on one ID:

- **Reporting** a temporary entry near deletion is a **W2** concern and is **not open**. Deletion is unrecoverable, so imminent deletion is high severity **whether or not we ever auto-bump.** W2 must not wait on this.
- **Auto-bumping** one is genuinely open and stays in W3, because the threshold work is what makes the trade concrete.

Nothing in W2 depends on the second, which is why settling it early buys nothing — and separating them is what stops W2 stalling on a decision it does not need.

### The two dates that matter now

Both before **Fri Sep 18**, and both exist because a silent skip is the dominant failure mode:
- **`W2-D10-04`** — the run exits non-zero when it sees an entry below threshold and did not bump it.
- **`W3-D17-05`** — Stage 1 failure modes (RPC timeout, insufficient balance, missed run) each alert rather than failing silently.

## 🔍 `pnpm check:task-ids` — the ID checker is now mechanical, and found four more

Rakha's W1 closeout noted that guinea-pig C's evidence row pointed at *"an unregistered alias."* He was right: **`W3-D18-02c` existed in `EVIDENCE.md` and had no task behind it** — I invented it when adding C's row.

**My earlier ad-hoc check missed it because it only matched backtick-delimited IDs, and this one was bold.** Same defect class as the case-sensitive duplication checker: the verification tool failing in the safe-looking direction. So it is a real script now, matching any delimiter, wired into `pnpm check` and CI.

It found three more beyond C's:

| ID | Where | Cause |
|---|---|---|
| ~~W3-D18-02~~ | `ARCHITECTURE`, `CONVENTIONS`, `ADR-001` | Another Week 3 renumbering casualty — the double-bump promise is `W3-D16-02` |
| ~~W2-D12-02b~~ | `PRD` | Renamed to `F-01` when floated; I fixed `STATUS` and missed `PRD` |
| `W3-D18-02c` | `EVIDENCE` | Now **registered as a real task** — C's spare proof is real work |

### It caught me on its own PR, twice over

CI failed on the very PR that added this check — and the reason is worth recording twice.

**First:** the STATUS table above quotes the retired IDs while explaining them. To the checker that is indistinguishable from a live reference. Fixed with a marker convention: **strikethrough means "retired, quoted deliberately"** — semantically exact, readable to humans, and documented in `CONVENTIONS` with the warning that using it on a *live* reference converts a caught bug into a hidden one.

**Second, and worse:** I had been verifying with `pnpm check && echo PASS`. **On failure that prints nothing**, and I read the silence as noise rather than as failure. I was also on `main` rather than the branch, so what I did check was the wrong tree. CI caught both.

`cmd; echo "exit=$?"` is now the recorded idiom — a number is always printed, so there is no silent case. **Fifth member of the reported-vs-actual family, and this one was my own verification lying to me.**

### What it catches, and what it deliberately cannot

✅ **Dangling** — an ID referenced but not registered.
❌ **Repurposed** — an ID that exists but now means something *else*.

The second is the more dangerous one and **nothing cheap detects it**, which is exactly why `CONVENTIONS` says retire an ID rather than repurpose it, and why the ADR template demands a downstream sweep. This check is the floor, not the ceiling — and the script says so.

**It skips `STATUS.md`'s session log by design.** A log is an append-only historical record; quoting an ID that has since been retired is *correct* there, and rewriting history to keep a checker quiet would destroy the thing the log is for.

## 🎯 ADR-003 restructured — the decision rests on one leg, and now says so

Rakha's three corrections were all right, and they narrowed **three of the four arguments** originally given for deferring the database. The decision did not change, because it never rested on them — but the ADR did not say that, and a Week 4 reader could have dismantled the decision by refuting the parts that were already weak.

| Argument | Status |
|---|---|
| Neon exhausts on Sep 20 | **Overstated** — an upper bound assuming ceiling-rate compute, not a prediction |
| Supabase pooler breaks advisory locks | **Does not apply** — the spike uses conditional row writes |
| Overlap is structurally impossible | **Partly wrong** — true of the scheduler, not of chain state |
| Ledger is idempotent + the cost asymmetry | **Stands** |

ADR-003 now labels them: **🟢 LOAD-BEARING** (the ledger is the idempotent source of truth; a fail-closed lock in front of a single-shot deadline inverts the risk) and **🟡 SUPPORTING — individually refutable** (both unmeasured quotas, and the scheduler guard).

**A decision defended by four arguments where three are weak is more fragile than one defended by a single argument that holds** — because refuting any of the three feels like refuting the decision.

### The in-flight gap is stated, not left to be rederived

"Overlap is structurally impossible" is on record as wrong, so the ADR now says the correct version outright. A concurrency group serialises *runs*, not chain state. The case it skips: **a run submits, dies before confirming, and the next run cannot tell whether it landed.**

**W1 review clarification:** current TTL answers whether another extend is needed, not whether a specific transaction landed. A low TTL can coexist with a pending send. Reconcile the known hash and its validity bounds before constructing a new transaction; `NOT_FOUND` alone is not a terminal result. Uncertain work remains submitted. See ADR-003 for the distinction between resending the same envelope and creating a new transaction.

### The divergence family is now a named pattern, not anecdotes

Four instances this sprint, same shape: something reported a state, the real state differed, and only the real state was checkable. `CONVENTIONS` carries them as a table — testnet guard, `pnpm check` vs CI, `.prettierignore`, Cloudflare's deploy UI — with the instruction to **add the fifth there rather than treat it as a fresh surprise.**

The reports are not lying; they measure something adjacent and present it as the answer.

## ✅ `W1-D5` closed — npm org owned, dashboard live

**npm: we own the ORG, not just a name.** `evergreen` was squatted, so instead of reserving an unscoped fallback Fatih took the scope: **`evergreen-stellar`**. That is strictly better than the plan — nothing in `@evergreen-stellar/*` can be squatted, no placeholder publishes are needed, and **the Sep 16 deadline pressure is gone.** The name should still land before `W2-D14-03`'s screenshots, but it is no longer a race.

Packages renamed to **`@evergreen-stellar/cli`** and **`@evergreen-stellar/core`**, with `shared-types` moved too — it is private and never published, but it sat in a scope we do *not* own, which is a trap if anyone ever flips `private: false`.

> ⚠️ **`publishConfig: { "access": "public" }` is now set in both published packages.** Scoped packages default to **private**, and private requires a paid plan — without this `W4-D27-02` either fails outright or silently ships a private package. It lives in `package.json` rather than depending on someone remembering `--access public` on the day.

**The command is unchanged.** `bin` maps to `evergreen`, so only the install line moves to `npx @evergreen-stellar/cli`. Propagated to both READMEs, the backlog, and the demo script task.

**Cloudflare Pages: live at https://evergreen-stellar.pages.dev** — verified HTTP 200 serving our page, not the dashboard's word for it. Which turns out to be the point:

### Two operational findings, both recorded in `SETUP.md`

**Cloudflare's deploy UI misreports progress.** The build log showed success at 17:30:06 while the step indicator sat on *"Initializing build environment"* for another **1 minute 34 seconds**, later steps showing `—`. From the dashboard alone you would conclude it had hung. **Verify a deploy by loading the URL, not by reading the dashboard** — the reported state and the actual state diverged, and only the actual state was checkable. Third family member after the testnet guard and the weaker-than-CI local gate.

**The Cloudflare account is shared, and Workers quota is account-wide.** It already runs `focustudio.online` and a Worker called `focuswebstudio`. Irrelevant to Pages; **relevant to ADR-003**, because Workers free-tier limits are per *account*, so an existing Worker already consumes part of any engine budget. **That is now two providers and two unverified quota assumptions** — Neon's autoscale ceiling and this — both belonging to the Week 4 revisit.

### Two new tasks, both sequenced before the first publish

- **`W4-D27-00`** — enable 2FA on the npm account. ✅ **Done 2026-09-12 on both accounts.** *(This line read "Currently disabled" until 2026-09-17, four days after it stopped being true — and it was read as current, reported upward, and acted on. Present tense inside a dated section is how that happens.)* A public scope other people install from with an unprotected account is a supply-chain risk.
- **`W4-D27-00b`** — invite Rakha to the org. ✅ **Done 2026-09-12**; his npm username is `rakhargo`. *(Was "Blocked on his npm username" — the blocker was an unasked question, not his delay.)* Publishing moved to him in the Week 4 rebalance and he cannot publish to the scope without membership. 🔴 **Membership is not the same as publish rights** — his role is still unverified and is asked in #104.

## 🔴 Orphan sweep found a real sequencing bug — Stage 1 failure modes sat AFTER the proof

The retroactive sweep over W2–W4 was worth running. The headline:

**`W3-D20-02` — *"Failure modes: RPC timeout, insufficient balance, policy rejection, scheduler missed run. Each must alert, not fail silently"* — was scheduled for Day 20 (Tue Sep 22).** Guinea-pig B's crossing is Day 18 (**Sun Sep 20**). So the alerting for the failures that can occur unobserved during the Sunday window was scheduled **two days after that window**, inside a block the backlog itself labels *"Stage 2, off the critical path."*

Three of its four failure modes are Stage 1 concerns. Nothing was wrong when written — Day 20 *was* the proof day before the two-stage rescope moved it.

**Fixed:** the three Stage 1 modes are now **`W3-D17-05`, due before Fri Sep 18**. `W3-D20-02` keeps only *policy rejection*, which is genuinely Stage 2 and does not exist at all if the spike goes no-go.

### The root cause is mine, and it has a rule now

Restructuring Week 3 **reused task IDs for different work.** `W3-D16-01` stopped meaning "policy-signer e2e" and started meaning "bump execution"; `W3-D19-03` stopped meaning "alert emails" and started meaning the spike.

Every ID still resolved, so nothing looked broken — while **`EVIDENCE.md` filed six rows against the wrong tasks** and `POLICY-SIGNER.md` claimed a due date belonging to the slack-ledger reconciliation. All repointed.

**A dangling ID is detectable; a repurposed one is not.** A script can check that every referenced ID exists — and one now does, which is how the last stale reference was found. Nothing cheap can check that an ID still *means* what the referrer thought. So `CONVENTIONS` now says: **retire an ID, never repurpose it.** A gap in the sequence costs nothing.

### Also fixed

- **`W4-D24-03`** claimed *"cut order #3"* while the canonical list in the same file said #4 — the write path took #3 when it was added. Exactly the improvisation the "never improvise the cut order" rule exists to prevent, pointing at the wrong item under pressure.
- **`W2-D11-01`** said the developer key is *"not the policy signer yet"* — implying a replacement that is no longer coming. It is the signing path Stage 1 ships and the README teaches.
- **`W1-D4-04c`** still pointed guinea-pig B at the pre-rescope proof ID, which now means something else. Repointed to `W3-D18-02b`.
- **ADR-002's** body carries pre-rescope IDs. Left as written — an ADR records the reasoning we had at the time — with a mapping note at the top rather than a silent edit.

## 🧹 "Downstream sweep" is now the last step of every ADR

The two orphaned Week 3 tasks were not a one-off. **Every decision that changes a dependency leaves orphans downstream** — the decision gets made carefully, gets its ADR, gets synced to both channels, and two tasks three weeks out quietly keep assuming what just changed. Nothing fails. They describe a world that no longer exists, and it surfaces only when someone tries to do them, which here would have been Sep 18.

So it is a step rather than an instinct. Added to the ADR template in `docs/adr/README.md`:

> **Downstream sweep.** List every task in `BACKLOG.md` whose description assumes what this decision changed. Update their wording, or record why each still stands.

Cheap at the moment of decision, when the changed assumption is fresh. Expensive at every other moment.

**A retroactive sweep is running now** over W2–W4 and the Buffer, one lens per superseded decision — the Week 3 two-stage rescope, the dashboard P0/P1 split, the database deferral, and the permissionless/payment-model finding — plus a completeness critic for the decision or task class the lenses miss. We caught the database orphans; there is no reason to assume the earlier three were clean.

## 🔧 The deferral broke two Week 3 tasks — resequenced

Deferring the database to Week 4 left `W3-D16-02` and `W3-D16-03` assuming a store that will not exist on Sep 20. Caught while recording the decision, not after.

- **`W3-D16-02`** no longer means *"build a lock."* Overlap is already structurally impossible via `concurrency:` + `timeout-minutes: 5` under a 15-minute cron, so Week 3's job is to **verify that guarantee for the real engine workflow, in both directions** — that a second run genuinely queues rather than races.
- **`W3-D16-03`** persists **without a database**: `BumpRecord` to the Actions step summary and an uploaded artifact, plus the tx hash into `EVIDENCE.md` the same day. Evidence-grade, no service, cannot be cold on a Sunday.

## ⚠️ The unmeasured Neon ceiling — written down as a task, not left as a comment

The arithmetic swings entirely on the autoscale ceiling: **0.25 CU fits (60/100), 1.0 CU exhausts on the crossing date.** We never measured it.

**Deliberately not measuring it now** — it cannot change the decision, and spending the five minutes would imply it might. The decision rests on three things that hold at any ceiling: the lock guards a case that cannot occur, the ledger is already the idempotent store, and the asymmetry runs backwards.

But it is now `W4-D26-05`, sequenced **before any migration runs**, and ADR-003 carries a warning addressed to whoever reads it in Week 4: *the deferral was about when, and the reasons were never only about quota.* An unmeasured assumption written down is a task; left in a comment it is a trap.

## 📖 New convention: run it, don't only read it

Recorded in `CONVENTIONS` because of how this week's finding actually happened.

Static reading said `claim()` can never take over a `pending` row — true, and reported as a deadlock bug. **Executing it meant being inside `persistence-store.mjs`, next to `prepare()`'s comment: *"Pending work never expires into a new send."*** The behaviour was deliberate and fail-closed, working exactly as designed.

Running it was requested so the finding would be undeniable rather than arguable. It turned out to reveal the finding was **mis-framed** — which is a stronger argument for the practice than the one it was requested under. *Executing code puts you in contact with intent that reading a diff does not.*

Three things changed: accuracy (*"you missed line 116"* would have been wrong), the **kind** of fix (a lease timer — the obvious repair for a deadlock — would reintroduce the exact double-send the design prevents), and how it lands on a person.

## ✅ ADR-003 decided — and the database waits until after Sep 20

**Runtime: Actions cron + Node 24. Persistence: PostgreSQL on Neon, adopted Week 4, deliberately not before the crossing.**

Rakha's spike asked for a provider choice. Independent analysis said the question was slightly wrong — the issue is *when*, not *which*.

**The arithmetic.** Cron is 4×/hour = 2,880 runs/month. Neon's free plan suspends after a 300s idle window that cannot be disabled, so every run bills the full window: **240 compute-hours against a 100-hour allowance.** At a 1.0 CU ceiling that exhausts on **day 12.5 — Sep 20 itself**, as a hard stop, with no free-plan warning and no reset until after the deadline. It would remove Sep 20 and Sep 25 together. The outcome depends on the autoscale ceiling, which we never measured — **and that uncertainty is the argument**, not a detail to resolve later.

**The deeper reason.** The lock guards a case that cannot currently occur: `scheduler-smoke.yml` already has `concurrency:` with `cancel-in-progress: false` and `timeout-minutes: 5` under a 15-minute cron, and `packages/engine` is still a placeholder. More fundamentally, **the ledger is already the durable atomic store** — after a bump, `remainingLedgers` is above threshold, so the next run skips naturally. The decision is idempotent without a lock.

**The asymmetry that settles it.** A double bump costs a few testnet stroops and damages no evidence. A cold or paused database on a Sunday costs the grant's least recoverable proof. B's 24-hour window is ~96 independent attempts; a held claim converts all 96 into one. **The scheme is fail-closed where our risk demands fail-open.**

### Two defects reproduced, not just read

Run against the spike's own code on local Postgres 16.15:

| | Finding | Measured |
|---|---|---|
| 1 | `pending` is terminal — `claim()` takes over only `phase='claimed'`, `prepare()` sets `'pending'` | **0 non-null returns from 100 `claim()` attempts** past lease expiry |
| 2 | `history` CHECK forbids `outcome != 'succeeded'` | `failed` rejected by constraint; `succeeded` inserts |

**Defect 1 is deliberate, and reporting it as a slip would have been wrong.** `prepare()`'s comment reads *"Pending work never expires into a new send"* — it is fail-closed on purpose and works against that goal. The consequence he had not traced is that `pending` has no reconciliation path, so the fix is `getTransaction()` reconciliation rather than a timer, which would reintroduce the double-send it prevents.

Both are recorded on `W3-D16-03` as adoption prerequisites so they cannot be inherited quietly in Week 4.

### What ships instead — `W2-D10-04`, before Sep 18

**The run exits non-zero when it observes an entry below threshold and did not bump it**, including a held claim. The dominant failure mode is a run that does nothing and looks exactly like a run that succeeded; this makes it loud. It now outranks everything in W2 that is not the CLI.

## 🔄 Mirror synced 2026-09-08 — one anomaly, and the repo was wrong again

Validated all 50 W1 rows in both directions. **50/50, no presence mismatches**, one status discrepancy:

| Task | Repo | Notion | Resolution |
|---|---|---|---|
| `W1-D6-04` | `[ ]` Pending | In progress | **Notion was right.** Rakha's spike branch has three commits pushed. Repo corrected to `[~]`. |

**This is the second time Notion has been right and the repo stale** — `W1-D4-09` was the first. Both times the correct move was repo-first-then-sync rather than mechanically "correcting" the mirror, which is the exception installed in `AGENTS.md` § A after the first occurrence.

Worth noting the pattern rather than just the instance: **both cases were work that had genuinely started but hadn't produced a merge yet.** The repo records state at commit boundaries; work in flight lives in the gap. That is not a flaw in the rule, but it does mean a `[ ]` on an actively-worked task should be read as *"no commit yet,"* not as *"nobody has started."*

Notes brought current on the four rows that changed materially: `W1-D7-01` (the gate), `W1-D6-03` (mock), `W1-D5-01` (deadline correction), `W1-D6-04` (spike + the persistence/hosting caution).

## 🔴 `W1-D5-01` npm deadline is **Sep 16**, not Week 4 — corrected

I had this wrong. The package name is not just a publish-week concern.

It appears in the README quickstart, `docs/ONBOARDING.md` and the demo script — and **`W2-D14-03` captures CLI screenshots on Sep 16 as evidence snapshot #2.** Screenshots showing `npx evergreen` against a published name of `evergreen-soroban` are wrong evidence, retaken during publish week. That is precisely the expensive version this task exists to prevent, arriving eight days earlier than I said.

**Order matters too: npm before Cloudflare.** Cloudflare will succeed; npm can *fail*, because the name may be unobtainable. Do the thing that can fail while there is still day left to react.

## ⚠️ A Cloudflare account does not decide persistence

Recorded in ADR-003, because the pull is obvious once the account exists.

| Part | Status | Blocked on the SDK question? |
|---|---|---|
| Dashboard hosting | **Settled — Cloudflare Pages** | No — Pages is static and never touches the SDK |
| Engine runtime + persistence | **Open; Actions + Node + PostgreSQL proposed** | Full Workers engine compatibility remains unverified; local SDK reads have passed. |

The [existing local Workers result](evidence/2026-09-08-persistence-spike/README.md#workers-read-path) answers import, instance-key XDR and Testnet reads. Deployment, cron, signing and D1 remain unverified. Fatih's one-afternoon evaluation limit still applies; Actions remains the proven scheduler fallback. This follow-up requests agreement on retaining Actions + Node with PostgreSQL rather than claiming the full Workers path is proven or that the timebox has elapsed.

## 📋 Where W1 actually risks slipping — not the account tasks

The milestone gate is met, so **W1 does not slip on the gate.** Fatih's four remaining items total ~20 minutes.

It slips on two things, both Rakha's: **`W1-D6-04` persistence (ADR-003)**, which blocks Week 3, and **`W1-D6-02` architecture data-flow**, not started, which is what makes `shared-types` legible to whoever touches it next. A spike branch for the first is pushed and in flight.

**At the review, say plainly whether those two close.** If not: name which W2 day absorbs them and what moves out to make room. *"D6-02 slides to Thursday and batch scan goes"* is a decision; letting it ride along quietly is not.

## 🎯 W1 MILESTONE GATE MET — 2026-09-08, a day early

The gate: *"if `scan` doesn't return real testnet data by end of Sep 9, W2 starts with this task and the first P1 item gets cut."* It does.

```
$ evergreen scan CANZNTAW7DYM…XL6L
instance  AAAABgAAAA…
  contracts:  CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L
  remaining:  148,875 ledgers — live
  ends at:    ledger 4,712,648
  observed:   ledger 4,563,773
```

`4,712,648` is exactly what A's instance was extended to on Sep 5 — the number the CLI computes matches independently recorded evidence, which is a stronger check than "it printed something."

**No P1 item is cut.** The cut order is untouched.

### What landed

- **`W1-D7-01`** the vertical slice: CLI → core → real testnet RPC. `core/rpc.ts` is the only file that imports the SDK, behind a `LedgerEntryReader` interface, so everything else tests offline.
- **`W1-D6-03`** the **mock RPC client** — promised in the docs since day one and never actually built, which the onboarding fresh-eyes test caught. It replays the recorded fixture rather than invented data, returns *only* keys it was asked for, and can be told to omit entries or fail. Absence and transport failure are first-class cases; a mock that only returns happy-path data tests nothing.
- **`W1-D7-02`** fixture tests against the unedited 2026-09-05 recording, asserting the inclusive boundary from `W1-D4-13` and that an absent `liveUntilLedgerSeq` never arrives as 0.
- **`W1-D7-07`** duplication check — no drift.

**Exit codes verified in all four directions** (0 healthy / 1 below threshold / 2 error / 2 usage). That contract is the `evergreen-check` Action's entire interface, so it is now locked by tests rather than by intention.

**63 tests** on `main`.

### Two things worth recording honestly

**My first duplication check was wrong.** It used a case-sensitive match and reported `dry-run` missing from both documents. The docs were fine; the *checker* was broken, and it failed in the safe-looking direction — it would have sent someone hunting for a problem that did not exist. A verification tool can have the same defect as the thing it verifies.

**I also mis-measured the exit codes at first**, reading `$?` after a pipe and getting `tail`'s status instead of the CLI's. Both codes were correct all along. Measure the thing, not the pipeline around it.

### Ownership drift corrected

`W1-D6-04` read `(F)` in the backlog while issue #30 assigned it to Rakha; `W1-D6-03` read `(F)` while #32 assigned it to Rakha, and Fatih has now taken it back deliberately. Owners were written into issues without updating `BACKLOG.md` — the same divergence class the dual-channel discipline exists to prevent, caused here inside the repo rather than between repo and mirror.

## 🔁 New rule in `AGENTS.md`: push the branch as soon as work starts

**On 2026-09-07 the same email task was built twice.** Rakha had `W1-D5-04` working on a local branch; I built `scripts/send-test-email.mjs` a few hours later without knowing, because that branch had never been pushed.

Nobody did anything wrong by the rules as written. That is what makes it worth a rule: **the repo is canonical, but only the *pushed* repo is visible.** The dual-channel sync cannot catch what does not exist on the remote, and neither can a person reading the repo.

So: push the branch as soon as work starts — unfinished, failing, WIP. A branch name on the remote is enough. Stacking is fine; reconciling three open PRs takes minutes, rebuilding someone's work takes a day.

**`W1-D5-04` is resolved in Rakha's favour.** He had already sent a real test email (HTTP 200, confirmed inbox receipt) — the task is complete. And his script previews by default and requires `--send`, where mine sent on invocation. Hard rule 6 is written about transactions, but the shape is identical: an irreversible outward action on plain invocation is exactly what that rule guards against. His version is the one consistent with our own conventions, and the `--send` guard is now on `main`.

**No mailbox screenshot, no second send.** The three-artifact rule is scoped to testnet transactions; an email has no hash, no JSON RPC response and no explorer page. Alert screenshots are real evidence but belong to `W3-D19-03`, when there are bump-success and bump-failure alerts worth capturing.

## ✅ `W1-D6-01` merged — the shape inversion landed correctly

PR #36. `ScanResult.entries` is keyed by canonical ledger key with `contracts` as a back-reference on each entry, so one shared code entry and its rent are represented once for N contracts. Acceptance answer recorded, and honestly scoped: it validates *representability*, not a production dedupe algorithm.

Two things in it are better than what the issue asked for:

- **`endBehavior` is bound to `kind` in a discriminated union** — `temporary → 'deleted'`, `instance|code|persistent → 'archived'`. "A temporary entry that gets archived" is structurally unrepresentable rather than merely discouraged.
- **`endsAtLedger?: never` on the no-TTL variant**, so a TTL that does not exist cannot be read. The optional-`liveUntilLedgerSeq` trap closed in the type system instead of in review.

31 tests green. **ADR-005 is `Proposed` and needs Fatih's acceptance** — a non-trivial decision is not settled by the code merging.

## `W1-D5-02` / `W1-D5-04` — hosting prepared, email verified

Hosting still needs its account/deployment step. Email readiness is verified by the accepted local delivery proof; its integration follow-up is recorded above.

**Dashboard hosting.** `apps/dashboard/public/index.html` is a static placeholder — framework-free on purpose, because the framework choice is still deferred and a hello-world should prove the *pipeline*, not commit the stack.

The useful finding here: **the P0 dashboard needs no backend at all.** Scanning is a permissionless read, so the browser calls Soroban RPC directly — no server-side secret, nothing to keep warm. That makes Vercel, Netlify and Cloudflare Pages functionally identical, and the decision not worth deliberating. Recommending **Cloudflare Pages** on a non-hosting ground: the same signup provides the account needed to test whether the Stellar SDK runs on Workers, which is the one blocking unknown left in ADR-003 Part 2. One signup, two questions.

**Email.** `scripts/send-test-email.mjs` previews by default and requires `--send` for a local request. It uses `EMAIL_TO` for the smoke-test recipient; `EVERGREEN_ALERT_TO` remains reserved for the engine. One Resend delivery and inbox receipt are recorded, with nine offline tests. The script is marked for deletion once `EmailChannel` lands at `W3-D17-01`.

## 🚨 `W1-D5-01` BLOCKED — the npm name `evergreen` is taken

Checked 2026-09-07 (this is exactly what the task meant by *"confirm availability now, not in Week 4"*).

`evergreen` is squatted by an abandoned package — a MongoDB build-platform client, last published **2016-04-28**. So `packages/cli/package.json`'s declared name and the README's `npx evergreen scan` are both unpublishable as written.

**Free:** `evergreen-soroban`, `soroban-evergreen`, `stellar-evergreen`, `@evergreen-soroban/*`. The `@evergreen` scope could not be confirmed without an account (npm org page returns 403).

**The command name is recoverable even though the package name is not.** A package published as `evergreen-soroban` can still declare `"bin": { "evergreen": … }`, so `npm i -g evergreen-soroban` still gives users `evergreen scan <contract-id>`. Only `npx <name>` and the install line change — the DX we actually care about survives.

**Needs Fatih's npm account.** Once the name is picked it touches `packages/cli/package.json`, `README.md`, `packages/cli/README.md` and `BACKLOG.md`.

## ✅ 2026-09-07 — `W1-D5` partly closed

- **`W1-D5-05` secrets** — one table, one home per secret per surface, plus the rules that follow. Notable: the scheduler workflow needs **no credential at all**, because it only reads public data. A workflow with no secret cannot leak one.
- **`W1-D5-06` evidence location — resolved differently than planned.** We have been committing evidence to `docs/evidence/<date>-<topic>/` rather than a cloud drive, and that is better: versioned, reviewed through a PR, cannot drift from the claim it supports, and a grant reviewer needs no access grant. The drive is now scoped to the demo video and anything over ~5 MB. Tree is 3.0 MB; re-check each gate.
- **`W1-D5-07` conflict-marker check** (new) — wired into `pnpm check` and CI, running first because it is the cheapest. Written because I left markers in `.prettierignore` and the whole suite went green: **Prettier treats an unparseable line as a pattern matching nothing, so a broken ignore file passes.** Third silent-direction failure this sprint — after the testnet guard that refused everything and the local gate weaker than CI — which is enough evidence that this class belongs in a check rather than a paragraph. Tested in both directions, and against Markdown `====` rules for false positives.

## ✅ 2026-09-07 — three PRs merged, one silent-loss conflict caught

`main` had not moved since Sep 5 while Rakha stacked three CI-green PRs. All merged today in dependency order: **#22** (TTL boundary) → **#20** (testnet setup) → **#24** (scheduler smoke).

**The boundary is settled by observation.** Entry present at ledger **4,529,810** (remaining 0), absent at **4,529,811** (remaining −1) — confirming the documented inclusive boundary and the `remainingLedgers == 0` trap. `W2-D8-01` is unblocked. Rakha used an **isolated contract** with a `protectedIDs` guard enforcing the B/C rule in code rather than in a doc note; verified independently after merge, both proofs still +0.0h.

**Correction to the primer, from him:** the temporary floor is **720** (`min_temporary_ttl` from live network settings), not 688. My 688 was remaining-at-sampling. He also noted these are *network configuration, not constants to hardcode* — the same reason the rent model must read fee params live.

> ### ⚠️ The `package.json` conflict was a near-miss worth remembering
>
> PR #24 set `"test": "vitest run && pnpm test:scheduler"`; `main` had `"test": "vitest run && pnpm test:ttl"` from #22. **Both sides chained their own suite onto the same entry point, so taking either side would have silently dropped the other's tests — and CI would still have passed**, because everything remaining is green.
>
> Resolved to run both. `main` now runs **25 tests** (5 vitest + 11 TTL verifier + 9 scheduler), confirmed by running them, not by reading the diff.
>
> Same shape as the testnet guard that refused everything and the local gate weaker than CI: **a failure in the safe-looking direction.** Watch for it whenever two branches extend one entry point — it is a structural hazard of parallel work, not anyone's mistake.

**Still open:** `W1-D4-01/02` await second-machine tooling and everyday-account confirmation **from Fatih**, not from Rakha. **Later Sep 7 update:** both scheduler runtime proofs succeeded; Issue #23 now remains open for review and merge of the published evidence in PR #27.

## 🔴 HARD DATE — Fri Sep 18: the engine must be watching guinea-pig B

**Moved from Sep 19 to Sep 18 on 2026-09-05, and the reason matters more than the date.**

Every weekday label in `BACKLOG.md` was shifted by one day — Sep 3 2026 is a Thursday, not a Wednesday. The dates and task IDs were always right; only the day names were wrong, and we had been using them as shorthand. Recomputed:

| | |
|---|---|
| **Fri Sep 18** | engine-live gate |
| **Sat Sep 19** | *(was the gate)* — now margin |
| **Sun Sep 20 ~12:00 UTC** | **B's crossing** |
| **Fri Sep 25 ~12:00 UTC** | C's crossing |

**We replanned to 24 effective days precisely because weekends are not real working days — and then the least recoverable event in the sprint landed on a Sunday, with its gate on a Saturday.** Nobody noticed because the labels said otherwise.

So: **Friday Sep 18 is the gate; Saturday is margin, not the deadline.**

**The crossing happening with nobody watching is the claim, not a problem** — "unattended" is the entire point. But it makes the alerting path load-bearing as evidence: `W3-D17-04` requires it **verified working before Sep 18**, exercised in both directions, not merely built. A bump with no alert leaves us reconstructing the event afterwards instead of capturing it as it happens.

**C's crossing is a Friday** — a working day with people around. Another point in C's favour, and an argument for treating B as the proof that may be observed imperfectly rather than the one everything rests on.

**The one date in this sprint that is not ours to move.** Now a milestone gate in `BACKLOG.md` with the same weight as the weekly gates.

The gate is **not** "the hosting decision is deployed and hardened." It is: *the engine's decision-and-bump path is running unattended on some scheduler, watching B, at the calibrated threshold.* The `W3-D18-00` minimal fallback runner — GitHub Actions cron invoking the same engine code — satisfies it completely. Nothing in the claim being proved requires the platform chosen at `W1-D5`, so an unrecoverable date is no longer coupled to an open decision (ADR-003).

## ⏳ The decay proof is armed — two shots, staggered

| | Contract | Crossing | Role |
|---|---|---|---|
| **B** | `CCYGO7KQ…LTTQ` | **2026-09-20 ~12:00 UTC** | the plan |
| **C** | `CCLW55OI…33FL` | **2026-09-25 ~12:00 UTC** | the spare |

C was deployed 2026-09-05 as insurance: a single unrecoverable date protecting a never-cut proof is one point of failure. If the Sep 20 window is missed — deployment slips, the spike runs long, someone gets sick — C is still ahead of us with room before Oct 2. If Sep 20 works, C is documented as an unused spare and cost nothing. **C is not a reason to relax about Sep 19.**

**The crossing is a window, not a timestamp.** The calibration assumes 5.000 s/ledger holds for ~16 days. A 0.5% deviation over 280,747 ledgers is ~1,400 ledgers ≈ 2 hours, and testnet close times are less regular than mainnet's. **Drift running early is the dangerous direction** — being live "by the projected date" is worthless if the crossing arrives six hours before it.

So it is checked, not assumed: `python3 scripts/check-decay-drift.py`, **twice weekly, output pasted below**, exiting non-zero if anything drifts >6h early.

### Drift log

| Checked (UTC) | B crossing | drift | C crossing | drift |
|---|---|---|---|---|
| 2026-09-05 06:29 | 2026-09-20 12:00 | +0.0h | 2026-09-25 12:01 | +0.0h |
| 2026-09-06 02:20 | 2026-09-20 12:00 | +0.0h | 2026-09-25 12:01 | +0.0h |
| 2026-09-07 05:13 | 2026-09-20 12:00 | +0.0h | 2026-09-25 12:01 | +0.0h |
| 2026-09-08 17:25 | 2026-09-20 12:00 | +0.0h | 2026-09-25 12:01 | +0.0h |
| 2026-09-09 11:00 | 2026-09-20 12:00 | +0.0h | 2026-09-25 12:01 | +0.0h |

The fifth reading was taken **immediately after** the `W1-D7-08` extends on guinea-pig A, and doubles as the check that they touched nothing else. Both crossings unmoved.

Four readings, four zeros, across ledgers 4,4xx,xxx → 4,572,943.

**What a zero reading does and does not establish.** Rakha's review note argued that `+0.0h` cannot say anything about the real cadence, because the script assumes 5.000 s/ledger — so a zero would just be the assumption echoed back. Worth checking rather than conceding, and the script's own arithmetic settles it:

```python
seconds_away = (crossing_ledger - current) * SECONDS_PER_LEDGER
projected    = now + seconds_away
```

`crossing_ledger` is fixed on chain, but `current` and `now` are both observed independently. Between two readings the projection moves by `T − 5N` (wall seconds elapsed, minus five times the ledgers elapsed). **If the chain ran slower than 5.000 s/ledger, `N` would lag `T/5` and the projection would slide later; faster, and it slides earlier.** The assumption multiplies a measured delta rather than replacing it, so a real deviation cannot hide behind it. Drift printed to one decimal bounds it: `|drift| < 0.05h` over the ~59,800 ledgers between the first and fourth readings puts the **average** cadence within ≈0.003 s/ledger of 5.000.

Confirmed outside the script — two `getLatestLedger` observations, 16.3 hours apart:

```
2026-09-08 17:25 UTC  ledger 4,572,943
2026-09-09 09:40 UTC  ledger 4,584,643
58,510 s / 11,700 ledgers = 5.0008 s/ledger
```

So the correction runs the other way: the finding is real, but my original wording claimed more than the method supports. **A zero reading measures the average over the interval, not steadiness within it** — excursions that cancel are invisible to it, which is precisely how a validator hiccup could pass unnoticed between two checks. *(Recorded because the reflex on receiving a correction is to accept it; this one was half right, and the half that was wrong would have discarded a genuine measurement.)*

None of which is a licence to stop checking. The eleven days before B's crossing are exactly where a hiccup would land, and the reading that matters is the one taken after something changes, not the four taken before.

> ⚠️ **B and C can now sit in the engine config early** — calibrated against a threshold, the engine correctly does nothing until the crossing. But that safety depends on the configured threshold matching the calibration, so adding them is a deliberate verified step: add, run **dry-run**, confirm the engine reports **no action needed**, only then run live. A threshold accidentally too high bumps them immediately and destroys both proofs silently. Procedure in `docs/SETUP.md`.

## ✅ W1-D4-06 — the permissionless property is confirmed on testnet

**2026-09-05.** Two independently generated accounts, no authorization between them. Account B extended **all four entry types** on a contract deployed by account A, and every `liveUntilLedgerSeq` increased. Verified by reading `getLedgerEntries` before and after — not by trusting a success code — and by confirming through Horizon that the transaction source was B, not A. The built transaction's footprint carries no auth entries at all.

Full record with tx hashes, before/after ledger values and account addresses: `docs/SOROBAN-PRIMER.md`.

**What this settles.** The ADR-002 amendment, the Week 3 two-stage restructure, ADR-004's payment model, and the public non-custodial claim in the README all rested on this. They now rest on an observation rather than a reading of the docs.

**It also produced the TTL floors** (`W1-D4-04b`), and one number was a surprise: a fresh **temporary** entry lives **688 ledgers ≈ 57 minutes**, against ≈120,927 (~7 days) for instance, code and persistent. Two consequences, both recorded in the primer:

- ADR-001's reaction-time argument — "TTL headroom is measured in days, so a 5–15 minute cadence buys plenty of margin" — **holds for persistent/instance/code and does not hold for temporary.** Thresholds for temporary entries need to account for that, and the CLI should warn when one is within a couple of cron intervals.
- It changed `W1-D4-04c`, above.

## History rewrite — 2026-09-05

**If you are here because a commit SHA doesn't resolve, this is why.**

`main` was force-pushed once, on 2026-09-05, to remove `c8aea7b "test: protection probe"` — an empty commit created while verifying branch protection by attempting a real push. With admin bypass still enabled at the time, the push silently succeeded.

- **What changed:** the probe commit is gone; every commit after it has a new SHA. `1a0f543` → `1f8feb0` for the PR #1 squash-merge.
- **What did not change:** nothing. The working tree after the rebase was byte-identical to before it — verified by comparing tree hashes, not by eye.
- **Known cost:** [PR #1](https://github.com/Fatihmaull/evergreen/pull/1) still shows as merged but references `1a0f543`, which is no longer reachable from `main`. Judged worth it — an orphaned reference inside a merged PR is invisible unless someone goes looking, while `test: protection probe` would sit in `git log` forever in a repo a grant reviewer reads.
- **Why it was safe then and would not be now:** zero clones, one contributor. Rakha had not yet cloned. **This is the last such rewrite** — from here `main` is shared, and hard rule 9 applies without exception.
- **Procedure note:** removing it needed *two* protections relaxed, not one. `enforce_admins: false` was not enough; `allow_force_pushes: false` blocks everyone independently. Both were restored afterwards and verified by re-reading the API, not by assuming the calls succeeded.

## Open risks being watched

Reordered after Phase 0 — the Week 3 spike risk has been largely defused; Week 4 is now the top concern.

- **🔴 Week 4 compression, Fatih as single bottleneck.** Was arithmetically impossible; now merely full, after the reallocation above. The write path was a symptom, not the cause. Watch the Stage-2-runs-long dependency.
- **🟠 The natural-decay proof is fragile.** Two ways to lose it: an accidental bump (mitigated — B stays out of the config, warnings in SETUP and EVIDENCE), or a TTL floor too long to decay in-sprint (mitigated — threshold proof banked at `W3-D18-02a` as insurance). Floors measured `W1-D4-04b`.
- **🟠 Testnet resets.** Can wipe both guinea-pigs *and* invalidate every explorer link in EVIDENCE.md. Mitigated by the three-artifact rule and contract IDs in config. **Check whether SDF has a reset announced inside Sep 3 – Oct 2.** A reset also destroys B's accumulated age.
- **🟡 `shared-types` churn.** It now carries `Signer`, payer-distinct `BumpRecord`, and N×M config — all landing `W1-D6`, all rippling across both developers if changed later. Get it right on `W1-D6` (Tue Sep 8); don't refactor it mid-week.
- **🟡 Stage 2 scope compliance.** If the policy signer slips, Deliverable 2 ships with a documented gap against the SOW's literal wording. Fatih owns raising it with Kenny early. Not an agent task.
- **🟡 Fee model fidelity.** Rent estimates must be validated against a real tx fee (`W2-D9-02`) *and* read live network parameters, or the CLI's headline feature is guesswork.
- **🟢 Week 3 policy-signer spike.** Was the top risk; now off the critical path. Rakha's Rust is solid, so the OpenZeppelin fallback is genuinely available and no longer time-boxed against a proof deadline.

## Evidence captured so far

See [`docs/EVIDENCE.md`](EVIDENCE.md), which is the index. Count as of the W1 close: **24 unique testnet transactions** — 19 Sep 5 bootstrap transactions recovered on Sep 8, plus 5 setup/boundary records — each with full RPC JSON and an explorer screenshot, alongside the `W1-D7-03` scan snapshot. One published artifact: the Cloudflare Pages dashboard placeholder.

**Re-count at every week gate.** This line read `0 · 0 · 0` until Sep 9, four days after the first evidence landed — a standing summary nobody re-derives is worth less than no summary, because it is read as current.

## Session log

Append one entry per working session. Newest at the top. Keep entries short — what moved, what broke, what's next.

### 2026-09-05 — TTL boundary semantics recorded; onboarding corrections (Fatih + Claude)
- **The `liveUntilLedgerSeq` boundary is answered by the docs, and it carries a trap.** The boundary is **inclusive**: an entry stops being live only when `currentLedger > liveUntilLedgerSeq`, so `remainingLedgers = liveUntil − current` with no `+1` — and therefore **`remainingLedgers == 0` means the entry is on its last live ledger, not that it has expired.** The naive `<= 0` guard is wrong by one ledger *in the dangerous direction* and is silent, because every test agrees with whichever convention was picked.
- **Recorded as documented-not-yet-pinned.** Partial observation today: B and C's temporary entries were absent at ledger 4,515,215, ~1,300 ledgers past their `liveUntil` — consistent with the inclusive boundary, but it confirms *dead well after* and does **not** pin *alive exactly at*. `W1-D4-13` observes the exact boundary ledger using a ~57-minute temporary entry, **before `W2-D8-01`'s math is written**. If observation disagrees with the docs, the observation wins and it escalates.
- **`projectedArchiveDate` is banned from `shared-types`** (`W1-D6-01c`). Both halves are wrong — *archive* is false for temporary entries, which are deleted, and *date* invites storing wall-clock where the truth is a ledger. One field cannot describe two fates: `endsAtLedger` plus `endBehavior: 'archived' | 'deleted'`, with any wall-clock estimate derived at the display edge and never stored.
- **The self-test was measuring the wrong property.** 7/7 on recall with zero readiness meant it tested whether an agent could restate facts, not act on them. Question 8 now requires *doing* something checkable against the repo — pick a task, name its branch, state that task's specific done conditions — with a note explaining why it is shaped differently so nobody tidies it back into a comprehension question.
- **"Precision distributed backwards" is now a standing rule** in `CONVENTIONS`: identifiers a reader must *act on* are complete and exact; identifiers a reader must *avoid* may be abbreviated. The instinct gets this backwards because the dangerous ones feel like they deserve the full string.
- **`W1-D7-07` added to the week gate:** verify the four deliberately duplicated statements in `ONBOARDING.md` and `AGENTS.md` still agree. The duplication is justified; leaving it unchecked is how it becomes accidental.
- **`AGENTS.md` now says why `CLAUDE.md` stays thin** — some harnesses inject it at session start, so it can be stale in context while correct on disk. A stale pointer is inert; a stale manual misleads the highest-traffic agent on the project.

### 2026-09-05 — tool-agnostic agent onboarding (Claude)
- **`AGENTS.md` is now the canonical operating manual**, tool-agnostic, for any agent — Cursor, Codex, Copilot, Gemini, Claude Code. `CLAUDE.md` is a 15-line pointer carrying only Claude-Code-specific facts with no general equivalent. Two full manuals would have drifted within a week, which is the duplicate-`Evergreen-PRD.md` failure again.
- **`docs/ONBOARDING.md` written** — orientation rather than rules: what Evergreen is, the five things that will bite you, the workflows, the dates, and a self-test.
- **Fresh-eyes tested** with an agent restricted to those two files, attempting a real backlog task (`W2-D8-01`). It scored 7/7 on the self-test and still could not correctly start the task — which was the useful result. Fixed from its gap list: guinea-pig A's contract ID was **truncated *and* mistyped** in ONBOARDING (worst kind of error: the contract you must *not* touch was fully specified, the one you verify against was wrong); the definition of done never said what "verified against testnet" means for a pure function; "evidence if applicable" never defined applicable; PR title format was asserted but never given; "ask rather than assume" had no channel; and "Apex" appeared in ADRs without ever being introduced.
- **Two of its findings were wrong about the repo and still valuable.** It reported `CLAUDE.md` as a stale 175-line duplicate — it had read a copy *injected by its harness at session start*, not the 15-line file on disk. That is a real discovery in a different form: harnesses cache `CLAUDE.md`, which argues *for* the pointer design, since a stale pointer is harmless where a stale manual is not. It also reported `pnpm check` as possibly weaker than CI; the script is correct, but ONBOARDING listed three of its four commands and implied equivalence. Both fixed.
- **Found a real domain gap:** the primer never says whether an entry is live *at* `liveUntilLedgerSeq` or whether that is the first dead ledger — the entire arithmetic content of `W2-D8-01`. Flagged as open in the primer rather than guessed (hard rule 3), with a note that a ~57-minute temporary entry makes the boundary cheap to observe directly.

### 2026-09-05 — sync workflow corrections installed (Fatih + Claude)
- **The discrepancy rule had a narrow-case error and it is now fixed in `CLAUDE.md`.** "Correct Notion to match the repo" would have degraded the mirror for `W1-D4-09`, where Notion was right and the repo was wrong. Installed the clarification: *repo-canonical means the repo is where truth is authored, not that it is always right; when the mirror reveals a repo error, fix repo-first-then-sync.* Rules that are wrong in a narrow case get followed, which makes them more dangerous than obviously wrong ones.
- **Escalation broadened** from "Notion claimed a completion" to *"Notion asserts something the repo does not support"* — covering wrong status, phantom row, and divergent ID in one sentence rather than naming only the imagined failure mode. The actual finding was none of the three originally described.
- **Two rules against ID divergence:** row IDs come from `BACKLOG.md` and are never inferred from a naming pattern; and the session-start diff reports presence/absence, not only status disagreement. A divergent ID does not fail — it silently stops matching, so the row that most needed checking is the one no longer checked.
- **The `userDefined:ID` SQL trap** is in `CONVENTIONS` now, not only in the workflow section: `SELECT ID` returns page UUIDs rather than task IDs and does not error. Same family as the testnet guard and the weaker-than-CI local gate — a check that fails in the safe-looking direction.
- Recorded the workflow's first catch alongside its cost, so the `W1-D7-05` gate reports both sides.

### 2026-09-05 — dual-channel sync installed and exercised (Fatih + Claude)
- **Notion MCP was already connected** via claude.ai connectors at `https://mcp.notion.com/mcp`. Running the `claude mcp add` from the brief would have created a duplicate server; checked before acting.
- All three connection verifications passed: workspace identity, database read, and a write → read-back → revert round trip (write via `update_page`, read back via SQL — genuinely independent code paths, not an echo).
- **First validation found three real things**, two of them recorded above as anomalies and one a repo defect (`W1-D4-10` shipped with no task row). Week 1 rows were hand-populated from a snapshot, so mismatches were expected — but the *shape* of them was more interesting than a wrong status.
- Also missing from Notion and now created: `W1-D4-07`, `W1-D4-08`, `W1-D6-01b`.
- The workflow was exercised end to end on its own PR, including a deliberately introduced discrepancy to confirm detection works in both directions rather than only on the happy path.

### 2026-09-05 — weekday labels corrected; engine-live gate moved to Fri Sep 18 (Fatih + Claude)
- **Every weekday label in `BACKLOG.md` was shifted by one day.** Sep 3 2026 is a Thursday. Verified by computing all 30, then rewriting them from their dates programmatically rather than by hand, so the same slip cannot recur.
- **Prose shorthand was doubly wrong** — "Friday's hosting decision" was `W1-D5` on **Mon Sep 7**, and "Monday's shape check" was `W1-D6` on **Tue Sep 8**. Replaced weekday shorthand with task ID + explicit date throughout, which cannot drift again.
- **The engine-live gate moved from Sat Sep 19 to Fri Sep 18.** The collision was invisible behind the wrong labels: we replanned to 24 effective days *because weekends are not working days*, and the sprint's least recoverable event sits on a **Sunday** with its gate on a **Saturday**. Friday is the gate; Saturday is margin.
- **Added `W3-D17-04`: alerting verified working before Sep 18**, exercised in both directions. B's crossing happens with nobody watching — which is the claim being proved, but it makes the alert the evidence trail. A bump with no alert means reconstructing the event after the fact instead of capturing it live.
- **C's Sep 25 crossing is a Friday**, a working day. That strengthens the case for treating B as the proof that may be observed imperfectly rather than the one everything depends on.

### 2026-09-05 — ledger refined into three categories (Claude)
- **"Six added tasks" was still the wrong unit.** Split it: **four corrections** (`W2-D8-04`, `W2-D9-01`, `W2-D10-01`, `W3-D16-02b`) — the rent model always needed to not double-count and the severity model was always wrong for shared entries, so these are a mispriced estimate found on day 3, **not cuttable without shipping wrong answers**; **two elective** (`F-01`, `W4-D23-01`); **one that pays for itself** (`W3-D18-00`, which protects a never-cut proof *and* buys a production floor).
- **`W2-D12-02b` moved out of Week 2 entirely** and became **`F-01`** under a new *Floating tasks* section. Its only consumer is the demo video's framing; nothing in W2 depends on it, and leaving it there made it a cut decision in Week 2 rather than a non-decision now. If no day has room it simply doesn't happen and the demo leads with something else.
- With `W4-D23-01` already sitting in a cuttable W4 slot, **both elective items are neutralised before Week 2 starts** — which is the entire point of doing this accounting on Sep 5 rather than Sep 16.
- **Added `W1-D7-06`: report Rakha's ramp as a measured thing.** It is the one variable this week nobody has checked empirically, which is conspicuous given everything else was observed rather than assumed. He clones into a repo with an unusual amount of context; *"should help"* is a hypothesis. Record what he picked up unaided, where the docs failed him, what he had to ask — fixing the context files on Sep 9 is far cheaper than finding the gap in Week 3 when he is building the engine alone.

### 2026-09-05 — W1-D6 scope growth named; slack accounting opened (Claude)
- **Named the silent growth on `W1-D6`.** Three findings have landed on `shared-types` since it was scoped Sep 4, with no change to its estimate. Written into the task itself, `packages/shared-types/README.md`, and above — so the `W1-D6` session sees it wherever it looks.
- **The `ScanResult` shape inversion is the acceptance criterion**, not a suggestion: the primary collection is keyed by ledger key, contracts are a property of the entry. The explicit check — *can this shape represent one entry serving N contracts, exactly once?* — must be answered in writing here before `W1-D6-01` closes.
- **Friday downgraded from load-bearing to reasonable.** `W3-D18-00` turned GitHub Actions cron from a fallback into a proven floor, so the hosting decision no longer sits on the critical path. SDK compatibility remains the first filter, timeboxed to an afternoon; unresolved ambiguity *is* the answer.
- **Opened the slack accounting** in `BACKLOG.md` with a running table, and added `W1-D7-05` to report it formally at the W1 gate. Current honest read: **0 of 6 slack days consumed, sequence position ahead** (day 3 complete plus six of day 4's tasks on calendar day 3) — **but scope grew by ~5 task IDs in W1 and ~6 in W2–W4**, and the W2–W4 additions land in days that were already full. That is where the pressure will show, and `W1-D7-05` is where it gets a number rather than a feeling.

### 2026-09-05 — shared code-entry finding propagated (Claude)
- Took the shared `ContractCode` finding out of the primer footnote it was buried in and propagated it as a product requirement: PRD (candidate headline capability), ARCHITECTURE (ledger key is the unit of work, not the contract), core README, and six backlog tasks.
- Added **within-run** idempotency as its own task rather than assuming the across-run task covered it. It does not: one run over N contracts sharing a Wasm would try to bump one entry N times.
- The rent model double-count is the sharpest correctness consequence — a per-contract sum overcharges a factory deployment by N for exactly the users most sensitive to cost. Regression test uses B and C, which already share an entry.
- **Positioning deferred to measurement** (`W2-D12-02b`) rather than asserted. We are reasoning from how contracts are usually structured; the survey settles whether this leads the demo or stays a footnote.
- Drift check now warns on **late** drift (>24h) as well as failing on early (>6h). C has only ~7 days of margin before Oct 2, so a large late drift could push its crossing out of the sprint — proportionate response is a visible warning, not a failure, but not something to discover on Sep 26.

### 2026-09-05 — decay-proof mitigations (Claude)
- **Guinea-pig C deployed and calibrated** to cross 2026-09-25, five days after B. One unrecoverable date protecting a never-cut proof was a single point of failure; now there are two shots.
- **Found that B and C share one `ContractCode` ledger entry** — same Wasm, one entry. Extending it for one extends it for both, so it cannot be staggered. Pushed it to ~Oct 19, past the whole sprint, so each contract's crossing is driven only by its own instance and persistent entries. Recorded in the primer as domain knowledge: a scan reporting per-contract TTL without the shared code entry can show four healthy contracts whose common code expires tomorrow.
- **Wrote `scripts/check-decay-drift.py`** and logged the first reading. The calibration is an assumption with a 16-day horizon, so it gets re-derived from live ledger state twice weekly rather than trusted.
- **Sep 19 promoted to a milestone gate** in BACKLOG, and redefined so it does not depend on Friday's hosting decision — `W3-D18-00` adds a minimal GitHub Actions fallback runner. The proof needs the engine's logic running unattended somewhere, not the production platform. Side benefit: platform-independence becomes tested rather than assumed, which matters while Cloudflare's SDK compatibility is open.
- **Relaxed the "keep B out of the config" rule into a verified procedure** — calibration makes early inclusion safe, but only if the configured threshold matches, so it is add → dry-run → confirm no-action → go live.
- Storage optimizer (`W2-D12-01`) now cites the observed temporary-entry deletion with its date, and must report the shared code entry.

### 2026-09-05 — W1-D4-04c guinea-pig B calibration (Claude)
- **Decay proof armed.** B deployed and calibrated with one manual extend; crossing projected 2026-09-20 ~12:00 UTC. Details above.
- Measured the ledger close rate from Horizon rather than assuming 5s — it is exactly 5.000 s/ledger over a 100,000-ledger sample, so the calibration arithmetic is grounded.
- **Disclosed the calibration up front in `EVIDENCE.md`**, next to the proof rather than buried: a reviewer reading B's history sees deploy → manual extend → engine extend, and the middle transaction is explained before they have to wonder about it.
- B's *temporary* entry was deliberately left uncalibrated and was deleted about an hour after deploy — which is what temporary storage is for.
- **Seeded two downstream decisions rather than pre-empting them:** `W3-D15-02b` asks whether Evergreen should auto-bump temporary entries *at all* (proposed: default off, opt-in per contract) and defers the ADR-001 amendment until that is settled; `W2-D12-01` now points the storage optimizer at the measured floors, which turn generic hygiene advice into a checkable warning.
- Added the write-the-failing-case-first requirement to `W3-D19-02` and the dry-run default — a scope check only ever observed permitting things has the same invisible-failure shape as the testnet guard that refused everything.
- **Noted `extXdr` in the primer** as unanticipated and currently unused, and flagged that the RPC client should exploit `latestLedger` arriving in the same response rather than making a second call.

### 2026-09-05 — W1-D4-06 permissionless verification (Claude)
- **Confirmed on testnet.** See the section above. This was the highest-leverage unverified assumption in the plan and it holds.
- Ran it end to end on the hot environment rather than waiting for ownership to line up: two independent funded testnet identities, deployed guinea-pig A from one, extended all four entry types from the other, read before/after from RPC, cross-checked the source account on Horizon.
- **Measured the TTL floors** as a by-product (`W1-D4-04b`). Temporary at 688 ledgers (~57 min) vs ~120,927 (~7 days) for everything else — a two-order-of-magnitude gap with real design consequences for threshold defaults, and it partially qualifies ADR-001's reaction-time reasoning.
- **Recorded the first real RPC fixture** (`W1-D4-05`) at `packages/core/test/fixtures/getLedgerEntries-guinea-pig-a.json`, unedited. It carries an `extXdr` field the plan hadn't anticipated, and confirms `latestLedger` arrives in the same response — so `remainingLedgers` needs one round trip, not two.
- Excluded fixtures from Prettier: reformatting a recorded response would defeat the purpose of recording it.
- **Surfaced a scheduling problem in the natural-decay proof** — guinea-pig B would archive ~8 days before the proof date. Blocked pending a decision rather than deploying B on a guess.
- Guinea-pig A deployed and recorded: `CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L`.
- **Next:** `W1-D4-01/02/03` (Rakha) — pin tooling versions, generate the team's own keypairs, wire `.env`. Then the guinea-pig B decision.

### 2026-09-05 — W1-D3 closeout (Fatih + Claude)
- **Repo live and public:** [github.com/Fatihmaull/evergreen](https://github.com/Fatihmaull/evergreen). Fatih authorized `gh` and pushed; blocker cleared.
- **CI verified green on GitHub**, not only locally (run #1 on `e2a3ae6`, 19s). README tables render correctly in GitHub's stricter renderer — the exclude-markdown-from-Prettier call holds up.
- **Branch protection on `main`** with CI as a required status check, set before Rakha clones rather than after. `W1-D3` closed.
- Bumped `actions/checkout`, `actions/setup-node`, and `pnpm/action-setup` to v5 — the v4 line targets Node 20 and was being force-upgraded with a deprecation warning. Same reasoning as the ESLint 9 bump: don't carry a warning through a sprint when the fix is a version bump on day 3.
- **Stubbed `docs/POLICY-SIGNER.md`** — it was a live 404 from the public README, in the closing sentence of the strongest section in the repo. Swept every markdown link repo-wide with a script rather than by memory; it was the only broken one, but the sweep caught a second error: `SOROBAN-PRIMER.md` pointed at `docs/adr/ADR-002.md`, which is not the filename. Fixed.
- Added `docs/EVIDENCE.md` to the README's documentation table — plausibly the file Kenny most wants to find, and it was missing.
- **Commit attribution turned off** via committed `.claude/settings.json`. Worth noting: the `includeCoAuthoredBy` key is deprecated as of Claude Code v2.0.62; the current key is `attribution`, and setting it makes the old key inert. Verified against the docs rather than recall.
- Recorded the reasoning for three earlier judgment calls in CONVENTIONS (markdown/Prettier, TypeScript 5.x, conventions-as-lint-rules) so they don't get re-litigated.
- **`W1-D4-00`** — wrote the guinea-pig contract, which turned out not to exist. `W1-D4-04` said "deploy a guinea-pig contract" and `deploy-guinea-pig.sh` was a stub that failed loudly; there was no Rust source anywhere. Logged as discovered work rather than built quietly.
  - Minimal Soroban contract writing one persistent + one temporary entry, so all four entry types sit on one contract for the `W1-D4-04b` floor measurements. `soroban-sdk` pinned to `=27.0.6`.
  - Verified by compiling and running it, not by reading docs — 3 local tests pass, wasm builds at 2.4K. That is the check hard rule 3 actually asks for.
  - Deploy script takes `A` or `B`, deploys *and* seeds, and refuses any network whose passphrase is not testnet's.
  - The decay warning is now in four places: the contract's own doc comment, the deploy script, `evergreen.config.example.json`, and `SETUP.md`. A comment at the point of use beats a line in a doc nobody rereads.
  - Contract build is deliberately **not** in CI — it needs the Rust toolchain and would add minutes per PR for a fixture that changes almost never. The tradeoff is documented in `contracts/README.md` with the trigger for revisiting it.
- **History rewritten** — see the section above.
- **Next:** W1-D4 proper — Stellar environment, both guinea-pigs deployed, TTL floors, and `W1-D4-06` the permissionless check.

### 2026-09-04 — W1-D3 scaffolding (Claude)
- **Monorepo scaffolded and verified.** Node 24, pnpm workspaces, TypeScript strict, ESLint flat config + Prettier, Vitest. Five packages (shared-types, core, cli, engine, dashboard), each importable with a passing no-op test.
- **Clean-clone test passed** — cloned to a fresh directory, `pnpm install --frozen-lockfile` then `pnpm check`: typecheck, lint, format:check, 5/5 tests green. That is the Phase 1 definition of done, minus the push.
- Toolchain recorded in ADR-003 Part 1. Chose Vitest over Jest: no per-package transform config, and v8 coverage needs no extra plumbing for the SOW's required coverage report.
- **Prettier excluded from markdown** — it reflows tables and rewrites emphasis markers, burying real docs changes under churn in a repo whose docs a grant reviewer reads. Noted in CONVENTIONS.
- Bumped ESLint to 10.x: 9.x is out of support and installing it printed a deprecation warning on day 3, which is a bad first impression in a repo built to be read.
- **Blocked on pushing** — see Blocked above. Two commits sit locally, ready.
- **Next:** Fatih authorizes GitHub and pushes; Rakha starts W1-D4 (Stellar env, both guinea-pigs, TTL floors, the permissionless check at W1-D4-06).

### 2026-09-04 — Phase 0 alignment + doc reconciliation (Fatih + Claude)
- **Phase 0 closed.** Vision, scope boundaries, payment model, and risk ranking agreed and restated. Alignment happens once; future sessions follow the STATUS-first ritual (noted in CLAUDE.md).
- **Found `extendTTL` is permissionless** — verified against Stellar's state-archival docs. Empirical confirmation queued at `W1-D4-06`; docs are not the network.
- Reconciled 12 documents against the finding (see Scope changes above). Several were asserting things now known to be wrong — README's "authorized by a policy signer", ARCHITECTURE's "no write path", ADR-002's non-custodial framing.
- Wrote ADR-003 (toolchain decided, infra pending) and ADR-004 (payment model).
- Deleted the duplicate root PRD; archived the bootstrap prompt.
- **Next:** W1-D3 scaffolding — monorepo skeleton, CI, repo hygiene, push to GitHub. Then W1-D4 (Rakha): Stellar env, both guinea-pigs, TTL floors, permissionless check.
- **Still outstanding:** `W1-D1-03`, Fatih's start-date confirmation to Kenny — now bundled with the Stage 2 scope conversation.

### 2026-09-04 — planning (Fatih + Claude)
- Wrote `docs/PRD.md`: problem, goals, non-goals, personas, P0/P1/P2 requirements, success metrics.
- Researched policy-signer options; chose `passkey-kit` over OpenZeppelin and over building custom (ADR-002). Cost comparison: ~$450–750 vs ~$750–1,200 vs ~$1,200–1,800.
- Resolved all five open questions from the PRD draft (team split, signer tooling, dashboard scoping, alert channels, sprint dates).
- Wrote `BACKLOG.md` (30 days, daily tasks, milestone gates, cut order) and the agent context docs.

### 2026-09-03 — kickoff
- Sprint officially started. SOW re-read, scope confirmed, dates locked (Sep 3 → Oct 2).
