# 2026-12-01/02: CANZ autopilot refused 35 times on preview

**Status: facts read from Neon preview on 2026-12-02 ~01:40 UTC. Fatih chose option A of the DoD-2 counting rule below on 2026-12-02 (02:28 UTC); it is recorded in `phase-2/PHASE2-PLAN.md`.** The plan says outright that this rule is undefined: *"Whether a clean pre-flight abort (a user's empty balance, alerted) counts as a failure is not defined"* (`phase-2/PHASE2-PLAN.md`, Measurability).

## What happened

Contract `CANZ…XL6L` ("testing v1", user `1050d91b`, payer `GAHV…HLD3`). Its settings were: act below 3,100,000, extend to 3,110,000, per job 500,000 stroops, retry margin 100,000. The table counts autopilot jobs per day.

| UTC | Jobs | Outcome |
|---|---|---|
| 28 Nov 19:00 → 1 Dec 03:00 | 6 | all `extended`, books balanced; simulated rent 312k–330k |
| 1 Dec 17:00 → 18:15 | 6 | `preflight-failed`, reason `allowance-short` |
| 1 Dec 18:30 → 2 Dec 01:30 | 29 | `preflight-failed`, reason `budget` |

Since the window started (23 Nov 13:30 UTC) there have been 49 autopilot jobs for this item: 14 `extended` and 35 `preflight-failed`. **Nothing was pulled** by any refused job, and no refund or subsidy was involved.

## Why the rent "rose" from 287k to 547k

It did not rise on its own. **The rent rose because nothing extended the contract.** Each job extends the contract back up to 3,110,000 ledgers left. Normally a job fires just under 3,100,000, so it buys about 10,000 ledgers, which costs roughly 290k–330k stroops of rent. Once the 17:00 job was refused, the contract kept decaying by 180 ledgers per 15-minute tick. Each retry therefore had to buy more ledgers, and the simulated rent grew by about 6,500 stroops per tick: 344,480 at 17:00, then 546,636 at 01:30. The slow drift from 286k to 330k over the previous days is the same effect plus normal testnet rent variation.

The chain of causes:
1. **17:00: `allowance-short`.** The SAC `allowance(GAHV…, engine)` read was below that job's pull of about 469k. From the fee ledger, GAHV's pulls since the payer switch total 2,218,928 stroops. Against the 4,819,020 read on 28 Nov, that leaves about 2.6M, which would have been enough. **So either the allowance expired (its `live_until` ledger passed), or it was re-approved lower.** This container cannot read testnet RPC, so the cause is **undetermined** here. The /allowance/ page shows the expiry ledger.
2. **18:30: `budget`.** The estimate (rent + fee 25,000 + margin 100,000) crossed the per-job cap: 377,364 + 125,000 = 502,364 > 500,000. The budget check runs before the allowance check, so the reason changed even though the allowance was probably still short.
3. **The per-job cap had about 10% headroom** over a normal pull (about 455k against 500k). Any delay of a few ticks therefore turns into a budget refusal.

**Protection was never at risk.** The contract had about 3.09M ledgers left, roughly 178 days. "Zero missed protections" holds: no watched entry was archived.

## Engine change: back off after a user-side refusal

Before this change, the scheduler enqueued a new job every tick, and each one was refused for the same reason. `apps/scheduler/src/refusal-hold.ts` now skips enqueueing a due item whose latest autopilot job was refused for a user-side reason with the same payer:
- **`budget`:** held while that job's own estimate is still over the item's per-job cap or the rest of its 30-day budget. Raising the cap releases the item on the next tick. After 6 hours it runs once anyway, so the user sees a fresh estimate.
- **`allowance-short` / `balance-short`:** retried once per hour (4 ticks). A new approve or a top-up is not visible in the database.
- Everything else is not held: engine-side reasons, a new payer, or no recorded reason.

With this rule, the night above would have written 4 refused rows (17:00, 18:00, 19:00, 01:00) instead of 35. The tick log's `scheduler.money` gains `held`.

## DoD-2 counting (decided by Fatih, 2026-12-02: option A)

| Option | Rule | This window today |
|---|---|---|
| **A (chosen)** | A job refused at preflight for a **user-side** reason (`budget`, `allowance-short`, `balance-short`) moved no XLM, and the user can fix it. It is reported as a separate "refused by the user's limits" count, by episode, and is **not** an engine failure. Engine-side refusals (`simulation-failed`, `margin-unset`) and failed or refunded jobs still count. The zero-missed-protection rule stays as written. | 14/14 engine-run jobs succeeded; 2 refusal episodes |
| B | Every job row counts | 14/49 = 29%, so DoD-2 fails |
| C | Each refusal episode counts as one failed job | 14/16 = 88%, so DoD-2 fails |

Caveat for option A: the plan's wording says *"a user's empty balance, **alerted**"*. On preview `ALERTS_SEND` is not `send`, so the user got no email for these refusals. Under A, the user alert for preflight refusals has to be live before the window closes.
