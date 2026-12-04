# Custody statement (PH2-E4-06)

> **DRAFT. Not approved, not final, not quotable.** Fatih approves the final text. `PH2-E4-06` is not ticked in `BACKLOG.md`. `PH2-E4-02` has landed on preview ([#649](https://github.com/Fatihmaull/evergreen/pull/649)); this statement still waits on Fatih's approval.
>
> **How to read this draft.** Every fact below cites the file it came from. [#382](https://github.com/Fatihmaull/evergreen/pull/382), the `PH2-E4-02` fee-refund spike, merged on 2026-10-26, and its result is folded in below. The hosted money path is live on preview and dry-run in production (see *Status of the hosted flow*). A statement about the router's final deployment stays **`undetermined`** until `PH2-E4-03` and `PH2-E4-08` land. Nothing here is copy for the site: `web-reference/design-language/claims-and-copy.md` allows custody wording only in the words of the *approved* statement.
>
> **Where this file lives.** `BACKLOG.md` `PH2-E4-06` names no location, and #380 lists "where the statement is published (docs page path)" as open. This draft uses `docs/CUSTODY.md`, following the upper-case file names in `docs/` (`docs/POLICY-SIGNER.md`, `docs/ACTION-GUIDE.md`). Moving it is a path change only.
>
> **Verified against** `origin/main` at `33547087dc8d65d62d666b8bac5f21ffa5ebaae8` (2026-12-04).

## 1. What Evergreen custodies

**No user balance.** Evergreen holds no user balance, account or deposit. ADR-007 rejected a "custodial prepay" option for exactly that reason (`docs/adr/ADR-007-allowance-funded-hosted-engine.md`, *Options considered*: option A is custodial prepay; option B, the chosen one, says "Evergreen never holds a user balance"). Email recovers an account, never funds: "Funds were never ours to recover" (`docs/adr/ADR-008-authentication.md`, *Recovery*).

**No authority over any contract.** `extendTTL` is permissionless, so Evergreen never needs authority over a user's contract (`AGENTS.md` hard rule 4, and the note under hard rule 3: a wallet signature authorises a payment, never access).

**What Evergreen does hold, stated exactly:**

| Held | What it is | Source |
|---|---|---|
| **The engine's float** | The balance of the engine's own funded account: Evergreen's money, "a hot, expendable key", funded to a capped amount. The **cap is `undetermined`** (`PH2-E4-03`). | `AGENTS.md` hard rule 4; `docs/adr/ADR-007-allowance-funded-hosted-engine.md` *Consequences* |
| **XLM pulled for one job, in transit** | In the hosted flow the engine pulls `rent + fee` with one `transfer_from` into the engine account, then extends from that account. Between the pull and the extend (and a refund, if one is due), that job's XLM sits in the engine account. This is the one moment Evergreen's account holds a user's XLM. The unused part is reconciled and refunded from the engine pool. **#382 answered ADR-007's `[to verify]` on testnet:** the protocol returns the unused refundable resource fee, rent included, to the transaction's source. In all 13 transactions the source was charged `feeCharged`, never the declared fee. So pulling the declared maximum covers the extend, and the margin only guards a retry that re-simulates (Fatih accepted Rakha's recommendation on #385, 2026-10-26). Reconcile records what was **charged**, not declared. **The retry margin on testnet is 100,000 stroops** (`ALLOWANCE_RETRY_MARGIN_STROOPS` on the preview scheduler, `apps/scheduler/wrangler.jsonc`; decided 2026-11-23, `BACKLOG.md` `PH2-E4-02`). Nothing has been measured on mainnet. | `docs/adr/ADR-007` *The flow for one hosted action*, steps 2 to 5; *Shortfall*; `docs/evidence/2026-10-21-fee-refund-spike/README.md` |
| **Collected fees** | Fees accumulate in the engine account until a sweep to treasury. The sweep interval and the float cap are still **`undetermined`** (`PH2-E4-03`). Preview has a provisional sweep buffer of 20,000,000 stroops, and the sweep stays dry-run (`SWEEP_MODE` unset, `apps/scheduler/wrangler.jsonc`). | `docs/adr/ADR-007` flow step 6; `BACKLOG.md` `PH2-E4-03`; `apps/scheduler/wrangler.jsonc` |
| **Account data** | Email address and linked wallet addresses, plus observation and allowance history. Accounts are **"deactivated and can be reactivated by email"**, and the data stays stored. The privacy statement this implies is a separate document and is `undetermined`. | `docs/API.md` §10; `docs/adr/ADR-008-authentication.md` line 82 and the 2026-10-22 log entry |

**The router holds nothing.** `fee_and_extend` moves the fee from the payer to the treasury and extends the target. It "holds no funds, has no admin, no upgrade and no withdraw path" (`router/contract/src/lib.rs` module doc), and the test `takes_fee_to_treasury_and_extends_instance_and_code` asserts the router's balance is `0` (`router/contract/src/test.rs`).

**Evergreen never pays another party's rent.** The user pays their own rent (`AGENTS.md` hard rule 5; ADR-007 *The invariant that survives from ADR-004*). The shortfall rule exists to keep it true: the pull carries a margin, so the engine never pays part of a user's rent (`docs/adr/ADR-007` *Shortfall*). The router never pays rent either: rent is charged to the transaction's source account, the user (`router/contract/src/lib.rs`). That the zero-subsidy property holds in the real flow is what DoD-2 measures from the fee ledger (`docs/API.md` §7). **On preview it has started, and it is not closed.** The DoD-2 window opened with the first preview job (`phase-2/PHASE2-PLAN.md`). Production stays dry-run, so zero-subsidy for the hosted flow is **partial: preview only**. `PH2-E4-01` and `PH2-E4-02` are `[~]` in `BACKLOG.md`.

**Network fees are a different matter, stated plainly.** The engine account is the source of the pull, the extend and any refund, so it pays each transaction's network fee up front. A **failed** attempt keeps its non-refundable fee: 1,315 stroops for a failed extend on testnet (#382, transaction #5). **Network fees are never billed to the user** (Fatih, 2026-10-28): the user pays the rent plus the Evergreen fee, and the fee is what covers the engine's network costs (`PH2-E5-03`: the fixed network cost is about 18,400 stroops per action, simulated on mainnet, which is why the provisional fee has a 25,000-stroop minimum). **If the pull succeeded and the extend finally failed, the user is refunded in full, fee included**, and Evergreen absorbs its network cost for that job (about 8,000 to 12,400 stroops) as an operating cost. That is not a rent subsidy. It is not rent, and no user pays for another user's. A per-user failure rate is tracked (`PH2-E4-05`), so abuse of the full refund would be visible.

**Status of the hosted flow.** Partially on preview, not on production. `PH2-E4-02` (preflight, one pull, extend, reconcile, and a full refund when the extend finally fails) landed via [#649](https://github.com/Fatihmaull/evergreen/pull/649) and is live on the preview scheduler: `apps/scheduler/wrangler.jsonc` sets `HOSTED_MODE=live` for preview only, and `apps/scheduler/src/hosted-run.ts` honours that only together with a valid `ENGINE_SECRET`. Production sets neither, so it stays dry-run until DoD-2. The first preview testnet job is `15f87fd6-2860-42cd-89ae-427d2bf68962` (2026-11-23 13:30 UTC; `BACKLOG.md` `PH2-E4-02`). `PH2-E4-01`'s tenant plan remains the read-only grouping (`packages/engine/src/tenants.ts`, #440). The card stays `[~]`. The router (§4) is a separate testnet fee path.

## 2. Who signs what

| Signer | Signs | Never signs | Source |
|---|---|---|---|
| **The user's wallet** | The allowance `approve(engine, cap, live_until_ledger)`. The revoke, `approve(0)`. The wallet-link challenge. The router call `fee_and_extend` as `payer`. | Anything for another user. | ADR-007 *Option B*; `docs/API.md` §4 (wallet linking, revoke next to unlink); `router/contract/src/lib.rs` (`payer.require_auth()`) |
| **The engine key** (Evergreen) | `transfer_from` within a signed allowance, `ExtendFootprintTTL`, a refund from the engine pool, the fee sweep to treasury. "Anything beyond that list is a security regression requiring explicit human sign-off." | An `approve` (needs the holder), a change to any allowance's expiry, anything for a user without a live allowance. | `AGENTS.md` hard rule 4; `docs/evidence/2026-10-14-sac-allowance-spike/README.md` §6 |
| **The challenge-signing key** (the API Worker secret `CHALLENGE_SIGNING_KEY`) | Wallet-link challenges only. Distinct from the engine and treasury keys, and unfunded. | Transactions that move XLM. The API "never signs or submits anything" for XLM. | `docs/API.md` §4 and §8; `docs/adr/ADR-008-authentication.md` |
| **The treasury key** | Nothing on any server. The sweep only sends *to* the treasury, so it never needs this key. Testnet key: in Fatih's OS secure store. Mainnet key: to be generated offline on a hardware wallet before `PH2-E5-02`, **not yet done: `undetermined`**. | | `docs/adr/ADR-007` flow step 6; `BACKLOG.md` `PH2-E4-03` |
| **An email session** | Nothing that moves XLM. "Nothing that moves XLM is ever authorised by an email session." | | `docs/adr/ADR-008-authentication.md` *The wallet is authority over money*; `docs/API.md` §4, §7 |

Self-hosted CLI and engine: the self-hoster supplies their own funded testnet payer account and keeps the key; the CLI and self-hosted engine are fee-free (`docs/POLICY-SIGNER.md` *What Stage1 provides*; ADR-007 *The fee rule*). Submitting is opt-in: dry-run is the default (`AGENTS.md` hard rule 6). The CLI's `extend` refuses mainnet until DoD-2 is met (`BACKLOG.md` `PH2-E1-04`, done via #343). The policy signer is not available (`docs/POLICY-SIGNER.md`), so no claim is made that the engine key is capped by a signer: the cap is on the money, at the token layer.

## 3. Permissions and limits

### 3.1 Allowance path (hosted autopilot)

An allowance is one `approve` the user signs: capped, expiring, revocable in one transaction (ADR-007 *Option B*; spike §3).

If an attacker holds the engine key, they get exactly (spike §6, ADR-007 *Consequences*):
1. **the engine float**, the whole balance of the engine's own account (cap: **`undetermined`**, `PH2-E4-03`);
2. **plus, for every user at once, the remaining allowance** until its `live_until_ledger`.

They **cannot**, each tested on testnet (spike §3 and §6, evidence tx `41fd6270…b2f8`):
- raise an allowance (`approve` needs the holder);
- extend an allowance's expiry (the stored `live_until_ledger` governs, not the entry's TTL);
- revive an expired allowance (temporary entries are deleted at expiry);
- reach any balance beyond the approved amount;
- act after a revoke (`approve(0)`, one transaction).

**Caveats, stated plainly:**
- **The bound is the sum of all outstanding allowances**, not any single one. A compromise drains every live allowance at once (spike §6; ADR-007).
- **The float risk is unchanged by the allowance design.** It is a hot key with Evergreen's own money (spike §6).
- **The daily limit is not an account-level brake.** One-click "Extend now" is limited to `EXTEND_NOW_PER_USER_CONTRACT_PER_DAY = 1` per (user, contract) in a rolling 24 hours (`apps/api/wrangler.jsonc`, both environments; `docs/API.md` §7; core `EXTEND_NOW_DAILY_LIMIT` is 1 in `packages/core/src/hosted-job.ts`). It was 3 until 2026-11-24. A session takeover's ceiling per 24 hours is `1 × (that user's autopilot-enabled contracts) × perJobMaxStroops`, capped by the allowance and by each item's `per30DaysMaxStroops` (`docs/API.md` §7). `checkBudget` (`packages/engine/src/tenants.ts`) is called by the read-only tenant run (`packages/engine/src/tenant-run.ts`) and by the scheduler's hosted stage (`apps/scheduler/src/hosted-run.ts` passes `(estimate) => checkBudget(item, estimate)` into `runHostedJob`). `packages/core/src/pull-amount.ts` does not call it: `pullAmountStroops` is the estimate `packages/engine/src/money-path.ts` hands to that callback, and `preflightHostedJob` refuses any verdict other than `'ok'` (`packages/core/src/hosted-job.ts`). On the live preview path the per-job cap and the 30-day cap are enforced. **The allowance remains the real ceiling.** Extend-now announces a notice through `dispatchUserAlertEvent` (`apps/api/src/jobs/mount.ts`); whether that email is sent still follows `ALERTS_SEND`. Do not describe "the daily limit" as a per-account limit.
- **Reactivating an account by email does not re-enable autopilot** (`docs/API.md` §10; ADR-008). **What the code does, as of this draft:** reactivation turns autopilot off on every watch item in the same statement (#454) and stamps `users.reactivated_at` (migration 0004, #456). A wallet linked at or before the last reactivation does not count as a payer until the user signs its challenge again (#471 in the API, #457 in the engine's tenant plan).
- A new `approve` **replaces** the cap rather than adding to it (ADR-007 *Consequences*).
- **Default allowance cap and expiry the dashboard proposes: `undetermined`.** The cap-sizing estimate can use the provisional fee (`PH2-E5-03`, below), so the proposed cap is itself provisional (`docs/API.md` §7).

### 3.2 Router path (no allowance)

One transaction, one signature (`docs/adr/ADR-009-router-scope-and-fee-destination.md`). `fee_and_extend(payer, fee, target, threshold, extend_to)` (`router/contract/src/lib.rs`):
- requires the **payer's** authorisation (tests `refuses_without_payer_auth`, `another_signer_cannot_spend_the_payers_balance`);
- sends the fee to the one treasury address stored at deploy; no argument names a destination (`the_caller_cannot_redirect_the_fee`);
- refuses a negative fee and `threshold > extend_to` (`refuses_a_negative_fee_and_moves_nothing`, `refuses_threshold_above_extend_to`);
- if the fee cannot be paid, the whole call fails and nothing is extended (`an_unaffordable_fee_fails_the_whole_call_and_extends_nothing`);
- extends the target's **instance and code only**, never its persistent or temporary data (`never_extends_the_targets_persistent_or_temporary_data`).

**Permanent by construction.** The fee token and treasury are set once, by `__constructor(fee_token, treasury)`. The contract has no admin, upgrade, withdraw or setter function (`router/README.md`; `router/contract/src/lib.rs` module doc). A different treasury means a new deployment. The constructor refuses the router itself as treasury (`refuses_the_router_itself_as_treasury`).

**Limits to state, not hide:**
- **The router does not keep persistent data alive.** For a user without an allowance, persistent data can still be archived. **This statement may not call a contract "fully safe", or anything equivalent, for such a user** (ADR-009 §1a; `PH2-E4-06` is named there). The instance-and-code share was 99.21% on one spike subject; on real contracts it is **`undetermined`** (ADR-009 *Context*).
- **The fee is voluntary on-chain.** The router accepts `fee == 0`; it then skips the transfer and still extends. The UI and CLI send the agreed fee; anyone calling the router directly can pay 0 (ADR-009 decision 3; `zero_fee_extends_without_a_transfer`). Free extension is available without Evergreen anyway: `extendTTL` is permissionless (ADR-007 *A fee can never be a toll on the chain*).
- **The router is unaudited.** An audit is part of `PH2-E4-08` (`BACKLOG.md`), and **a written router audit is a precondition of `PH2-E5-02`, before any immutable contract goes to mainnet** (Fatih, 2026-10-26, #414). No mainnet router has been deployed, even for measurement. The audit status of the final deployment is **`undetermined`**.

## 4. Treasury and deployments

- **Testnet treasury:** `GD7LISFDUOWIVEW3FX452FIGARVRACPTHXVJ42XOBHMJMOQAPIRRMMRZ` (`BACKLOG.md` `PH2-E4-03`; ADR-007 flow step 6).
- **Testnet router:** `CAADZRZBFZ4BQQYWID6LTPRVQCWR4R7L4EGJ6CBXEBPF2BJGGRUU6YM3`, constructed with that treasury (`docs/EVIDENCE.md` § PH2-E4-08). The testnet router is **not** the production router.
- **Mainnet treasury: `undetermined`.** **Mainnet router: `undetermined`** (`docs/EVIDENCE.md`; ADR-009 *Consequences*: the production router cannot ship before `PH2-E4-03` fixes the treasury address). Phase 2 is testnet only until DoD-2 (`AGENTS.md` hard rule 1; `docs/API.md` §2 and §8).
- **Fee: PROVISIONAL, not final, not quotable.** `max(2% × the rent actually charged, 25,000 stroops)` per hosted action (Fatih, 2026-10-27, #414). It was set from read-only mainnet simulation plus #382's measured ratios, with no mainnet transactions (Fatih, 2026-10-26), and is re-measured with real transactions in `PH2-E5-02`, after the router audit. `PH2-E5-03` stays open until Fatih confirms it final. **The router path** (one signature, no allowance) is **2% of rent with no minimum** (Fatih, 2026-10-28), because the user pays the network fees there as the transaction's source. It replaces the fixed 0.1 XLM used on testnet, and on-chain it stays voluntary (ADR-009 decision 3). Both are in `packages/core/src/fee.ts`.
- **The "one revenue destination" claim** (ADR-007: all fees fund development, no profit split) is a decision record, not something the chain enforces.

## 5. Open items

| Item | Blocked on |
|---|---|
| Hosted fee path: pull, margin, reconcile, refund | **Landed on preview** via #649. Testnet margin is 100,000 stroops. Production stays dry-run until DoD-2 |
| ~~Whether the protocol refunds the unused refundable fee~~ | **Answered by #382 (merged 2026-10-26):** yes, rent included; reconcile records charged |
| Per-item 30-day budget | **Enforced on the live preview path.** `checkBudget` runs in `apps/scheduler/src/hosted-run.ts`; preflight refuses a non-`ok` verdict. `packages/core/src/pull-amount.ts` supplies the estimate and does not call `checkBudget`. The read-only tenant run still only reports |
| Float cap, refund headroom, sweep schedule | `PH2-E4-03` |
| Mainnet treasury address and hardware-wallet generation | `PH2-E4-03`, before `PH2-E5-02` |
| Final router deployment, its audit, the mainnet router | `PH2-E4-08`, `PH2-E4-03` |
| Zero-subsidy on the hosted flow | **Partial: preview.** The DoD-2 window is open (`phase-2/PHASE2-PLAN.md`). Production is dry-run |
| Default allowance cap and expiry | `PH2-E3-05`, `PH2-E5-03` |
| Fee: provisional value is set; final value | Fatih's confirmation at `PH2-E5-02` |
| Privacy statement for stored email, wallets and history | not assigned in `BACKLOG.md`: `undetermined` |
| Publication path and the exact quotable wording | Fatih's approval |
