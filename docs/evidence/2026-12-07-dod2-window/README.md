# DoD-2 window: measured result (2026-11-23 13:30 UTC to 2026-12-07 13:30 UTC)

Read by CEF on 2026-12-08 from the **preview** Neon branch (`br-billowing-waterfall-aoa9ok0v`), where DoD-2 is measured (`phase-2/PHASE2-PLAN.md`, DoD-2). Read-only SELECTs. The queries are below, so anyone can re-run them. No testnet reset happened in the window, so no days are excluded.

## Summary

| Clause | Threshold | Measured | Verdict |
|---|---|---|---|
| Autopilot jobs succeed | ≥ 99% (below 100 jobs: zero failures) | 23 of 23 counted jobs `extended` (21 autopilot, 2 extend-now). 0 `failed`, 0 `refunded`, 0 left `pulled` | **Met** |
| Pulls whose extend finally failed are refunded | 100% | No such pull (0 failed extends) | **Met** (nothing to refund) |
| Zero subsidy | Every job: `evergreen-fee` ≥ its `network-fee` | Smallest margin 14,536 stroops. 0 jobs subsidised | **Met** |
| Books balance | Every pulling job: pull = rent + fee + refund | 23 of 23 balance exactly | **Met** |
| Float never above its cap | Hosted float ≤ 20,000,000 stroops (provisional cap, #689) | Peak 506,995 stroops (0.0507 XLM, 2.5% of the cap), at the close | **Met** |
| Zero missed protections | No watched entry archived while its allowance was valid and funded | The only autopilot contract (CANZ…XL6L) stayed `healthy` in all 947 observations. Lowest TTL seen: 2,712,529 ledgers | **Met** |
| Scheduler gap | 4 × worst gap < lowest act threshold in use | 1,340 ticks, 0 not `ok`. Worst gap 360 ledgers (30 min 20 s). 4 × 360 = 1,440 < 3,100,000 | **Met** |

User-side pre-flight refusals are not failures (Fatih, 2026-12-02, #712). There were **38** of them, in **3 episodes**, and none moved XLM:
1. `allowance-short`: 6 jobs, 2026-12-01 17:00–18:15 UTC. The allowance likely expired. See [`2026-12-02-canz-preflight-refusals`](../2026-12-02-canz-preflight-refusals/README.md).
2. `budget`: 31 jobs, 2026-12-01 18:30 to 2026-12-02 07:45 UTC. Rent grew past the 0.05 XLM Per job cap. Fatih raised the caps, and Extend now ran at 12:42 UTC.
3. `budget`: 1 job, 2026-12-03 10:00 UTC. This one was **deliberate**: a one-tick test (Per job set to 1 stroop, restored before the next tick) to prove the refusal email. The email was sent at 10:30 UTC and landed in the user's Gmail inbox. That meets the condition on the 2026-12-02 decision: users are alerted before the window closes.

No engine-side refusals (`simulation-failed`, `margin-unset`) happened in the window.

## Money, whole window (stroops)

| | Autopilot (21) | Extend now (2) | Total |
|---|---:|---:|---:|
| Pulled from the user | 20,086,316 | 1,283,898 | **21,370,214** |
| Rent paid to the network | 15,005,777 | 898,875 | **15,904,652** |
| Evergreen fee | 697,667 | 50,000 | **747,667** |
| Refunded to the user (margin) | 4,382,872 | 335,023 | **4,717,895** |
| Engine network fees (evidence, not billed) | | | **240,672** |

Pulled = rent + fee + refund: 15,904,652 + 747,667 + 4,717,895 = 21,370,214.

**Note on job `15f87fd6` (the first job).** Its extend `network-fee` row predates #661 and includes its rent (9,883,312). The raw view `fee_ledger_job_subsidy` therefore still flags it as `subsidised`. Its true network fee is 10,464, as the plan already records, and that is what the subsidy and float checks use. Every other job is clean in the raw view.

## Float

Hosted float = pulls in flight + Σ `evergreen-fee` − Σ `network-fee` (plan, float clause). Nothing was swept (`SWEEP_MODE` dry-run), and no job was left `pulled`, so the in-flight term is 0. Every job's fee is at least its network fee, so the running sum never goes down. Its lowest point was 187,203 after the first job, and its peak was **506,995 at the close**. The cap is 20,000,000.

**For the cap revisit (`PH2-E4-03`, due after the window).** The float retained 0.05 XLM over 14 days, 23 jobs and one contract. A network fee of about 10,464 stroops per job means 2 XLM of buffer covers about 95 jobs of fees. This window says nothing about scale: there was one autopilot contract. The 2 XLM buffer was never near binding.

## Not judged here

These DoD-2 clauses are outside this database read. Their owners report them:
- Every failure mode alerts both user and operator (`PH2-E4-05`). The refusal email (F1/F2) is proven above. Other modes: see `docs/PH2-E4-05-FAILURE-MODES.md`.
- A Neon backup restore has been exercised (`PH2-E0-12`).
- The engine and treasury keys are separate (`PH2-E4-03`).
- A cold reader, an external beta user, onboards from the docs (`B-D31-03`).
- DoD-1 is met, there is no open P0/P1, and every incident has a postmortem.

## Queries

Window bounds: `created_at >= '2026-11-23T13:30:00Z' AND created_at < '2026-12-07T13:30:00Z'`, `network = 'testnet'`.

```sql
-- Jobs and books by status and kind
WITH w AS (SELECT id, kind, status FROM jobs WHERE network='testnet' AND created_at >= '2026-11-23T13:30:00Z' AND created_at < '2026-12-07T13:30:00Z'),
b AS (SELECT w.id, w.kind, w.status,
  coalesce(sum(f.amount::numeric) FILTER (WHERE f.kind='pull'),0) pull,
  coalesce(sum(f.amount::numeric) FILTER (WHERE f.kind='rent'),0) rent,
  coalesce(sum(f.amount::numeric) FILTER (WHERE f.kind='evergreen-fee'),0) fee,
  coalesce(sum(f.amount::numeric) FILTER (WHERE f.kind='refund'),0) refund
  FROM w LEFT JOIN fee_ledger f ON f.job_id=w.id GROUP BY 1,2,3)
SELECT status, kind, count(*), sum(pull), sum(rent), sum(fee), sum(refund),
  count(*) FILTER (WHERE pull>0 AND pull <> rent+fee+refund) AS unbalanced
FROM b GROUP BY 1,2;

-- Subsidy margin and running float (15f87fd6's network fee corrected to 10,464)
WITH b AS (SELECT j.id, j.created_at,
  coalesce(sum(f.amount::numeric) FILTER (WHERE f.kind='evergreen-fee'),0) fee,
  CASE WHEN j.id::text LIKE '15f87fd6%' THEN 10464
       ELSE coalesce(sum(f.amount::numeric) FILTER (WHERE f.kind='network-fee'),0) END netfee
  FROM jobs j LEFT JOIN fee_ledger f ON f.job_id=j.id
  WHERE j.network='testnet' AND j.created_at >= '2026-11-23T13:30:00Z' AND j.created_at < '2026-12-07T13:30:00Z'
    AND j.status <> 'preflight-failed' GROUP BY 1,2),
c AS (SELECT *, sum(fee-netfee) OVER (ORDER BY created_at) run FROM b)
SELECT count(*), sum(fee), sum(netfee), min(fee-netfee) AS min_margin, max(run) AS max_float FROM c;

-- Scheduler ticks and worst gap
WITH t AS (SELECT ok, observed_ledger - lag(observed_ledger) OVER (ORDER BY ticked_at) gap
  FROM scheduler_ticks WHERE ticked_at >= '2026-11-23T13:30:00Z' AND ticked_at < '2026-12-07T13:30:00Z')
SELECT count(*), count(*) FILTER (WHERE ok IS NOT TRUE), max(gap) FROM t;
```
