# Evidence tracker — Instawards submission

The grant is judged on this file. Record evidence **the day it is produced**, not in Week 4. A lost tx hash is worse than lost code.

**Deadline:** 2026-10-02 · **Reviewer:** the Ambassador Chapter Lead (Indonesia chapter)
**Requirement source:** SOW §6.1 — evidence must be clear, verifiable, and reviewable *with minimal technical expertise*.

## PH2-E6-02 — `extend --build-only`, signed and on chain (2026-12-24 and 2026-12-25)

[Full record, RPC responses and how to check them offline](evidence/2026-12-25-build-only-signed/README.md).
`@evergreen-stellar/cli@0.2.2` from npm built both transactions unsigned. They
were signed outside Evergreen, which never held a key.

| Network | Transaction | Entry | Live until, before → after | Signed by |
|---|---|---|---|---|
| **Mainnet**, ledger 66,187,096, 2026-12-25 19:28 UTC | [`5c1385bc91afafef61034f5a549fb35e176c5c5a66c6b31d2e9e0c6b2791c0ff`](https://stellar.expert/explorer/public/tx/5c1385bc91afafef61034f5a549fb35e176c5c5a66c6b31d2e9e0c6b2791c0ff) | Soroswap Router instance `CAG5LRYQ…AJDDH`, a third-party contract | 67,255,250 → **67,256,390** | Fatih, in Stellar Lab |
| Testnet, ledger 6,420,625, 2026-12-24 15:39 UTC | [`e59a61d50b5da6f1c95daec834435f49d1307a4c603f0054ec027d62bde0f6cb`](https://stellar.expert/explorer/testnet/tx/e59a61d50b5da6f1c95daec834435f49d1307a4c603f0054ec027d62bde0f6cb) | guinea-pig A instance `CANZNTAW…RLXL6L` | 9,521,336 → **9,522,338** | a script with a throwaway key, not a person |

The mainnet hash differs from the one the CLI printed, because Stellar Lab
simulated again and raised the fee cap by 13 stroops. Nothing else in the
transaction changed.

## PH2-E4-08 — Fee router deployed to Testnet (2026-10-23)

The [ADR-009](adr/ADR-009-router-scope-and-fee-destination.md) router
(`router/`, merged #378 at `b73d358`) was built from `main@658fe14` and
deployed to **Testnet only** on 2026-10-23 03:14 UTC / 10:14 WIB.

| Item | Value |
|---|---|
| Contract ID | [`CAADZRZBFZ4BQQYWID6LTPRVQCWR4R7L4EGJ6CBXEBPF2BJGGRUU6YM3`](https://stellar.expert/explorer/testnet/contract/CAADZRZBFZ4BQQYWID6LTPRVQCWR4R7L4EGJ6CBXEBPF2BJGGRUU6YM3) |
| Wasm hash (sha256 of 7,763-byte `evergreen_router.wasm`) | `e1aa4bd67559ed4324daa9a628662eeefeab8d6490e4d36e3d7ced8e5eb3b3d1` |
| Upload tx (ledger 5,340,331) | [`cc0502076fd976a19a556f1fca78dcefc50efc6bacf1a0efc285e792d466892e`](https://stellar.expert/explorer/testnet/tx/cc0502076fd976a19a556f1fca78dcefc50efc6bacf1a0efc285e792d466892e) |
| Deploy tx (ledger 5,340,332) | [`0f86a4a5e0235ca5fdb7f1d73b83870502a4b65c63e30fe9d9f71955bb706132`](https://stellar.expert/explorer/testnet/tx/0f86a4a5e0235ca5fdb7f1d73b83870502a4b65c63e30fe9d9f71955bb706132) |
| Deployer (friendbot-funded, Testnet only) | `GBFY225VJ3OXYG74OSQGV5GLW23F3WR5ENPYJ6764P2NPSGZACFQADAT` |
| `fee_token` (constructor) | native XLM SAC `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |
| `treasury` (constructor, #381) | `GD7LISFDUOWIVEW3FX452FIGARVRACPTHXVJ42XOBHMJMOQAPIRRMMRZ` |

The fee (0.1 XLM = `1000000` stroops, Testnet-only until PH2-E5-03) is **not**
a constructor value: it is the `fee` argument of each `fee_and_extend` call,
supplied by the caller. The first live `fee_and_extend` call is recorded below. Mainnet
router: undetermined (mainnet treasury undetermined).

Verification (read-only, no transaction sent):

```bash
stellar contract invoke --id CAADZRZBFZ4BQQYWID6LTPRVQCWR4R7L4EGJ6CBXEBPF2BJGGRUU6YM3 --network testnet --source <any-testnet-identity> --send=no -- treasury   # "GD7LIS…RMMRZ"
stellar contract invoke --id CAADZRZBFZ4BQQYWID6LTPRVQCWR4R7L4EGJ6CBXEBPF2BJGGRUU6YM3 --network testnet --source <any-testnet-identity> --send=no -- fee_token  # "CDLZFC…HGCYSC"
stellar contract id asset --asset native --network testnet                                                                                                   # same SAC
curl -s https://horizon-testnet.stellar.org/transactions/0f86a4a5e0235ca5fdb7f1d73b83870502a4b65c63e30fe9d9f71955bb706132 | grep '"successful"'               # true
cargo build --manifest-path router/Cargo.toml --release --target wasm32v1-none && sha256sum router/target/wasm32v1-none/release/evergreen_router.wasm          # e1aa4b…b3d1
```

### First live `fee_and_extend` on Testnet (2026-10-23)

One transaction, one signature (payer = deployer `GBFY22…QADAT`): fee
`1000000` stroops to the treasury, then extend of the router's own instance and
code TTL (`target` = router, `threshold` 200,000, `extend_to` 300,000).

| Item | Value |
|---|---|
| Tx (ledger 5,340,387, 2026-10-23 03:18:42 UTC / 10:18 WIB) | [`e461c877071c0f969048d6268942886b9a6258abe54f5ed80e981c2841627c7e`](https://stellar.expert/explorer/testnet/tx/e461c877071c0f969048d6268942886b9a6258abe54f5ed80e981c2841627c7e) |
| SAC `transfer` event | `GBFY22…QADAT` → `GD7LIS…RMMRZ`, `1000000` (native) |
| Treasury native balance (Horizon) | 10000.0000000 → 10000.1000000 XLM |
| Router instance `liveUntilLedgerSeq` (RPC) | 5,461,291 → 5,640,387 (= 5,340,387 + 300,000) |
| Tx fee charged to source, incl. TTL rent (Horizon `fee_charged`) | 99,562,988 stroops (9.9562988 XLM); payer balance 9993.2759441 → 9983.2196453 XLM |

```bash
curl -s https://horizon-testnet.stellar.org/transactions/e461c877071c0f969048d6268942886b9a6258abe54f5ed80e981c2841627c7e | grep '"successful"'   # true
curl -s https://horizon-testnet.stellar.org/accounts/GD7LISFDUOWIVEW3FX452FIGARVRACPTHXVJ42XOBHMJMOQAPIRRMMRZ | grep '"balance"'                       # >= 10000.1 (later payments may add)
stellar ledger entry fetch contract-data --contract CAADZRZBFZ4BQQYWID6LTPRVQCWR4R7L4EGJ6CBXEBPF2BJGGRUU6YM3 --instance --network testnet  # liveUntilLedgerSeq >= 5640387
```

## W4-D27-04 — npm CLI 0.1.1 published

[`@evergreen-stellar/cli@0.1.1`](https://www.npmjs.com/package/@evergreen-stellar/cli/v/0.1.1)
was published manually from merged `main@9a67696` on 2026-09-27. The
[publication readback](evidence/2026-09-27-cli-0.1.1-published/README.md)
records the registry integrity, byte-identical source and registry tarballs,
fresh registry install, and read-only Testnet archived/live control scans.
This fixes the human CLI presentation defect in npm `0.1.0`; structured core
issue #235 remains open. No chain transaction or protected-contract write.

## W4-D25-03 — Action tag v1 and green/red screenshots

[Public tag readback, external @v1 run and original browser screenshots](evidence/2026-09-26-action-v1-tag/README.md):
`Fatihmaull/evergreen@v1` resolves to tested Action commit `2a4ab0a`.
The separate fixture repo's tagged run shows green success at 17,280
ledgers and red failure at exit 1 at 2,000,000 against the same Testnet A
scope. Both screenshots are actual Brave/Spectacle captures. This is an
Action tag, separate from the npm CLI GitHub Release. No transaction.

## W4-D25-02 — Action tested from a separate repository

[External workflow run and exact job outcomes](evidence/2026-09-26-external-action-smoke/README.md):
the green job scanned four Testnet A entry types above the 17,280-ledger
threshold and succeeded; the red job scanned the same declared scope at
2,000,000 ledgers and failed at Action exit 1. The caller repository has
no Evergreen workspace packages or secrets. This is an external repository
operated by Rakha, not an unrelated human's account. Action tag `v1`
and screenshot evidence remain `W4-D25-03`; no transaction was sent.

## W3-D18-03 — C expiry observed (2026-09-26 12:02 UTC)

[Sealed raw C expiry observation, embedded live baseline, separate assessment and native terminal replay screenshot](evidence/2026-09-26-c-expiry-1202/README.md):
observed 12:02:42.713 UTC / 19:02:42.713 WIB at ledger 4,880,115,
above the instance's 4,880,097 and persistent entry's 4,880,099 final
live ledgers. The frozen v1 verdict remains unverified /
INVALID_SUBJECT_TTL, exit 2. The separate offline assessor verifies the
original plus the 00:01 UTC same-subject baseline and reports
expiry-observed, exit 0, for both explicit RPC non-live zero responses.
No transaction or email. Friday's Rakha capture remains missed and
Shared acceptance of the full W3-D18-03 row remains open.

## W3-D18-03 — C second decay checkpoint (2026-09-26 06:00 UTC)

[Sealed raw JSON/RPC, TXT, checksum, strict verification and native terminal replay screenshot](evidence/2026-09-26-c-crossing-0600/README.md):
observed 06:00:29.362 UTC / 13:00:29.362 WIB at ledger 4,875,768.
C's instance was live with 4,329 ledgers remaining; its persistent entry
still ended at ledger 4,880,099. The write guard refused C at the normal
17,280-ledger threshold. Strict replay returned crossing-refused,
qualifiesCrossing true, exit 0. Friday's Rakha capture remains missed.
The 00:01 UTC C baseline stays intact for the expiry assessment; the final
12:00 UTC expiry observation and Shared acceptance remain open. No transaction.

## W3-D18-03 — C first decay checkpoint (2026-09-26 00:01 UTC)

[Sealed raw JSON/RPC, TXT, checksum, strict verification and native terminal replay screenshot](evidence/2026-09-26-c-crossing-0001/README.md):
observed 00:01:34.722 UTC / 07:01:34.722 WIB at ledger 4,871,461.
C's instance was live with 8,636 ledgers remaining; its persistent entry
still ended at ledger 4,880,099. The write guard refused C at the normal
17,280-ledger threshold. Strict replay returned crossing-refused,
qualifiesCrossing true, exit 0. This is a late-by-one-minute Saturday
checkpoint and a verified same-subject live baseline for the expiry assessment
if Fatih's original Friday baseline is unavailable. Rakha's Friday checkpoint
was missed; this capture does not fill or relabel it. No transaction or email.
The 06:00 and 12:00 UTC C checkpoints and Shared acceptance remain open.

## W3-D18-03a — offline expiry reassessment (resolved 2026-09-22)

[Separate assessments](evidence/2026-09-21-b-expiry-assessment/README.md) reproduce
expiry-observed for the three retained final reads using the documented explicit
non-live zero representation, verified live baseline and unchanged controls. The
original sealed verdicts remain unverified and byte-identical. No new chain action.
**Resolved by [#216](https://github.com/Fatihmaull/evergreen/pull/216), merged
2026-09-22 as `5f1551b`; [#214](https://github.com/Fatihmaull/evergreen/issues/214)
closed as completed.** The assessor reproduces `expiry-observed` on all three
retained attempts, at ledgers 4,793,689 / 4,793,711 / 4,793,736, and the sealed
`recordedVerdict` is preserved unchanged. The sentence above is kept as the dated
record of what was true before that merge.

## W3-D18-03 — final B checkpoint attempts (2026-09-21 12:00 UTC)

[Original responses, failed verification and native screenshot](evidence/2026-09-21-b-crossing-1200/README.md):
three attempts retained at12:00:35.746,12:02:24.652 and12:04:29 UTC. All classify
`unverified` / `INVALID_SUBJECT_TTL`, exit2, despite a verified live baseline.
RPC returns B instance/persistent entries with absolute `liveUntilLedgerSeq: 0`,
a documented non-live representation the absence-based verifier does not accept.
No transaction or runtime change. **Not expiry-observed and not4/4 accepted**;
follow-up [#214](https://github.com/Fatihmaull/evergreen/issues/214), W3-D18-03a.

## W3-D18-03 — B checkpoint 3 of 4 (2026-09-21 06:00 UTC)

[Midday raw bundle and native terminal screenshot](evidence/2026-09-21-b-crossing-0600/README.md):
observed06:00:30.776 UTC /13:00:30.776 WIB, ledger4,789,368, B instance4,319 remaining.
Strict replay confirms `crossing-refused`, `qualifiesCrossing: true`. B/shared expiry
ledgers unchanged; A/shared controls live. Full JSON/RPC, TXT and checksums retained
with an actual terminal screenshot of the later labelled replay (not an image at
the observation instant). No transaction/email. Final19:00 checkpoint and C remain.

## W3-D18-03 — B checkpoint 2 of 4 (2026-09-21 00:00 UTC)

[Morning bundle and native terminal screenshot](evidence/2026-09-21-b-crossing-0000/README.md):
observed 00:00:19.735 UTC / 07:00:19.735 WIB, ledger 4,785,046. B instance remains
live at 8,641 ledgers, down from Sunday's 17,279 with unchanged expiry. Strict
replay confirms `crossing-refused`, `qualifiesCrossing: true`. Five raw read-only
RPC calls, original JSON/TXT/checksums and the screenshot are retained together;
A/shared controls live, no transaction or email. Two B checkpoints and C's
required crossing remain; D18-03 stays In progress.

## W3-D18-03 — B crossing checkpoint (2026-09-20)

[Verified B crossing bundle](evidence/2026-09-20-b-crossing/README.md): observed
12:00:29.335 UTC / 19:00:29.335 WIB at ledger4,776,408, B instance17,279 remaining
under the normal17,280 threshold. The engine/write guard refused B; strict replay
returns `crossing-refused`, `qualifiesCrossing: true`. Five read-only RPC calls,
A/shared controls live, no transaction or email. This independent operator-initiated
capture supplies a live baseline for Monday. Three further B checkpoints, C's
crossing and full decay acceptance remain open; D18-03 stays In progress.

### Second independent bundle, same checkpoint

[Secondary B crossing bundle](evidence/2026-09-20-b-crossing-local/README.md): a
separate capture of the same checkpoint from the other operator's machine, observed
**12:06:59.653 UTC** at ledger **4,776,486**, B instance **17,201** remaining. Strict
replay returns `crossing-refused`, `qualifiesCrossing: true`; all 31 runtime hashes
match the bundle above, so either is usable as Monday's `--baseline`.

**Two bundles, two machines, one checkpoint — deliberate redundancy on the least
repeatable evidence in the sprint**, not a duplicate to be tidied away. The bundle
above is the closer reading and is the primary record; this one is the independent
confirmation.

🔴 **Neither bundle timestamps the crossing itself.** The first actionable ledger is
**4,776,407** by arithmetic (`endsAt − 17,280`; `needsAction` uses `<=`), and that is
sound. Any wall-clock time for that ledger is an **estimate** assuming a constant
five-second cadence, and no drift figure is claimed. Both READMEs say so.

## W3-D18-01 — Sep18 actual observer startup

[Startup and recovered observer-error](evidence/2026-09-18-watcher-startup/README.md):
automatic07:00 WIB start, one inbox-confirmed critical alert at07:30, recovery07:35.
Snapshot ends09:05; no transaction, B/C crossing or full-window completion claim.

## Sep17 integrity reconciliation — accepted A-save proof

The Sep14 scheduled-save bundle again verifies against its original manifest.
The later #166 acceptance annotation is preserved [separately](evidence/2026-09-17-save-acceptance-reconciliation/README.md)
so the sealed README retains its original bytes. Acceptance in #130 remains valid;
no transaction or raw artifact was replaced. See the W3 closeout inventory report.

## W3-D18-03 — read-only capture preparation (2026-09-14)

[B/C raw capture bundles](evidence/2026-09-14-bc-capture-preparation/README.md): B and C before action, plus an explicitly marked B rehearsal. Five read-only calls per capture; full responses, stdout/stderr, provenance and checksums retained. Offline replay verified; none qualifies as actual crossing evidence. No transaction was produced. W3-D18-03 remains In progress for future event capture and acceptance.

## The evidence rule — read before recording anything

**Every transaction row needs two artifacts, not one:**

1. **The tx hash.**
2. **The full, unedited JSON RPC response** (committed under `docs/evidence/` or in the shared drive).

*(Until 2026-10-15 this was the three-artifact rule, and an explorer screenshot was the third. It was dropped in `AGENTS.md` hard rule 7 because the JSON already survives a reset (phase-2 decision Q6). Screenshots already on file stay, and the rows below that carry them are unchanged.)*

**Why:** Stellar testnet is periodically reset. A reset between our bump and the reviewer's check makes every explorer link in this file dead — the reviewer clicks and sees nothing, and the strongest evidence in the grant evaporates through no fault of ours. The hash alone is a pointer to a chain that may not exist at review time. The JSON is self-contained and survives it.

This costs about a minute per transaction if done at capture time and is unrecoverable if skipped. Do it from hash #1.

**Also check:** whether SDF has a testnet reset announced inside 2026-09-03 → 2026-10-02. If one lands mid-sprint, note the date here and re-verify every prior row.

## Status at a glance

> 📄 **For the assessor, read [`SUBMISSION-INDEX.md`](SUBMISSION-INDEX.md) instead
> of this file.** It maps each §6.1 item to the artifact that satisfies it, in
> §6.1's order, human-readable first. This page is the working tracker: complete,
> and denser than anyone grading needs.

> 📄 **The SOW is now in the repository** — [`docs/SOW.md`](SOW.md), source at [`docs/sow/`](sow/). Until 2026-09-22 every requirement below was a restatement of a document nobody here could open. The restatements were checked clause by clause against the source and were substantively accurate; **`alert screenshots` is verbatim.**
>
> 🔴 **§6.2 grades per DELIVERABLE, not per artifact** — three rows, each *Evidence Present / Partial / Missing*, assessed by the Ambassador Chapter Lead "with minimal technical expertise". **One missing evidence type pulls a whole deliverable to Partial.** Breadth beats depth in what remains.

**Measured 2026-09-30 after the demo video was published: all 13 of 13 evidence
types exist.** All three deliverables are Present on every §6.1 evidence item.
`pnpm check:sow` reported the same reading independently of this page. *(It was retired on 2026-10-15 by `PH2-E0-04`, after SOW 1 was submitted. That last reading is this table, and the script is readable at the `sow1-final` tag.)*

*Previously, measured 2026-09-24 after the npm publish: 12 of 13, with the demo
video the only absent type and Deliverable 3 at four of five.*

| Deliverable | Current evidence state |
|---|---|
| **1 — Core CLI** | ✅ **4 of 4.** Public repo, [`@evergreen-stellar/cli@0.1.1`](https://www.npmjs.com/package/@evergreen-stellar/cli/v/0.1.1), CLI screenshots and coverage report |
| **2 — Auto-Bump Engine** | **All four Deliverable 2 evidence items exist, and the capped policy-signer capability (`docs/POLICY-SIGNER.md`, Stage 2) is not available.** |
| **3 — Dashboard + CI + Docs** | ✅ **5 of 5.** Dashboard, Action, docs, npm link and the [demo video](https://youtu.be/MIv26uSiOAQ) — published 2026-09-30, 4m31s |

> **Deliverable 2 has two readings, and both are true** (noted 2026-10-15, `PH2-E0-03`).
>
> - **The gate read it Present** (`check:sow`, retired 2026-10-15). It counted evidence *types*. Its `D2.signer-guide` item passed when `docs/POLICY-SIGNER.md` was a real document rather than a self-declared stub. It was: a truthful guide to the plain funded-account path and its limits.
> - **The record reads the capability Partial.** `W3-D20-01` accepted Stage 2 as partial: the capped policy signer from SOW §4.1 is not delivered, for the protocol reason given in the [handover](B-D30-01-HANDOVER.md) (§6.2, point 1).
>
> §6.2 grades evidence items, so the submitted row is Present. The missing capability was disclosed rather than counted. **Do not read the gate's "Present" as "the policy signer shipped".** The guide exists; the capability does not.

**Historical snapshot measured 2026-09-22, ten days out: 7 of 13 evidence types
existed and 6 were absent.** The table below is retained as the dated gap record.

| Deliverable | Evidence required (SOW §6.1) | State |
|---|---|---|
| **1 — Core CLI** | Public repo, npm package, CLI screenshots showing TTL/archive prediction/cost, test coverage report | 🟡 **3 of 4.** Repo, screenshots ([13 PNGs](evidence/2026-09-14-d1-capture/README.md)) and coverage are met. ❌ **npm package unpublished** — `@evergreen-stellar/cli` returns 404 |
| **2 — Auto-Bump Engine** | Testnet `extendTTL` tx hashes, engine logs, alert screenshots, policy-signer setup guide | 🟡 **3 of 4.** Tx hashes, engine logs and [two original inbox alert screenshots](evidence/2026-09-22-alert-screenshots/README.md) are met. ❌ **`POLICY-SIGNER.md` is a self-declared stub**, untouched since 2026-09-08 |
| **3 — Dashboard + CI + Docs** | Live dashboard URL, published GitHub Action, 3–5 min demo video, docs, npm links | 🟡 **1 of 5.** Documentation exists. Dashboard URL serves a 2,356-byte placeholder; ❌ **zero `action.yml` repo-wide**; the demo has not been recorded; npm links are blocked on D1 |

> ⚠️ **The integrity gates were green while four requirements had no artifact at all.** `check:sow` now verifies completeness separately; this capture moves alert screenshots from absent to present without weakening any integrity gate.

## Deliverable 1 — readiness at the Sep 16 gate

**Handover, 2026-09-10.** Session 1 assembled D1 evidence through this date; Session 2 owns it from here. This section is the complete picture, including the requirements that are fine, so it can be picked up without asking anyone.

**SOW §6.1 requires, for Deliverable 1:** *"Public repo, published npm package, CLI screenshots showing TTL/archive prediction/cost, test coverage report."* Four requirements, quoted rather than paraphrased, and treated below as four separate rows because three are met and one is not.

| # | Requirement | State | Blocked behind | Unblocked by / when |
|---|---|---|---|---|
| 1 | Public repo | ✅ **Met** | — | [Fatihmaull/evergreen](https://github.com/Fatihmaull/evergreen), MIT, CI green |
| 2 | Published npm package | ❌ **Not met — and not a Sep 16 concern** | `W4-D27-02` | Rakha, ~Sep 29 |
| 3 | Screenshots: TTL / archive prediction / cost | ✅ **Met** | — | [Captured 2026-09-14](evidence/2026-09-14-d1-capture/README.md) on `main` at `00ba2a9`, human + `--json` |
| 4 | Test coverage report | ✅ **Met** | — | [Committed 2026-09-10](evidence/2026-09-10-coverage/README.md); floor enforced in CI from 2026-09-12 |

### 1 — Public repo ✅

Met and stable. Nothing to do.

### 2 — Published npm package ❌, and **nobody should panic at the gate**

All three packages are still `"private": true` at `0.0.0`. Publication is `W4-D27-02`, planned ~Sep 29.

**This is correct, not late.** The Sep 16 gate is the *CLI feature* gate; **Deliverable 1 is submitted on Oct 2**, and Sep 29 precedes that. A red row here on Sep 16 is the plan working. What *would* be a problem is the two admin tasks that gate it — `W4-D27-00` (npm 2FA) and `W4-D27-00b` (invite Rakha to the org, still **blocked on his npm username**) — which both sit on the same day as the publish they gate. `W2-D14-02c` pulls them into Week 2 for that reason.

The install path itself is proven: `W2-D14-02b`'s pack-and-install rehearsal found that `npx @evergreen-stellar/cli` would have returned a hard 404 for every user, because `cli` and `core` both declare `@evergreen-stellar/shared-types` as a runtime dependency while only two packages were going to be published. Fixed and re-verified on 2026-09-09. **`W4-D27-02` publishes three packages, in order.**

> 🔴 **Correction, 2026-09-25 — one package shipped, not three.** The sentence above
> was the plan on 2026-09-16 and is **not what happened.** The release became
> **binary-only**: `core` and `shared-types` are bundled into `dist/evergreen.mjs`
> and are **intentionally absent from the registry** — both return E404 by design,
> confirmed against npm on 2026-09-25. `scripts/check-publish-safety.mjs` now
> *enforces* that shape: it refuses a `main`, `types` or `exports` entry and pins
> `files` to exactly the binary and its source map. The prediction is left in place
> because this section is the Sep 16 gate record; this note is the departure.

### 3 — Screenshots showing TTL, archive prediction and cost ✅

**Captured 2026-09-14 — [`evidence/2026-09-14-d1-capture/`](evidence/2026-09-14-d1-capture/README.md).**
All four conditions below were met: the capture followed `W2-D9` and the #66 exit-code
amendment, they are real terminal screenshots, both `--json` and human-readable modes are
present, and they run against guinea-pig A.

Verified before acceptance rather than on sight, because the superseded set failed on a
stale build that looked correct: JSON carries `sharingStatus` / `blastRadiusAtLeast` / a
non-empty `issues` array and no `isShared`, human output reads `expires ~:` and never
`approx:`, all twelve TTL rows satisfy `endsAtLedger − observedAtLedger = remaining`, and
`rent + fees = total` in both modes. B and C were cross-checked against an independent
chain read. The bundle README explains the three things a reviewer would otherwise misread.

The record of what was required, kept because it is why the capture was delayed twice.
All three sub-parts are now in one capture:

| Sub-part | Exists? | Where / why not |
|---|---|---|
| **TTL** | ✅ **Captured 2026-09-14** (superseded set was stale) | [`2026-09-08-w1-review/`](evidence/2026-09-08-w1-review/README.md) captures the W1 **instance-only** scan. The CLI now reads four entry types, prints coverage, and its exit codes changed twice (ADR-006, then its amendment in #66). The artifact shows a CLI that no longer behaves that way. |
| **Archive prediction** | ✅ **Captured 2026-09-14** (was uncaptured) | Landed in #65 (`projectEnd` / `measureCadence`). Now printed as `expires ~:` with `(estimate — ledgers are the truth)` beside it; the `approx:` wording it replaced is what dated the superseded set. |
| **Cost** | **Yes — `evergreen scan <id> --cost` prints it** | `W2-D9` landed 2026-09-10, CLI wiring included. Total leads (*what leaves the account*), rent breaks out beneath, [validated to within ~18%](evidence/2026-09-10-rent-model-validation/README.md) of a real recorded fee and labelled as an estimate rather than a quote. **All three sub-parts of Row 3 exist in one command**, and `capture-1` is that command. |

**Cost was the binding item for this whole requirement, and the model half is now done.** `W2-D9` was Pending with nothing in flight on 2026-09-10 and was taken over rather than left, because without it there is no screenshot showing cost, ever — the same reason `W2-D13-03` batch scan was cut to protect it. **What remains is CLI wiring**: `estimateRent` needs a `--cost` path so a rent figure appears in human and `--json` output. Until that lands there is still nothing to screenshot. The validation data used: [`extendTTL-fees-guinea-pig-a.json`](../packages/core/test/fixtures/extendTTL-fees-guinea-pig-a.json), three measured extends with `rentFeeCharged` isolated from `resultMetaXdr`.

#### ✅ The four-entry-type command, verified 2026-09-12

**Checked before handing it over, because the `temporary` key was the risk.** Those keys were recorded on Sep 8, and temporary entries are *deleted* rather than archived — if it had lapsed, the four-type capture would not be reproducible from them and a fresh entry would be needed.

It has not lapsed: the `W1-D7-08` extend on Sep 9 carried the temporary entry to December along with the others. All four types return:

```bash
pnpm cli scan CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L \
  --keys-file docs/evidence/2026-09-08-scan-entry-types/data-keys.json
```

```
HEALTHY  instance    AAAABgAAAA…
HEALTHY  persistent  AAAABgAAAA…
HEALTHY  temporary   AAAABgAAAA…
HEALTHY  code        AAAAB8flXw…
```

Add `--cost --ledgers 518400` for the cost figure, and `--json` for the machine-readable capture. **Both output modes are needed** — §6.1 names both.

#### The recapture — once, and only once

**Do not recapture before `W2-D9` lands.** Capturing now produces a *third* superseded artifact.

Conditions, all four:

1. **After `W2-D9-01/02` lands**, so cost is actually in the output, and **after the exit codes settle** on #66's amendment.
2. **A real terminal screenshot** — not a rendered image of saved stdout. The current artifact is honestly labelled *"not a screenshot of a terminal application"*, which is to its credit, but **§6.1 says screenshots and a reviewer comparing the wording to the artifact should not have to accept a substitution.** It costs nothing to do properly once the CLI is final.
3. **Both `--json` and human-readable**, since the SOW names both output modes.
4. **Against guinea-pig A** (`CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L`), which now runs to ~2026-12-01 and will not archive under the reviewer.

### 4 — Test coverage report ✅

[Committed 2026-09-10](evidence/2026-09-10-coverage/README.md). **93.24% statements, 85.29% branches, 97.64% functions, 94.57% lines** — read from `coverage-report.txt` in that bundle.

> 🔴 **Corrected 2026-09-22.** This line read `93.95 / 85.71 / 98.85 / 95.28` from the day it was written (2026-09-12) until today. **All four numbers were inflated above the artifact the same sentence links to**, and `BACKLOG.md` quoted the artifact correctly the whole time, so the canonical list and the evidence index disagreed on a figure in the SOW §6.1 Deliverable 1 row. Later full-repo runs measured higher again (`94.32 / 90.10 / 95.06 / 96.47` on 2026-09-14; `94.31 / 90.32 / 94.40 / 96.42` on 2026-09-19) — **those are different runs, not this artifact**, and are not quoted here. There is no `check:coverage-quotes` guard; `check:cadence` covers only scheduler figures, and only in `.md`.

**Correction, 2026-09-12.** From Sep 10 to Sep 12 this section and the check-in deck both said the floor was *"enforced in CI"*. **It was not.** The thresholds were configured in `vitest.config.ts`, but `pnpm check` ran `vitest run` without `--coverage`, so they were never evaluated. Proved by setting `statements: 99.9` — impossible — and watching `pnpm check` pass clean.

Now genuinely enforced: `pnpm test` runs `--coverage`, and the gate was commissioned three ways — an impossible global floor, an impossible per-file floor, and deleting a test — each exiting non-zero.

**Per-file floors were added at the same time**, because a global number cannot see a new critical module landing at 0% while the global average stays healthy. That is not hypothetical: `rent-quoter.ts` sat at 0% under an 85% global. On its first run the per-file floor immediately found a second gap — the **synthetic-account default path**, the very thing that removed our hardcoded key from the published bundle, had no test at all.

### What "yes or no at the gate" means

On **Sep 16**, each of the four rows above gets a **yes or a no**. Not a projection, not a percentage, not "on track". **A "nearly" is a no.** Rows 1 and 2 are already decided — 1 is yes, 2 is a no that is expected and fine. Rows 3 and 4 are the live ones.

---

## Manual extension simulation — W2-D11-01

2026-09-10: [unsigned CLI simulation on A's instance](evidence/2026-09-10-manual-extend-simulation/README.md), exit 0. At ledger 4,601,296, remaining TTL 1,424,293 plus requested 1,000 resolved to 1,425,293; prepared fee 15,073 stroops. The bundle contains exact RPC request/response text, CLI JSON and stderr. The capture rejects all methods except Testnet network/entry reads and simulation. No signature or send occurred; the prepared hash is not a transaction receipt. **D11-02/03 live evidence remains Pending.**
## Storage advice — W2-D12-01

2026-09-10: [read-only A report](evidence/2026-09-10-storage-advice/README.md), actual CLI human and JSON runs, exit 0. Four entries produced three scoped recommendations; temporary TTL remained over 1.4 million ledgers despite its configured minimum of 720. Both output modes preserve that distinction and label historical rent separately from unavailable current quotes. Exact RPC responses are saved; no simulation or transaction. Broader D12-02 validation remains Pending.

## Broader storage advice validation — W2-D12-02

2026-09-11: [B/C and third-party Blend TestnetV2 evidence](evidence/2026-09-11-storage-advice-validation/README.md). Read-only known-key scans, publisher-pinned address/schema provenance, matching deployed Wasm, and offline replay. B/C has one shared-code finding with two consumers and correctly reports absent temporary keys; Blend reserve config/accounting recommendations remain conditional. No transaction, quote, contract invocation or claim of full storage coverage. A's prior capture is reused as dated evidence.

## Transaction hashes

### 2026-10-15 — Freighter prompt for a SAC `approve` (PH2-E3-06)

[Full record with the wallet-prompt log, Horizon records and screenshots](evidence/2026-10-15-freighter-approve-prompt/README.md). Three testnet transactions on the native XLM SAC, signed through Freighter 5.49.0 in a real browser by a throwaway account (`GC33TNWS…IQWN`), granting and then revoking an allowance for `GCEZBCVV…M26L`. A fourth prompt was rejected in the wallet and submitted nothing. Each row has the hash, the full Horizon record under `raw/` and an explorer screenshot.

| Run | Hash | What | Ledger | Fee charged |
|---|---|---|---|---|
| 1 | `e11b1eaba34dbe4f14580c14ab376a4fe7e05f5dfc677ac85a674d97194d8b74` | `approve` 500000000 | 5208465 | 90,709 stroops |
| 2 | `94eea4085c93add010d13ac2657bc1d1d070a081084203c9a9ebef5e8fae1593` | `approve` 300000000 over a live 500000000 | 5208478 | 5,728 stroops |
| 3 | `4140dc441de6ab2977cfbaa0802a8299ace145d0c72873564f52fa3b5f87b505` | `approve` 0, the revoke | 5208485 | 4,441 stroops |

Two earlier approve and revoke transactions (`aeefc103…ab3b6`, `fcc2ad77…baf6`) were signed with an in-memory throwaway key, not through Freighter. They are named in the README and say nothing about the wallet prompt.

### 2026-09-09 — guinea-pig A extended past the sprint (W1-D7-08)

[Full record with before/after RPC and Horizon confirmations](evidence/2026-09-09-guinea-pig-a-extend/README.md). Three `ExtendFootprintTTLOp` transactions from `evergreen-b` (`GDGAWY72…MASE`), which holds no authority over A and needs none.

| Entry | Hash | Before → after | Fee |
|---|---|---|---|
| instance | `f15efca7bfabed10df9ec61f5b2bcb2a8bdfdd53c16d574e0f56766b81db77c0` | 4,712,648 → **6,025,589** | 156,840 stroops |
| persistent | `f48b7e796f9727758de59b8864320033265daf4eff72a70dc9db7183350af787` | 4,712,658 → **6,025,595** | 106,308 stroops |
| temporary | `2963ac1e4cf818fe979dafba009d8d281424638779b0873df1a84e877f90d4fb` | 4,712,659 → **6,025,598** | 55,655 stroops |

All three `successful: true`, confirmed through Horizon rather than trusted from the CLI's success message. **Total 318,803 stroops ≈ 0.032 XLM for ~83 days**, taking all three entries to ~2026-12-01 so the evidence outlives the sprint. The shared `ContractCode` entry was deliberately **not** extended — A, B and C share it, so touching it would move both decay proofs; that is `W3-D18-02d`, due after Sep 25. B and C were verified unchanged immediately afterwards.

**This is a manual, disclosed extend, not an unattended-engine proof.** It belongs to the same category as the Sep 5 calibration extends: deliberate intervention, recorded as such. The unattended proof remains `W3-D18-02b`.

### 2026-09-08 — W1 review: scan snapshot and historical transaction recovery

[Evidence snapshot and complete recovered inventory](evidence/2026-09-08-w1-review/README.md), prepared for `W1-D7-03`. The compiled CLI read guinea-pig A at ledger **4,570,079**, with **142,569 ledgers remaining** and final live ledger **4,712,648**. Human and JSON commands both exited 0. [Scan image](evidence/2026-09-08-w1-review/scan-output.png) presents the actual saved stdout with metadata; raw output and commands accompany it.

The review recovered **19 historical Testnet transactions**: two experiment-account funding transactions, Wasm upload, A/B/C deployment and seeding, four permissionless extends, B/C calibration and the shared-code extension. The linked table gives every hash, full unedited RPC response and explorer screenshot. All 19 envelopes hash to their recorded transaction IDs; contract footprints match their labels. With the five earlier funding/boundary bundles below, the W1 inventory contains **24 unique transactions**.

**Capture timing disclosure:** these 19 transactions happened on Sep 5; their RPC responses and explorer pages were captured on Sep 8. They were missing from the evidence bundle and recovered before the data became unavailable. Original older captures are unchanged. No transaction was submitted during this review, and none of these manual calibration transactions is an unattended-engine proof.

### 2026-09-05 — Testnet account setup (W1-D4-02)

Two account-funding transactions, with original RPC responses and explorer captures. Account roles and public keys are recorded in [SETUP.md](SETUP.md#testnet-accounts).

| Task | Action / signer | Tx hash | Full RPC JSON | Explorer screenshot |
|---|---|---|---|---|
| W1-D4-02 | Create bot account with 20 XLM Testnet / developer key | `f07dd5cafb40ea3466f6d59955c6e04158d3df2c0a684ed3cd790676e3f5be29` | [SUCCESS response](evidence/2026-09-05-testnet-setup/bot-funding-transaction.json) | [Screenshot](evidence/2026-09-05-testnet-setup/bot-funding-explorer.jpg) |
| W1-D4-02 | Friendbot funds developer account | `1af342f683e3a754cca7b3bfc8f41be995fb33fef77ddca48a1bf0ce77e76114` | [SUCCESS response](evidence/2026-09-05-testnet-setup/dev-funding-transaction.json) | [Screenshot](evidence/2026-09-05-testnet-setup/dev-funding-explorer.jpg) |

### 2026-09-06 — TTL boundary repeat (W1-D4-13)

The existing isolated contract was reseeded after its old temporary entry was confirmed absent. The prior run remains inconclusive and unchanged. This transaction calls `seed`; it is not an `extendTTL` or unattended-engine proof. **Exact boundary confirmed:** the entry is [present at L = 4,529,810](evidence/2026-09-06-ttl-boundary/boundary-ledger-4529810.json), when remaining TTL is zero, and [absent at L+1 = 4,529,811](evidence/2026-09-06-ttl-boundary/boundary-ledger-4529811.json). Offline replay of 412 distinct ledger responses confirms the result. [Experiment and verification record](evidence/2026-09-06-ttl-boundary/README.md).

| Task | Action / signer | Tx hash | Full RPC JSON | Explorer screenshot |
|---|---|---|---|---|
| W1-D4-13 | Reseed isolated fixture / developer key | `8617c2f39f39d27a88ef8577e23e0b06ad1f2354fba906b6f04f6dfc72a3e34a` | [SUCCESS response](evidence/2026-09-06-ttl-boundary/boundary-seed-transaction.json), [initial entry](evidence/2026-09-06-ttl-boundary/boundary-initial-entry.json) | [Screenshot](evidence/2026-09-06-ttl-boundary/boundary-seed-explorer.jpg) |

### 2026-09-05 — First TTL boundary observation (W1-D4-13)

The first isolated lifetime was not observed at its boundary and remains **inconclusive**. All 189 raw samples are preserved; see the [experiment record](evidence/2026-09-05-ttl-boundary/README.md). Funding evidence is handled separately in setup PR #20.

| Task | Action / signer | Tx hash | Full RPC JSON | Explorer screenshot |
|---|---|---|---|---|
| W1-D4-13 | Deploy isolated boundary instance / developer key | `34099447d179f0039b811295b7a40b313324a73dbe2ca101825c7214b2b0dc19` | [SUCCESS response](evidence/2026-09-05-ttl-boundary/boundary-deploy-transaction.json) | [Screenshot](evidence/2026-09-05-ttl-boundary/boundary-deploy-explorer.jpg) |
| W1-D4-13 | Seed first temporary entry / developer key | `12650a38e3751c4e185dc173c5c0735e11a76b5a889f7ef95704af5692a42b9c` | [SUCCESS response](evidence/2026-09-05-ttl-boundary/boundary-seed-transaction.json), [initial entry](evidence/2026-09-05-ttl-boundary/boundary-initial-entry.json) | [Screenshot](evidence/2026-09-05-ttl-boundary/boundary-seed-explorer.jpg) |

Add the row the moment you see the hash. `Signer` records which signing path produced it — Stage 1 (plain funded account) or Stage 2 (capped policy signer) — so evidence captured before and after Stage 2 lands reads as a progression rather than a contradiction.

| Date | Task | What it proves | Contract | Signer | Tx hash | JSON | Screenshot |
|---|---|---|---|---|---|---|---|
| 2026-09-12 | W2-D11-02 | manual CLI instance extension succeeded; expiry +1,002 ledgers | guinea-pig A instance | Rakha dev key | [e18e0822…](https://stellar.expert/explorer/testnet/tx/e18e0822d7131b6dc4ffb0953d880baf91135bc0e7a1e3ee40b4ea5071a4115a) | [Full SUCCESS RPC](evidence/2026-09-12-manual-extend-proof/live/14-getTransaction-response.json) | [Screenshot](evidence/2026-09-12-manual-extend-proof/explorer.jpg) |
| | W3-D19-03 | `extendTTL` via the scoped policy signer (headless) | | Stage 2 | | ⬜ | ⬜ |
| 2026-09-14 | **W3-D18-02a** | **unattended bump — threshold proof** | guinea-pig A | Stage 1 | [dae63da8…](https://stellar.expert/explorer/testnet/tx/dae63da8bd42dde7ca8a72ac9ff99f7d7179cc505819db337253843e60369128) | [Full SUCCESS RPC](evidence/2026-09-14-scheduled-a-save/README.md) | [Screenshot](evidence/2026-09-14-scheduled-a-save/explorer.jpg) |
| | **W3-D18-02b** | **natural-decay proof — detection + guard refusal; B is NOT bumped** | guinea-pig B `CCYGO7KQ…LTTQ` | Stage 1 | *(crossing ~Sep 20 12:00 UTC, expiry ~Sep 21 12:00 UTC)* | ⬜ | ⬜ |
| | **W3-D18-02c** | *spare* — natural-decay proof, staggered | guinea-pig C `CCLW55OI…33FL` | Stage 1 | *(due ~Sep 25 12:00 UTC)* | ⬜ | ⬜ |

### ⚠️ Disclosure: guinea-pig B's TTL was deliberately calibrated

**Read this before the proof, not after.** Guinea-pig B's proof has three stages: deployment/seeding → **manual initial calibration by us** → the future engine's unattended extend. Calibration itself used three separate extend transactions; the shared code was extended again while preparing C. Those calibration transactions are not staging, and we would rather explain it here than have a reviewer wonder.

On **2026-09-05**, immediately after deploying B, we performed **one calibration round comprising three extend transactions** to place its threshold crossing inside the observation window. Its instance and persistent entries were left to age; the shared code was extended again while preparing C, as recorded below.

| | |
|---|---|
| Contract | `CCYGO7KQ6FCAZBZAUWAPCAX4RBDIPZK4BJR2KGKISEIGARTJPB7KLTTQ` |
| Deployed | 2026-09-05, ledger ≈ 4,512,936 |
| Calibrating extend | +280,747 ledgers, applied to instance, code, and persistent entries |
| Tx hashes | instance `54117bd95783ef3d9f19d6caf9831064243fd85ddece3421bbc3a8606757fbb1` · persistent `a99a93bfc7af5bfd783a53f1f3fb04880c9fa74d3194f827490c3e7f8d7b7390` · code `9731d135f7a0a3c645eafb93efa971f946a6d786355d9c341ee3179364c38554` |
| Resulting `liveUntilLedgerSeq` | 4,793,687 / 4,793,688 / 4,793,689 |
| Projected threshold crossing | ledger ≈ 4,776,407 → **2026-09-20 ~12:00 UTC** at a 17,280-ledger (24h) threshold |
| Interventions after calibration | B instance/persistent entries were left alone. The shared Wasm was extended again while preparing C on Sep 5; see the recovered inventory. |

**Why this was necessary.** A freshly deployed persistent entry gets ≈120,928 ledgers ≈ 7 days (measured, `W1-D4-04b`). B deployed on Sep 5 would have archived around Sep 12 — roughly eight days *before* the proof it exists for. Left uncalibrated, there would have been nothing to save.

**Why it does not weaken the claim.** Every contract has some initial TTL. Choosing it deliberately is experimental control, not interference with the process being demonstrated. The claim under test is unchanged and unassisted:

> TTL fell below the threshold with nobody intervening, and the engine extended it unattended.

The ledger rate was measured, not assumed — exactly 5.000 s/ledger over a 100,000-ledger sample, i.e. 17,280 ledgers/day.

**One entry was deliberately left alone.** B's *temporary* entry was not calibrated and was deleted about an hour after deployment, as temporary entries are meant to be. See the storage-type note in `docs/SOROBAN-PRIMER.md`.

### Guinea-pig C — the staggered spare

C (`CCLW55OIEDHKS5DHDGEA3B2F2ZVOTRXZIOPO36SCMHNQV3VQEGRR33FL`) was deployed the same day and calibrated the same way, crossing **2026-09-25 ~12:00 UTC** — five days after B.

It exists because a single unrecoverable date protecting a never-cut proof is one point of failure. If B's window is missed, C is still ahead of us with room before the Oct 2 deadline. If B's proof lands, C is recorded here as an unused spare.

Same disclosure applies: C was deployed, seeded and calibrated on 2026-09-05, with separate instance and persistent extends plus a shared-code extension; hashes and complete artifacts are in the recovered inventory. No later interventions are claimed. **B and C have different crossing dates — do not read them interchangeably.**

One thing worth stating because it is not obvious: B and C were deployed from the same Wasm and therefore **share a single `ContractCode` ledger entry**. It was extended past the whole sprint (to ~2026-10-19) so it drives neither crossing; each contract's crossing is governed by its own instance and persistent entries.

### The two unattended-bump proofs are not interchangeable

**`W3-D18-02a` — threshold proof (insurance, banked early ~Sep 17).** Set the bump threshold *above* the contract's current TTL and the engine fires on its next scheduled run. Proves the engine detects and bumps, unattended, on a real cron. Cheap, repeatable, available on demand.

**`W3-D18-02b` — natural-decay proof (the compelling one).** Guinea-pig B was deployed and initially calibrated on **2026-09-05 (W1-D4-04c)** and left to age so its TTL decays toward the threshold on its own.

🔴 **B is NOT saved. B expires, deliberately, and the engine refuses to touch it.** Corrected 2026-09-19: this paragraph said it *"proves a contract that would otherwise have been archived was saved"*, which is the opposite of what `W3-D18-02b` decided and of what [`SEP-20-PREFLIGHT.md` §6](SEP-20-PREFLIGHT.md) instructs. **A save and an expiry on the same contract are mutually exclusive**, and the repo asked for both — so A carries the save (threshold raised above its remaining TTL) and B carries the decay.

Three proofs come out of B's sequence, and none of them is a bump: **detection works** on a contract that decayed on its own, **the write guard refuses a real protected subject live**, and **the decay is real**. That is the version that survives a skeptical reader, because the refusal is falsifiable and a save on a contract we also control is not.

Whether B is achievable depends on the TTL floors measured at `W1-D4-04b` (recorded in `docs/SOROBAN-PRIMER.md`). If the floor is longer than the sprint, say so in STATUS.md and ship A as the proof, described honestly.

> 🔴 **Guinea-pig B must stay OUT of the engine's watched-contract config — permanently, not "until the moment of proof".** There is no later moment at which it is correct to put B in the config: the proof IS the refusal. This line previously read *"until the moment of proof"*, which invited exactly the bump it warns against. If B lands in the config the engine will dutifully bump it and destroy the very thing it was deployed to demonstrate. The config file carries a comment saying so; `docs/SETUP.md` repeats it. Losing this to an accidental bump would be an entirely self-inflicted way to lose the strongest evidence in the grant.

## Scheduler runtime evidence — `W1-D5-03`

2026-09-06: [local runtime record](evidence/2026-09-06-scheduler-smoke/README.md) and [unedited script stdout](evidence/2026-09-06-scheduler-smoke/local-run.jsonl) show SDK 17.0.1 on Node 24.13.0 reading guinea-pig A's instance from Testnet. At ledger **4,530,578**, `liveUntilLedgerSeq` was **4,712,648**, leaving **182,070 ledgers**. These are derived script logs, not raw RPC responses. The probe submitted no transaction.

Preparation merged in [PR #24](https://github.com/Fatihmaull/evergreen/pull/24) on 2026-09-07, tracking [Issue #23](https://github.com/Fatihmaull/evergreen/issues/23).

2026-09-07: manual GitHub run [34110254224](https://github.com/Fatihmaull/evergreen/actions/runs/34110254224), event `workflow_dispatch`, succeeded on `main` at `5509c44e37be3bf51d1ef2ec0c8e8f109f605eb2`. Node **24.20.0** / SDK **17.0.1** read A at ledger **4,550,479**, with **162,169 ledgers** remaining. See the [GitHub runtime record, full logs, and metadata](evidence/2026-09-07-scheduler-runs/README.md).

2026-09-07: genuine scheduled run [34111732199](https://github.com/Fatihmaull/evergreen/actions/runs/34111732199), event `schedule`, also succeeded on the same commit. At 10:30:10 UTC, it read A at ledger **4,550,684**, with **161,964 ledgers** remaining. The same [runtime record](evidence/2026-09-07-scheduler-runs/README.md) includes its full log and GitHub run/job metadata, with event and run ID verified against the script output.

**Scheduler smoke proof complete:** the hosted read path ran manually and automatically. Exported evidence is published for review in [PR #27](https://github.com/Fatihmaull/evergreen/pull/27); Issue #23 was closed when PR #27 merged. No transaction was submitted. A single scheduled read does not prove a guaranteed cadence, engine behavior, or an unattended bump.

## Email provider readiness — `W1-D5-04`

2026-09-07: one Resend email was accepted (HTTP 200) at **2026-09-07T11:28:15.674Z**, email ID **`88711fc1-58ea-4e1a-bfb1-862bdfe32f7e`**. The recipient separately confirmed inbox receipt. The [email record and unchanged sanitized stdout](evidence/2026-09-07-email-smoke/README.md) preserve both parts of that evidence, with their limits stated explicitly. This is one local provider-readiness proof, not engine alerting or delivery reliability.

2026-09-08 follow-up: [Issue #37](https://github.com/Fatihmaull/evergreen/issues/37#issuecomment-5573281589) accepts the existing proof. The probe and nine offline tests are integrated from the preserved local branch; [setup instructions](SETUP.md#local-email-smoke--w1-d5-04) describe the preview/send commands. No new email or Stellar transaction is needed for integration. The three-artifact transaction rule does not apply to this email; later engine success/failure alerts require separate evidence.

### W3 EmailChannel live test — W3-D17-01

2026-09-14: the published W3 EmailChannel sent one explicitly authorized diagnostic email through Resend. HTTP 200; email ID `7c9ac428-8a6c-43e6-936e-5d774aa88462`, accepted at `2026-09-14T05:45:24.973Z`. [Live channel evidence](evidence/2026-09-14-email-channel-live/README.md). Rakha separately confirmed “Sudah masuk inbox”; the confirmation is recorded alongside the original accepted result. This is a real channel transport test, not automatic engine alert proof; no Stellar transaction was made.



## Local persistence and Workers compatibility — `W1-D6-04`

2026-09-08: [local experiment record](evidence/2026-09-08-persistence-spike/README.md) preserves eight successful PostgreSQL checks plus a controlled database-unavailable failure. Separate processes contend for the same entry; one receives the claim. Lease generation, pending-state protection, rollback and durable history are verified with synthetic data. A bounded local Workers runtime also imported SDK 17.0.1 and read Testnet A successfully. These are database and read-path proofs, not an unattended bump, hosted database test or Cloudflare deployment. No transaction was signed or submitted; synthetic hashes are not chain evidence. Neon is the accepted W4 target under PR #48; hosted validation is deferred until after the Sep 20 proof. The spike remains unused by the engine, with pending reconciliation and failed-outcome storage documented as adoption prerequisites in the linked record.

## Where evidence lives — resolved 2026-09-07 (`W1-D5-06`)

The original plan called for a shared cloud drive. **In practice we have been committing evidence into the repository under `docs/evidence/<date>-<topic>/`, and that is the better default** — so it is now the rule, not the accident:

- **It is versioned and reviewable.** Evidence arrives through a PR, gets read, and cannot be edited afterwards without a commit.
- **It survives a testnet reset**, which is the entire reason for the evidence rule above. A cloud drive does too, but only if somebody remembers to upload.
- **It cannot drift from the claim it supports**, because the claim and the artifact land in the same commit.
- **A grant reviewer can see it without being granted access to anything.**

**Use the shared drive only for what genuinely does not belong in git:** the demo video, and any single artifact above roughly 5 MB. Link those from here.

**Size check.** The evidence tree is small — raw JSON compresses well and screenshots are the bulk. Re-check at each week gate; if it approaches a size that makes cloning unpleasant, move screenshots to the drive and keep the JSON in-repo, since the JSON is the part that must be diffable.

## Screenshots

Store ordinary evidence in the repository; use the shared drive only for the large artifacts described above.

| Date | Task | Shot | Link |
|---|---|---|---|
| 2026-09-08 | W1-D7-03 | working instance scan against Testnet; presentation of captured stdout | [Image and raw record](evidence/2026-09-08-w1-review/README.md#working-scan) |
| 2026-09-12 | W2-D11-03 | TTL before/after a manual extend | [Before](evidence/2026-09-12-manual-extend-proof/before.jpg) · [After](evidence/2026-09-12-manual-extend-proof/after.jpg) |
| | W2-D14-03 | CLI output (human + `--json`), coverage report | |
| 2026-09-22 | W3-D17-03 | original inbox alerts: confirmed extension + critical shared-code refusal | [Screenshots and source bindings](evidence/2026-09-22-alert-screenshots/README.md) |
| | W3-D18-03 | engine run logs on the scheduler | |
| | W4-D24-02 | dashboard: public scan of an arbitrary contract | |
| | W4-D24-02 | dashboard: bump history with real data | |
| | W4-D25-03 | `evergreen-check` failing run + passing run | |

## Published artifacts

| Artifact | URL | Published |
|---|---|---|
| GitHub repo | [Fatihmaull/evergreen](https://github.com/Fatihmaull/evergreen) | ✅ Public |
| npm — `cli` current | [`@evergreen-stellar/cli@0.1.1`](https://www.npmjs.com/package/@evergreen-stellar/cli/v/0.1.1) | ✅ 2026-09-27; [publication readback](evidence/2026-09-27-cli-0.1.1-published/README.md) |
| npm — `cli` original | [`@evergreen-stellar/cli@0.1.0`](https://www.npmjs.com/package/@evergreen-stellar/cli/v/0.1.0) | ✅ 2026-09-24; immutable historical version |
| GitHub CLI release | [`cli-v0.1.0`](https://github.com/Fatihmaull/evergreen/releases/tag/cli-v0.1.0) | ✅ 2026-09-27; annotated tag peels to npm `0.1.0` source `3d2ffa5`; the later npm `0.1.1` patch is separate and does not change this release |
| npm — `core` | — | ⛔ **Deliberately not published.** Bundled into the CLI binary; `check:publish` refuses a library entry point, so unbundled `tsc` output cannot become a public runtime surface. E404 is the intended state, confirmed 2026-09-25 |
| npm — `shared-types` | — | ⛔ Same — bundled, never published |
| GitHub Action | [`action.yml`](../action.yml) · [a green run and a red run](https://github.com/Fatihmaull/evergreen/actions/runs/36095411235) | ✅ composite action on `main`; red job at exit 1 |
| Dashboard hosting | [evergreen-stellar.pages.dev/dashboard/](https://evergreen-stellar.pages.dev/dashboard/) | ✅ Live read-only dashboard. No wallet, no signup, no write path *Keputusan lama, diganti oleh #364 (2026-10-22)* |
| Demo video (3–5 min) | [**Watch it — 4 min 31 s**](https://youtu.be/MIv26uSiOAQ) | ✅ 2026-09-30; public on YouTube, opens with **no account** — verified with an unauthenticated request, not from a signed-in browser. A byte-identical copy is kept in-repo at [`demo-v1`](https://github.com/Fatihmaull/evergreen/releases/tag/demo-v1), SHA-256 `9f0f751f…2903a` |
| Docs site / README | [Documentation](https://evergreen-stellar.pages.dev/docs/) · [README](../README.md) | ✅ Live docs site and repository README |

> ### ✅ Settled 2026-09-30 — the two constraints the link above had to satisfy
>
> **Both are met**, and the reasoning is kept rather than deleted: it is why the link
> is on YouTube and not on the five other hosts this project publishes to.
>
> Read from `scripts/check-sow-completeness.mjs:250`. **The only way to learn them
> otherwise is to fail the gate**, which is a poor way to find out on Oct 1.
>
> **1. The URL must be on one of five hosts, or the gate stays red with a perfectly
> good link in place:** `youtu.be`, `youtube.com`, `vimeo.com`, `drive.google.com`,
> `loom.com`. A working Dropbox, WeTransfer or self-hosted link does not match the
> pattern and does not count.
>
> **2. It must open with no account.** The assessor arrives from outside the project
> with nothing signed in. **`drive.google.com` is the trap: it is on the allow-list
> and defaults to restricted**, so it is the one host that passes the machine check
> and fails the human one.
>
> **Recommendation: unlisted YouTube.** It is the only option that satisfies both
> sides with no sharing setting to get wrong — on the allow-list, and public without
> sign-in by default rather than by configuration.
>
> **Verify before committing the link: open it in a private window.** Not the same
> browser you uploaded from.
>
> And the timing, because it is the part that surprises people: `check:sow` reads
> *this file* and nothing else. **Record → edit → upload → link is four steps and
> only the fourth one moves the gate.** A video finished Monday evening and linked
> Tuesday morning still meets a blocked repository.
>
> **How it actually went:** the cut was finished 2026-09-30 13:49 UTC and the link
> landed the same day, ~7 hours before `HARD_FAIL_FROM` (2026-10-01T00:00Z). The
> hard-fail date was never reached with a gap open, so it blocked nothing — which is
> what a forcing function looks like when it works.

## Weekly evidence snapshots

A short review at each week's gate — what exists, what's missing, what's at risk.

- **W1 (prepared Sep 8; gate planned Sep 9):** [Review and handoff](W1-REVIEW.md), [scan snapshot and recovered evidence](evidence/2026-09-08-w1-review/README.md). The shared review issue [#44](https://github.com/Fatihmaull/evergreen/issues/44) closed on Sep 9; the former "remains tracked" wording was stale.
- **W2 (captured Sep 12; gate planned Sep 16):** [Review](W2-REVIEW.md), [snapshot #2](evidence/2026-09-12-w2-review/README.md). The old pending label was an index error, not missing evidence.
- **W3 (gate planned Sep 23):** snapshot #3 was not produced; W3-D21-01 remains in progress. The [W3 inventory](evidence/2026-09-17-w3-inventory/README.md) and later B/C captures are separate evidence, not a backdated review.
- **W4 (pre-gate read Sep 29; gate planned Sep 30):** [Review](W4-REVIEW.md), [snapshot #4](evidence/2026-09-29-w4-review/README.md). That read recorded Deliverable 3 as Partial; the condition it named — a public demo-video link — was met on 2026-09-30, and Deliverable 3 is now Present.

## Reviewer walkthrough

Written at B-D29-02. One page, non-technical, letting the reviewer verify all three deliverables in under 10 minutes: click here, see this; run this one command, see that; watch minute 2:30 of the video.

- [x] Draft written — [submission walkthrough](SUBMISSION-WALKTHROUGH.md)
- [ ] Tested on someone who hasn't seen the project

### W1 scan exit-code migration — 2026-09-09

The W1-D7-01 milestone exit-code checks record the implementation at capture time. Under W2-D8-03 / [ADR-006](adr/ADR-006-scan-health-exit-codes.md), bare `evergreen scan <id>` without data-key coverage returns 3 even when instance/code are healthy. The historical captures are unchanged; their exit values are not the current interface. `--no-data-keys` is an unverified caller assertion and must not be used merely to silence incomplete coverage.

### W2-D8-04 — Unique ledger keys and known consumers (2026-09-09)

[Read-only B/C evidence](evidence/2026-09-09-scan-dedup/README.md) captures input B, C, B at ledger 4,586,511 and returns two unique contracts, two instances and one shared code entry with both consumers. Entry requests contain 2 keys then 1 key, with no duplicate read. Raw requests/responses, compiled/source hashes, output and checksums are retained. Additional-data coverage remains unknown (health helper 3); no transaction or calibration change occurred. This is core API evidence, not a multi-contract CLI feature or a new drift run.

## W2-D11-02 — controlled A-instance live extension (2026-09-12 Jakarta)

Confirmed one Testnet transaction at 2026-09-11 19:41 UTC (2026-09-12 02:41 Asia/Jakarta): [`e18e0822d7131b6dc4ffb0953d880baf91135bc0e7a1e3ee40b4ea5071a4115a`](https://stellar.expert/explorer/testnet/tx/e18e0822d7131b6dc4ffb0953d880baf91135bc0e7a1e3ee40b4ea5071a4115a). A instance only; +1,000 requested, target 1,400,168, envelope fee 15,073 stroops (cap 25,000). CLI confirmed expiry 6,025,589 → 6,026,591. [Full unedited RPC responses](evidence/2026-09-12-manual-extend-proof/live/) and [CLI result](evidence/2026-09-12-manual-extend-proof/live-result.json) saved immediately. Completed artifacts: [explorer](evidence/2026-09-12-manual-extend-proof/explorer.jpg), [before scan](evidence/2026-09-12-manual-extend-proof/before.jpg), [after scan](evidence/2026-09-12-manual-extend-proof/after.jpg), [offline verification](evidence/2026-09-12-manual-extend-proof/verification.json). Actual charged fee decoded from raw resultXdr is 5,064 stroops (0.0005064 XLM); all five B/C/shared-code control expiries remained unchanged. [Full proof](evidence/2026-09-12-manual-extend-proof/README.md) is complete on this evidence branch, pending review/publication. No retry or second transaction.

## Evidence verification integrity — W2-D14-04 / #107

The manual-extension and storage-advice verifier commands now verify every SHA256SUMS entry before inspecting claims, and do not rewrite the recorded results. Run the existing entry point from the repository checkout; a changed/missing file or invalid manifest exits nonzero. [Implementation and validation](W2-D14-04-INTEGRITY.md). Raw RPC, screenshots and recorded outcomes are unchanged; only verifier tooling and its own checksum entries change. This is a tooling correction, not another chain transaction.

## 2026-09-14 — scheduled A save (W3-D16-01 / W3-D17-04 / W3-D18-02a)

Transaction `dae63da8bd42dde7ca8a72ac9ff99f7d7179cc505819db337253843e60369128` succeeded at ledger 4,670,261 from a local user-systemd timer. A instance expiry 6,026,591 → 6,370,261. [Raw RPC, signature/receipt/TTL verifier and actual explorer screenshot](evidence/2026-09-14-scheduled-a-save/README.md). Success/liveness inbox receipt confirmed by Rakha. Raised threshold 1,500,000 and target 1,700,000: not natural decay. B/C/shared controls unchanged and independently checked by Fatih in #149. Source snapshot remains 32670fe; later #152/#154 fixes are not retroactively claimed as that build. Shared platform acceptance stays #130; failure evidence is separately reviewed in [#146](https://github.com/Fatihmaull/evergreen/pull/146).

The two original delivered messages were opened again on 2026-09-22 and retained as
[mailbox screenshots](evidence/2026-09-22-alert-screenshots/README.md). Their visible
subjects and bodies match the source intents and Resend IDs in the Sep14 bundle. No
message was resent and the original confirmation record remains unchanged.

- W3-D15-02b upload Testnet transaction: `cc8210e69acdd13b54236614fcd3deae1ae6b4bf7e00d7371afc43b39741cb94`. Intent and full RPC in [temporary policy evidence](evidence/2026-09-15-temporary-policy/). Receipt and explorer screenshot captured; see the evidence README.

- W3-D15-02b deploy Testnet transaction: `5b0dd7ac565a82457f1a033cb490042717e109267344afe868c0960581d43b28`. Intent and full RPC in [temporary policy evidence](evidence/2026-09-15-temporary-policy/). Receipt and explorer screenshot captured; see the evidence README.

- W3-D15-02b seed Testnet transaction: `e893648c48b276af3fcd15ac0705899113de3c7d6a8e01b3034547adb18c3067`. Intent and full RPC in [temporary policy evidence](evidence/2026-09-15-temporary-policy/). Receipt and explorer screenshot captured; see the evidence README.

- W3-D15-02b temporary extension: `c696f477bd50ecaa0574d557c2981aac6c28646cf1e71c7e07dcfae4decdb8fd`; full raw RPC in [evidence](evidence/2026-09-15-temporary-policy/). Receipt and explorer screenshot captured; see the evidence README.

## 2026-10-22 — router-contract spike (PH2-E4-07)

Verdict **instance + code only**: one invocation and one user signature took the fee and extended another contract's instance and code. Persistent data was not extended, and no host function can extend it. Instance + code came to 99.21% of the simulated rent on the spike subject. Full record, and the full raw `getTransaction` JSON for every hash below: [router spike evidence](evidence/2026-10-22-router-spike/README.md).

- Subject Wasm upload: `055c68a8faa9ed2fb3e07b33a1dd7d533cfc82d137c26a87e6fae9a9c692e859`
- Subject deploy: `0de1e3ca5c3feaa2ae1bdec9d54dbf0bb476810a37eac6af61df9a11690a4fce`
- Router Wasm upload: `0ff73efba27f241635eb9e0e41f9b9b54f936388ff13e0eb46688e47bb694ec4`
- Router deploy: `f4f2a6a59d33b6a5a88f32a1bb4067ac070e2437144d66ac439e9a9a20d19e3b`
- Subject seed: `1cf2ce3780c734c93eab675b6fcc9b1d75415cec0f2025caa696f0f1661cc086`
- Router `fee_and_extend` (fee + extend, one signature): `3c1122353a0d881667e7ae6c44c024590c8c094113aaf1ab8ad5132b461de24a`
