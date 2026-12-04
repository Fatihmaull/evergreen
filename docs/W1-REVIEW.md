# Week 1 review — 2026-09-08

W1's foundation and real Testnet scan milestone are ready for W2. Shared closeout is still open in [Issue #44](https://github.com/Fatihmaull/evergreen/issues/44). This report covers `W1-D7-03/04/05/06`; it does not mark the future CLI, engine or dashboard deliverables complete.

## Review basis and branch state

- Current merged baseline: main `321656b`, including task-ID checker PR #56, architecture PR #53 and ADR-005/carry-forward PR #58, in addition to the earlier W1 foundations.
- Architecture: [PR #53](https://github.com/Fatihmaull/evergreen/pull/53) merged as `59c3cf8`; its former head branch, used as #57's base, was subsequently deleted.
- Closeout: `docs/W1-D7-03-week-one-review` was originally stacked on #53. Fatih restored [PR #57](https://github.com/Fatihmaull/evergreen/pull/57) after its base was deleted, retargeted it to main and synchronized at `1e08aeb`. The Sep 9 follow-up reconciles that head with the preserved local synchronization and weekly Task Tracker notes; Rakha reviewed and authorized publication. **The PR merged on 2026-09-09 as `88372ec`, which is how this file reached `main`;** its head branch is deleted.
- [BACKLOG](../BACKLOG.md): **51 W1 tasks, 51 closed** as of 2026-09-10, plus one active recurring obligation. Merging #57 *is* the shared acceptance, so `W1-D7-04` is Done. The one open item is the recurring drift check `W1-D4-09`, which runs until Sep 20 and is correctly `[~]` rather than incomplete.

**Task registration:** [PR #56](https://github.com/Fatihmaull/evergreen/pull/56) is integrated. C retains its separate `W3-D18-02c` spare-proof task; the backlog now contains 132 tasks (W3: 27). Its Notion row and future-week mirror counts still need catch-up; this synchronization is local codebase work.

## Foundation checklist — W1-D7-03

| Area | Verified outcome | Evidence / remaining scope |
|---|---|---|
| Scope and onboarding | SOW, PRD, module boundaries, conventions and agent manual exist | [PRD](PRD.md), [ONBOARDING](ONBOARDING.md); observations below |
| Local environment | Both developers' setup and identical Wasm build recorded | [SETUP](SETUP.md); runtime keys stay local |
| Soroban behavior | A/B/C deployed; permissionless extends; inclusive TTL boundary measured | [Primer](SOROBAN-PRIMER.md), [boundary evidence](evidence/2026-09-06-ttl-boundary/README.md) |
| Scheduler | Actual manual and scheduled Actions invocations read Testnet | [Runtime evidence](evidence/2026-09-07-scheduler-runs/README.md); no automated bump yet |
| Email | Resend accepted test send; recipient confirmed inbox delivery; follow-up merged #40 | [EVIDENCE](EVIDENCE.md); engine notifications remain W3-D17-01 |
| Hosting and package names | Pages placeholder live; npm organization/name reserved | [SETUP](SETUP.md); functional dashboard and package publication remain W4 |
| Shared contracts and harness | Shared types and mock RPC merged, negative type examples checked | [ARCHITECTURE](ARCHITECTURE.md); ADR-005 accepted by Fatih in PR #58 |
| Persistence | Local experiment/evidence merged #52; Actions + Node selected; Neon deferred to W4 | [ADR-003](adr/ADR-003-toolchain-hosting-persistence.md); hosted validation is W4-D26-05 |
| CLI milestone | Actual A instance scan succeeds in human and JSON modes | [Snapshot](evidence/2026-09-08-w1-review/README.md); all-entry discovery/deduplication remain W2 |

### Evidence snapshot and recovery

Fresh scan: Sep 8 at 13:26:21 UTC, A instance at ledger **4,570,079**, final live ledger **4,712,648**, **142,569 ledgers remaining**. Both scan commands exited 0. Raw stdout/stderr and command metadata are preserved. The readable screenshot renders saved stdout; it is not a screenshot of a terminal application.

The [recovery inventory](evidence/2026-09-08-w1-review/README.md) contains **19 Sep 5 historical transactions**: experiment account funding, Wasm upload, A/B/C deployment and seeding, four permissionless A extends, B/C calibration and the later shared-code extension. All have successful full RPC responses and real Stellar Expert screenshots captured Sep 8, plus hash/ledger/envelope verification. The scope is the two documented experiment account histories, not every transaction from every developer account. Together with five existing setup/boundary records, the indexed W1 evidence contains **24 unique transactions**.

This repairs missing durable artifacts while public history is still available. It does not retroactively satisfy same-day capture: transaction and capture dates are separate. No new transaction, calibration, email or hosted database was run for this closeout. These manual/calibration extends do not substitute for the W3 unattended natural-decay proof.

## Slack accounting — W1-D7-05

**Recorded consumption: 0 of 6 slack days; all six remain uncharged in the backlog ledger.** No independent hours/day log exists, so actual extra effort cannot be reconstructed honestly. No W1 milestone overrun is observed as of Sep 8; the scan passed before Sep 9. Shared review remains open and is not evidence of zero remaining effort.

| Category | Work | Capacity implication |
|---|---|---|
| Required correctness | W2-D8-04 key dedupe; W2-D9-01 unique-key rent; W2-D10-01 shared-entry severity; W3-D16-02b within-run dedupe | Existing estimates underpriced correct behavior; keep these |
| Elective, already contained | F-01 research moved to floating; W4-D23-01 sharing UI is cuttable | No new W2 dependency |
| Protective | W3-D18-00 fallback runner | Protects the Sep 18/20 proof; retain |
| W1 foundations | Guinea-pig source, C, calibration, drift script/checks, shared-code finding and setup fixes | Completed within the observed foundation phase; recurring drift continues |
| Coordination and review | Notion mirror, email overlap reconciliation, evidence recovery, documentation corrections | Real effort without a reliable time ledger; not claimed free |

**Does W2 still fit?** It remains feasible under the current plan: environment, services, shared types, RPC harness and first scan are ready. This is not an elapsed-effort forecast. All-entry discovery and rent estimation still carry uncertainty. Keep correctness and the Sep 18 gate first; if a scheduled build day slips, record the consumed day and apply the existing cut order, starting with batch scan `W2-D13-03`. No cut or new deadline has been silently imposed here.

Mirror cost is visible: the original record estimated 3–4 minutes/schema overhead per session, but no trustworthy aggregate was measured. Repeated owner drift and the stale Project Brain show that more writes alone do not ensure accuracy. Compare presence, status and owner at task/review boundaries and update the hub at week gates; do not sync each commit.

## Onboarding observations — W1-D7-06

This is an observation of the assisted workflow, not a proficiency test. Rakha authorized a summary from the conversation rather than supplying a separate self-report. **What he understood unaided was not measured; no claim of independent mastery is made.**

| Observed question or action | What it tells us | Response / next-use guidance |
|---|---|---|
| Asked for the overall product, components, flow and division of work | Dense reference docs were insufficient as a first orientation | Architecture now separates the working instance scan from the planned engine, with diagrams |
| Asked for today's scope, W1 mapping and plans before execution | Task IDs alone did not communicate the work boundary | Start each task with its ID, owner, inputs, concrete outcome and review boundary |
| Asked about branches, publication, PRs, issues and merge timing | Local execution and remote coordination were being conflated | ONBOARDING now distinguishes local work, WIP push, PR review and merge |
| Challenged the email overlap and coordinated with Fatih | Ownership/handoff was unclear across parallel sessions | One owner/primary branch; post explicit progress and handoff in the existing Issue |
| Asked why Neon vs Supabase and deferred a choice until local results | Platform recommendation needed evidence and timing context | ADR-003 records the accepted provider and why adoption waits until W4 |
| Configured email locally and confirmed inbox delivery | An assisted setup step was observed and confirmed | Reuse the checked setup; do not infer broader unaided familiarity |
| Asked for final review before publication | Human review boundary matters to the workflow | Keep the reviewed diff, validation and publication step explicit |

The earlier onboarding-agent test also found a mock-RPC reference before implementation and an unresolved TTL boundary. Both have since been addressed by #42 and W1-D4-13. The stale Day 8 instruction to repeat the boundary experiment is removed. A later self-explanation of one scan result would give stronger evidence of independent understanding; this report does not require or pretend that it happened.

## Decisions and W2 handoff — W1-D7-04

Fatih confirmed the carry-forward in [PR #58](https://github.com/Fatihmaull/evergreen/pull/58). Issue #44 remains open for closeout; this synchronized report is published for shared review. The adjustments are:

1. Reuse the existing inclusive boundary proof and core helpers at W2-D8-01. Remaining TTL 0 is the final live ledger; below zero is beyond it. Temporary data is deleted, persistent data is archived.
2. Preserve the accepted Actions + Node runtime and W4 Neon adoption. Low TTL is not proof that a prior transaction failed. W3-D16-02 must reconcile known transaction hashes and validity bounds; W3-D16-03 owns the interim history. A timeout or `NOT_FOUND` alone must not be rewritten as success or safe new submission.
3. ADR-005 is **Accepted**, explicitly authored and merged by Fatih in PR #58. Reuse the existing JSON-compatible shared types; this synchronization does not change their implementation.
4. Keep temporary-entry auto-bump policy in **W3-D15-02b**. PR #58 settles reporting separately: imminent deletion is high severity in W2 whether or not the engine will auto-bump. The W1 permissionless experiment proves capability, not a product policy for preserving disposable data.
5. Keep D4-09 drift checks through Sep 20. Fatih recorded a fourth reading on Sep 8 at 17:25 UTC in open PR #59 (B/C +0.0h, rounded); that is separate from this report's A scan. The instance-only CLI does not yet replace B/C persistent/code drift coverage.

| Next task | Owner | Planned local outcome |
|---|---|---|
| W2-D8-01/02 | Fatih | Complete TTL helpers/edge tests using existing semantics and fixtures |
| W2-D8-03 | Rakha | Establish supported entry-discovery inputs and scan instance, code, persistent and temporary entries |
| W2-D8-04 | Rakha | Deduplicate by ledger key and preserve every consuming contract; shared-Wasm regression |

Before implementing D8-03, verify what the configured RPC can actually enumerate and which storage keys need explicit input. Do not invent an API that lists arbitrary contract storage. Agree that input boundary in the task plan, then implement against fixtures. No W2 code is included in this closeout.

Fixed dates remain **Sep 18 engine ready**, **Sep 20 ~12:00 UTC B crossing**, **Sep 25 ~12:00 UTC C spare**, **Oct 2 deadline**. Preserve calibration and controlled proof timing; this review has not extended B/C.

## Original publication validation and mirror

`pnpm check` passed conflict detection, typecheck, lint, formatting and all 70 offline tests (34 workspace + 11 TTL + 9 scheduler + 9 email + 7 persistence). All 19 recovered RPC/image bundles and 158 local document links passed validation. No configured credential or secret-pattern match was found in the candidate files. `.env`, stash, other prior branch heads and original evidence were preserved. Runtime code, workflows, package manifests, lockfile and original evidence are outside this closeout diff. The only AGENTS change corrects its introductory TTL boundary description; operating policy is unchanged.

The audit found all 50 W1 IDs in Notion, with no presence mismatch. Eleven historical Owner fields differed from BACKLOG (`W1-D4-00/04/04b/07/08/12/11/10/04c/05/06`); formal owners are Fatih except 04b Shared. Correction retained historical executor notes; read-back confirms all 50 IDs, statuses and owners match. Project Brain was refreshed to Sep 8/day 6 with 24 days remaining and current per-week counts, preserving its child pages. Knowledge Base and Decisions were updated and read back. No new task ID is introduced.

**Original publication:** #57 opened after final review. Review commit `105ccfb` passed [GitHub CI](https://github.com/Fatihmaull/evergreen/actions/runs/34238108025) and Pages checks. The [publication handoff](https://github.com/Fatihmaull/evergreen/issues/44#issuecomment-5586699923) and Notion publication links were read back; task statuses remain 48 Done / 2 In progress on this branch. At that publication boundary no merge or ADR acceptance was claimed. The current merge/acceptance state is recorded above.

## Local synchronization — 2026-09-08

Merged main into the existing closeout branch, retaining the W1 report, original raw evidence and the registered C task. The two conflicted files were STATUS and ARCHITECTURE: both task histories, all three diagrams, and main's atomicity explanation are retained. Current wording now reflects ADR-005 acceptance and the separate temporary-entry reporting/policy decisions from #58.

The combined tree passed `pnpm check`: conflict detection, the 132-task ID check, typecheck, lint, formatting and all 70 offline tests. Preservation checks confirmed that original evidence and all three Mermaid diagrams are unchanged, while runtime code, workflows, tooling and dependency files match current main. No unresolved conflicts, whitespace errors or missing local file targets in this review and ARCHITECTURE remain. W1 stays at 48 Done / 2 In progress; W2 stays at 23 Pending.

No new Testnet read or transaction, email, database provisioning, GitHub publication or Notion write is part of this synchronization. Task-state changes and publication remain separate review steps.

## Local review follow-up — 2026-09-09

Preserved Fatih's recovery of #57 and the local weekly Task Tracker policy, corrected stale current-state wording in STATUS/BACKLOG and this report, and retained main's architecture diagrams and atomicity explanation. ADR-005 is accepted; D7-04 remains In progress for shared closeout acceptance. The combined W1 tree passed `pnpm check` with all 70 offline tests; the final follow-up edits only update Markdown status/reporting. Runtime, dependencies, workflows, the evidence index and raw evidence match remote #57.

PR #59 remains separately open. Its rounded drift observation is useful; the claim of an exact 5.000 s cadence is stronger than the script's one-decimal drift output establishes. This follow-up records that review finding without importing or changing Fatih's PR. No new transaction or drift measurement was made. Rakha reviewed and authorized publication; follow-up commit `9454df4` is now pushed to #57. Shared closeout acceptance remains pending in #44.

## Post-close audit — 2026-09-09

W1 closed with #57, then an audit of merged `main` across five lenses — every finding put to two independent refuters — confirmed 35 defects and refuted 24. Fixed in #61. Two are worth recording as *review findings* rather than as a list of edits, because both say something about how the process failed rather than what was wrong.

### The most serious finding was public, and it was ours

`README.md` and `docs/PRD.md` both said that when TTL hits zero the entry is archived and a `RestoreFootprintOp` brings it back. That is wrong twice: **zero is the final live ledger, not expiry**, and **temporary entries are deleted outright and cannot be restored at any price.** Rank this above the `CODEOWNERS` and `SETUP.md` findings — those are internal and cost us time; this one is public, factually wrong about our own core domain, and sits in the two documents a stranger evaluating the tool reads first.

`docs/ONBOARDING.md` names that exact conflation as a serious UX bug: *"Reporting 'gone' for restorable data, or 'recoverable' for deleted data."* **We shipped the bug we had documented.**

**How it survived:** the boundary was pinned during `W1-D4-13`, and the correction was propagated to `AGENTS.md`, `ONBOARDING.md` and `SOROBAN-PRIMER.md` — the files that *teach* the domain. `README.md` and `PRD.md` *restate* the domain in prose, cite no ADR, and were never on anyone's list. A fact corrected in one document has to be swept for wherever else it is asserted, and prose restatements are exactly the copies that get missed, because nothing links them back to the correction.

The rule now lives in `docs/adr/README.md`: **sweep corrected facts, not only changed decisions.** The same day supplied the second half of that lesson from the other direction — ADR-003's database deferral had a downstream sweep, it was run against decisions, and it still missed three prerequisite tasks that existed only as prose. The rule worked; its scope did not.

### What was still watching, and what was not

The audit did not find the largest problem. Running the CLI against testnet did: guinea-pig **A** was nine days from archival, and nothing in the repo recorded it — every mention of ledger `4,712,648` treated it as a number to match a scan against, never as a deadline.

The asymmetry is the finding. **B and C had a drift check running twice a week; A had nobody.** The two contracts deliberately designed to be at risk were monitored, and the one every scan, screenshot and milestone record depends on was not — because it was never *supposed* to be at risk, which is precisely the assumption that expires quietly. Rescued by hand in `W1-D7-08`; handed to the engine in `W3-D15-01b`, which is the only version of the fix that survives the sprint.

## Doc gap log — standing, both sessions

**Append here whenever a doc failed to give you what you needed.** One line, written at the moment it happens rather than after it is resolved. The rule is in [`AGENTS.md`](../AGENTS.md) § Log the doc gaps as you hit them.

**Why this exists.** Two independent observations, recorded a week apart and only connected during the 2026-09-10 closeout, say the same thing: `W1-D4-12`'s fresh-eyes agent scored **7/7 on the self-test and still could not start `W2-D8-01`**, and `W1-D7-06` above records seven questions Rakha had to ask while stating that his unaided comprehension **was not measured**. Facts transmitted; action not enabled. Both sets of gaps were fixed, and **whether the fixes worked has never been tested.** `W3-D21-01e` (Sep 23) is the formal test; this log exists so it is not the *first* signal, because the engine is built solo from ~Sep 17 and a failure discovered then lands in the worst possible week.

| Date | Who | Doing what | What the doc did not give me |
|---|---|---|---|
| 2026-12-04 | cloud agent | Pre-auth origin check and extra origins | `apps/api/src/auth/csrf.ts` said extra origins are preview only, and `mount.ts` said production leaves `DASHBOARD_EXTRA_ORIGINS` unset. `apps/api/wrangler.jsonc` set it on production (`https://evergreen-stellar.pages.dev`) and on preview for several branch aliases. `docs/API.md` §1 still named the old Pages hosts as `DASHBOARD_ORIGIN`. `docs/PH2-E4-04-SCHEDULER-DESIGN.md` describes a queue consumer at `max_concurrency = 1`; the money step runs inline in the cron and `POST /tick`. |
| 2026-11-22 | CEF | F3/F5 no longer map to a user email | `docs/PH2-E2-06-ALERTS-DESIGN.md` §3 and §9, and `docs/API.md` §6a, still say whether F3 or F5 send a user email is undetermined. `docs/PH2-E2-06-DECISIONS.md` §7 recommends leaving those sentences. `docs/PH2-E4-05-FAILURE-MODES.md` says there is no dedicated email and the user hears the final outcome, and F4's user email is required. Whether `FAILURE_MODE_ALERTS` should name success and F6 is not answered. |
| 2026-11-22 | CEF | Aligning F3/F5 user email and approaching severity | `docs/PH2-E4-05-FAILURE-MODES.md` still called an F3 pending notice and an F5 delay notice undetermined. `docs/PH2-E2-06-DECISIONS.md` §7 recommends no email and says to leave those sentences until the PM reopens them; it does not record Fatih deciding on 2026-11-15. §6 still recommends leaving `templates.ts` at `warn`. There is no `packages/cli/templates.ts`; the hard-coded `warn` is `apps/api/src/alerts/templates.ts`. `packages/cli/src/scan.ts` grades with `assessEntryWithThresholds`. The relay is in draft #602's body, not on `main`. |
| 2026-11-22 | CEF | Operator alert test path | `phase-2/kickoff/CEF.md`, `docs/API.md` and `docs/PH2-E4-05-FAILURE-MODES.md` do not name an operator-test route, an operator authenticator, or an hourly test key. `BACKLOG.md` has no row for the card. The API's auth routes are user sessions only; that had to be read from `apps/api/src/auth` before leaving the trigger unwired. |
| 2026-11-15 | CEF | PH2-E4-08 router audit preparation | `docs/SOROBAN-PRIMER.md` documents `ExtendFootprintTTLOp` (`extendTo` absolute, core rejects above `max_entry_ttl - 1`). It does not document `env.deployer().extend_ttl(threshold, extend_to)`, which is what `router/contract/src/lib.rs` calls. The locked host (`soroban-env-host` 27.0.1 `src/storage.rs`) clamps persistent entries and extends when `current_ttl <= threshold`, and instance and code are checked separately. Applying the primer's footprint-op paragraph to the router would mis-state the host function. `.prettierignore` excludes `contracts/**/test_snapshots/` and not `router/**`; `router/README.md`'s `cargo test` writes `router/contract/test_snapshots/`, and `pnpm format:check` then fails on files CI never sees. |
| 2026-11-14 | CEF | PH2-E4-05 F16 sign-in operator email | `docs/PH2-E4-05-FAILURE-MODES.md` says a permanent rejection alerts immediately and a transient failure alerts after retries, and that operators get email until Telegram exists. It does not say where a sign-in failure is seen (the request, not the cron), that sign-in has no retry counter, or which idempotency window to use. The 2026-11-10 checkpoint says the sign-in path is out of scope. |
| 2026-11-14 | cloud agent | Refreshing the PH2-E4-05 deploy sentences | `docs/PH2-E4-05-FAILURE-MODES.md` and `docs/STATUS.md` still named the production scheduler `e7fb0aa` (no `rpc_ms`) and left the F9/F14 deploy SHA undetermined, while `BACKLOG.md`'s PH2-E4-04 row already named production scheduler `fb8b331` (run 42754953873). `docs/ops/deploy.md` still lists `e7fb0aa`. The pages do not say to re-read `GET /api/v1/health` after a later `main` push: run 43583682771 served `3b13f3a3`, then run 43588772837 served `b98b8aa8`. |
| 2026-11-14 | CEF | PH2-E2-06 one-click, PM review 5903652258 | The review cites RFC 8058 §3.1 for the multipart SHOULD. In the RFC text that sentence is §3.2. §8.3 prints `boundary=---FormBoundaryjWmhtjORrn`, which does not parse; verified errata 5117 changes the parameter to one leading dash so the published body lines are the delimiters. Content-Length 124 matches that body with no trailing CRLF. |
| 2026-11-10 | CEF | PH2-E2-06 one-click unsubscribe | `docs/PH2-E2-06-ALERTS-DESIGN.md` §6 says optional alerts carry a preferences link and that RFC 8058 needs a signed unauthenticated route, but it names no path, no token payload, no TTL, no secret, and no public base URL. The public API base is `DASHBOARD_ORIGIN` plus `/api/v1` (`docs/API.md` §1 option B); the alerts design does not point at it. `docs/PH2-E4-05-FAILURE-MODES.md` states the production scheduler commit in several current-tense sentences and does not say which sentence is historical. |
| 2026-11-10 | WEBF | Building `/dashboard/alerts/` from the #602 spec after #603 and #611 | The spec still said `docs/API.md` had no preference route and told the screen not to call one, and not to print 17,280. #603 had put `GET`/`PATCH /me/alert-preferences` in `docs/API.md` §6a, and #611 had accepted 17,280 and the three allowance leads while leaving a 6-second close, a temporary-entry line, and the event ids undetermined. `apps/dashboard/src/index.ts` still opens with "no accounts and no write path" while login, watchlist, allowance and this route exist. The route list is what the build checks. |
| 2026-11-10 | CEF | PH2-E4-05 checkpoint 1, F14/F17/F18 operator email | `docs/PH2-E4-05-FAILURE-MODES.md` says F14's send must not depend on the database and that F17/F18 were log-only, but it does not choose an idempotency window for a send with no row to key on (UTC hour vs cron window vs day) or for a config problem (names plus a day). `phase-2/kickoff/CEF.md` does not list `PH2-E4-05` or `apps/api/src/alerts`. The cron files and the failure-mode page were the spec; the windows are recorded for PM. |
| 2026-11-10 | CEF | Raising the F9 slow-tick threshold | `docs/PH2-E4-05-FAILURE-MODES.md` states the live `rpc_ms` line in the F9 section, the evidence-table row, the count paragraph, drill D5, and the superseded monitor row. The F9 section is one long paragraph. Nothing says which sentence is the one to edit when the PM changes the number. |
| 2026-11-08 | CEF | PH2-E2-06, what of the card is already on origin/main | `BACKLOG.md`'s E2-06 row and the 2026-11-04 update in `docs/PH2-E2-06-ALERTS-DESIGN.md` still said the outbox tables were unapplied and the card was blocked on them. `docs/ops/neon-migrations.md` already recorded 0011 applied to preview and production on 2026-11-05. The design also does not say which users receive the F10 user email; `testnetResetUserEvents` returns event ids only. CER's kickoff still lists "alerts APIs" as Rakha's path, while the card moved to CEF on 2026-10-26 and the dispatcher lives in `apps/api/src/alerts`. |
| 2026-09-29 | cloud agent / pre-submission audit | Aligning assessor-facing docs with the published CLI and the live dashboard | README quickstart pinned `@evergreen-stellar/cli@0.1.0` while `npm view` `latest` was `0.1.1`, and the live docs site already said `0.1.1`. README also said the dashboard's "extend now" asks for a wallet; the live dashboard and `apps/dashboard/src/index.ts` have no wallet or write path (`W4-D24-04` cut 2026-09-10). `SUBMISSION-INDEX` said `pnpm check` runs eighteen checks; `package.json` chains nineteen. The `check:sow` header's "seventeen" is the count on 2026-09-22, before that gate existed, not the current chain. |
| 2026-09-27 | Rakha / W4-D26-05 | Following the Week 4 Neon adoption order | BACKLOG requires measuring the project's autoscale ceiling before D26-06 provisions it, while ADR-003 says no project had been provisioned. Neither names an existing account/project, a read-only access route, or who may create a disposable project solely for measurement. Public plan limits cannot answer the project-specific task; #260 asks for the missing ownership/ordering decision. |
| 2026-09-27 | Rakha / W4-D27-03 | Publishing the reviewed GitHub Release notes | The merged notes still carried a “review draft” heading and relative repo links, which are not suitable as the public Release body. The substantive text stayed unchanged; the Release medium used a public title and absolute source/evidence links, then its tag, body and published state were read back. |
| 2026-09-26 | Rakha / W4-D26-02 | Following setup docs to write an engine self-host guide | `docs/SETUP.md` lists `EVERGREEN_CONFIG_PATH`, but the shipped decide-only cron uses `EVERGREEN_CONFIG` and `engine:execute` accepts `--config`; neither command auto-loads `.env`. The existing engine README also does not distinguish the cron from bounded local live execution. Had to inspect the scripts and command help before publishing a runnable example. |
| 2026-09-14 | Rakha / D17-02 verification | Running the full gate after live email proof | Gitignored .evergreen JavaScript helpers are still scanned by ESLint. The one-shot live-email capture helper was archived outside the repo in /tmp; private result/intent files remain in .evergreen. Git ignore is not a lint exclusion, and gate rules were not changed. |
| 2026-09-14 | Rakha / D17-01 planning | Reusing merged notification templates and closing D16-01 | The interface already exists, but the backlog still asks to create it. D16 merge versus live-validation completion is unstated. The failed template claims no extension and safe retry even though a failed BumpRecord may mean confirmed transaction with unverified post-state; reproduced offline from origin/main. The plan separates completion gates and proposes neutral failure wording before email integration. |
| 2026-09-13 | Rakha / D16-01 planning | Reusing manual execution for the engine | The backlog says reuse the execution path but does not describe the single-contract planner's implicit instance selection, hard-coded manual record reason, missing public payer/cap config, or the pre-send durable-record boundary with D16-02. The local plan names those adapters and keeps across-run guarantees and live proof acceptance explicit. |
| 2026-09-12 | Rakha / D15-02 planning | Connecting the two health horizons | The backlog names existing HealthThresholds, but the assessment and engine consume one number; the Notion title still describes ledgers OR days. Config also does not yet define warning inheritance or reject unknown threshold keys. The local plan makes these choices explicit, preserves CLI behavior, and separates temporary opt-in from threshold reporting. |
| 2026-09-12 | Rakha / W3 startup | Refreshing before approved D15-01 implementation | Main advanced through #118: D15-01 was reassigned and merged, while STATUS still led with open #113 and Notion Notes described the old work. #114 also reversed B from save to intentional expiry. Read current GitHub ownership/content and ran four offline reproductions before considering any duplicate implementation. |
| 2026-09-12 | Rakha / W3 planning | Designing W3-D15-01 from the current core | D15 requires two health tiers and per-contract rules, but config still has one action field and assertLiveness one global threshold; config target and manual-helper delta also need an explicit adapter. The local W3-D15-01 plan proposes those mappings for review. STATUS still labels merged #105 as open; #104 corrects the handoff's explanation of the #102 review dismissal. GitHub/current source were needed to reconcile these facts. |
| 2026-09-11 | Rakha | Planning D11 live-proof evidence capture | The evidence checklist names explorer and before/after screenshots without a verified capture/export route for this harness. Chrome DevTools had no executable; in-app browser capture worked. Terminal screenshot capture and saving image artifacts must be confirmed before send, not discovered after a transaction. |
| 2026-09-12 | Rakha | Synchronizing the D11 live-proof plan with #103 | The issue correctly says the CLI adds N to current TTL, but later says a small N falls below current TTL and recommends N exceed the remainder. Read the merged resolveExtendTarget helper to resolve the contradiction; fee size alone cannot prove a no-op. |
| 2026-09-10 | Rakha | Implementing the D11 operation ceiling | The plan, primer and cost helper equated max_entry_ttl with the largest extendTo operation target. Stellar core validates extendTo against maxEntryTTL - 1 because the current ledger counts toward TTL. Logged before correcting the shared helper and related docs; simulation alone cannot establish transaction validity. |
| 2026-09-10 | Rakha | Checking toolchain instructions for D11 planning | SETUP's initial setup block still lists `pnpm typecheck && pnpm lint && pnpm test`; AGENTS requires full `pnpm check`. Used the canonical full check for this plan and recorded the discrepancy before resolving it; no setup-doc rewrite in this planning change. |
| 2026-09-10 | Rakha | Synchronizing W2 and planning W2-D11-01 | BACKLOG and AGENTS still described ADR-006 as Proposed after #66 accepted its amendment; STATUS retained unlabelled pre-merge snapshots. Had to verify the ADR, merged PRs and current CLI before choosing a base. D11 also leaves entry selection and the boundary with Fatih's dry-run task unspecified; the new plan proposes explicit defaults. |
| 2026-09-10 | Rakha | Planning W2-D12-01 | The cut names three basic flags but retains oversized/duplicated wording despite ScanResult lacking payload/size data. The task also labels sampled remaining TTL as a fresh-entry floor; historical fee/deletion prose overstates what the numerical fields and isolated proof establish. The plan states evidence-qualified scope and the backlog corrects the floor wording. |
| 2026-09-10 | Session 1 | Registering `W1-D4-09` as a recurring obligation | `CONVENTIONS.md` § Task status defines five states and says recurring work is `[~]`. It has no state for *"standing obligation, outside the weekly count"* — the concept did not exist until it was needed, so the backlog had to grow a new section rather than the docs answering the question. |
| 2026-09-10 | Session 1 | Same task | `scripts/check-task-ids.mjs` documents what it catches and what it deliberately cannot, but nothing said **what shape makes an ID "registered"** — a checkbox line. Registering a task any other way silently produced dangling references in two files. The constraint was discoverable only by tripping it. |

*Two entries on day one, both from the same small task, both real. That is roughly the rate the earlier observations predicted.*

- 2026-09-15 · W3-D19 feasibility: ADR-002/POLICY-SIGNER assume smart-account auth can constrain the fee-paying native TTL envelope, but do not identify a policy hook on that path. Pinned protocol/provider tracing found the missing link; see W3-POLICY-SIGNER-FEASIBILITY.md. No deploy performed.

- 2026-09-17 · W3-D21-01 inventory: #166 inserted acceptance prose into a sealed A-save README without changing the original manifest. The other57 files still match. Preserve the annotation separately and restore the original sealed README, rather than silently blessing altered evidence.

- 2026-11-08 · PH2-E4-05 CI on #598: `docs/PH2-E4-05-FAILURE-MODES.md` still said F9 was an open draft (#587) after `41692cd` was on `origin/main`. The page does not say to read `GET /api/v1/health` for the serving commit, or to separate that from the scheduler deploy (the API Worker and the scheduler are different deploys). Had to read the health response and the scheduler-deploy job list.

- 2026-11-18 · PH2-E3-05 cap sizing: `phase-2/PHASE2-PLAN.md` §3.3 says estimated rent × chosen horizon, plus `hostedFeeStroops`, × a safety margin, and `phase-2/kickoff/WEBR.md` writes that as rent × horizon × (1 + fee) × margin because rent varied about 18% day to day. Neither says whether the horizon is a count of hosted actions or a number of days. `packages/core/src/pull-amount.ts` later says the retry margin is absolute stroops with no default, size undetermined. The two margins are not the same sentence, and neither file says which number the allowance screen multiplies by.
