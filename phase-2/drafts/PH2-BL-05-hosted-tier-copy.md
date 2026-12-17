# PH2-BL-05 — landing copy for the paid hosted tier (DRAFT)

**Status: draft for Fatih's review. Not wired to any page, and it must not be.**
This file lives under `phase-2/`, which the site build does not read. Nothing
here is published by merging it.

**Why it cannot ship today.** `web-reference/design-language/claims-and-copy.md`
holds the rule, and four of its rows apply. Each is quoted by what it says, and
none of them is lifted yet.

| Row | What it forbids | Where this draft stands |
|---|---|---|
| Fees, prices, percentages, billing | a fee number "appears only after Fatih sets it (`PH2-E5-03`) **and it ships**" | The number is **provisional** (`packages/core/src/fee.ts`) and `PH2-E5-03` stays open, so this draft still must not publish it. The function is used on preview: see the ledger |
| "Non-custodial", "zero-privilege", "no keys" | any use outside the **public custody statement Fatih approves** (`PH2-E4-06`), quoted, not paraphrased | That statement is a draft (#423), not approved. **This draft does not use the word**, nor a paraphrase of it. The allowance model is described by its mechanics instead |
| Any mainnet reference, path or promise | naming mainnet writes or autopilot before DoD-2 (`PH2-E5-02`) and launch (`PH2-E5-04`) | The copy says **testnet only**. It does not say "until" anything, because "until" is a promise |
| A daemon, uptime, "always on" | an uptime figure, or "always on" | The copy says **scheduled** and gives no figure. Preview stage 2 is live (`HOSTED_MODE=live`); production stays dry-run. No uptime figure either way |

Fatih reviews the copy before it merges anywhere that publishes, and
`claims-and-copy.md` itself is one of the files only Fatih edits.

---

## The copy

### Section on the landing page, beneath the thesis

> **Let it watch for you.**
>
> Evergreen is open source. The command line, the GitHub Action and a
> self-hosted engine are MIT-licensed, and Evergreen charges nothing for any of
> them. Extending a contract's life is permissionless on Stellar: anyone can do
> it, with this tool or with the `stellar` CLI.
>
> The hosted tier is for people who would rather not run the schedule
> themselves. It is **testnet only**.
>
> **How it is paid for.** You sign one allowance from your own wallet: a cap and
> an expiry you choose. Evergreen can draw on your funds only through that
> allowance, only for the rent and the fee, and only until it expires. You can
> revoke it whenever you like. A new allowance **replaces** the old one rather
> than adding to it, and the screen where you sign says so.
>
> **What it costs.** For each extension Evergreen runs for you, the fee is 2% of
> the rent charged, with a minimum of 25,000 stroops (0.0025 XLM). The minimum
> only applies below 0.125 XLM of rent. **This figure is provisional.** It is
> re-measured before it is final.
>
> **A real example.** Extending a large contract entry for the first time cost
> 28.9 XLM of rent on testnet. The hosted fee on that extension would be
> 0.578 XLM.
>
> **If an extension fails.** When Evergreen has drawn your funds and the
> extension still fails, the whole amount is refunded, fee included.
>
> Evergreen pays the network fee of a refunded failed attempt itself, as
> ADR-007 sets out (`docs/adr/ADR-007-allowance-funded-hosted-engine.md`).
>
> The fee pays for the convenience of having it done on a schedule. It is not a
> toll on the chain.

### Fee worked examples (computed with `hostedFeeStroops`, not by hand)

| Rent charged | Hosted fee |
|---|---|
| 0.01 XLM | 0.0025 XLM (the minimum) |
| 0.1 XLM | 0.0025 XLM (the minimum) |
| 0.125 XLM | 0.0025 XLM (the two are equal here) |
| 1 XLM | 0.02 XLM |

The table is optional on the page. If it appears, it must be generated from
`hostedFeeStroops` at build time, never typed, for the same reason no ledger is
typed into a page (`futureEnd`, #337).

---

## The claims ledger: every sentence, its source, and whether the code does it

"Claim nothing the code doesn't do" is the instruction. This is the check.
Rows that used to say no are re-read against `origin/main` below. Preview and
production are not the same answer.

| Claim in the copy | Source | Does code do it today? |
|---|---|---|
| The CLI, the Action and a self-hosted engine are MIT, with no fee | Q10, Q21; `claims-and-copy.md` says "Open source, MIT" may be said now | **Yes.** Nothing charges in any of them |
| Extension is permissionless | measured in `W1-D4-06` (two independent accounts, no auth entries); `docs/SOROBAN-PRIMER.md` | **Yes**, measured on testnet |
| You sign one allowance: a cap and an expiry | ADR-007; spike #297, four limits measured | The chain side **yes** (spike). The approve screen **exists**: `apps/web/src/lib/allowance-approve.ts`, wired from `apps/web/src/pages/allowance.ts`. Cap sizing is `apps/web/src/lib/allowance-cap.ts`. **Live on testnet** (spender and the 100,000-stroop margin set; `BACKLOG.md` `PH2-E3-05`, 2026-11-23). The card stays `[~]`: the history route is still not served, and a Freighter click is still open |
| Evergreen draws on funds only through that allowance, only for rent and fee | ADR-007; `AGENTS.md` hard rule 4 as amended | **Yes on preview.** `PH2-E4-02` landed via #649: `packages/engine/src/money-path.ts` pulls rent + fee + margin with one `transfer_from`, and `apps/scheduler/src/hosted-run.ts` runs that path when `HOSTED_MODE=live` with `ENGINE_SECRET`. Production sets neither (`apps/scheduler/wrangler.jsonc`), so production stays dry-run |
| You can revoke it | `approve(0)`; `GET /wallets/{account}/allowance` | The chain side **yes**. The revoke screen **exists** (`/allowance/`, #567), and `/login/` says unlinking does not revoke (#569, #574). The testnet spender is set (`BACKLOG.md` `PH2-E3-05`, 2026-11-23), so an allowance to the engine can exist on testnet. The history route is still not served, so a missing `GET /wallets/{account}/allowance` stays undetermined |
| A new allowance replaces the old one | spike #297 (measured: one allowance per user–spender pair); `apps/web/src/pages/allowance.mjs` | **Yes.** Protocol behaviour, and the approve screen says a new approve replaces the cap and does not add to it |
| Fee = 2% of rent charged, minimum 25,000 stroops | `packages/core/src/fee.ts` `PROVISIONAL_HOSTED_FEE`; ADR-007 amendment; K11 | The **formula is used**, still **provisional** (`PH2-E5-03` open). Callers: `apps/web/src/lib/allowance-cap.ts`, `allowance-review.ts` and `allowance-view.ts`; `packages/engine/src/money-path.ts` (`hostedFeeStroops(charged)` at reconcile); `apps/api/src/alerts/refusal-alert.ts`. `packages/core/src/pull-amount.ts` says the pull fee is an estimate and the final fee is `hostedFeeStroops(charged rent)`. That is what reconcile does, so "2% of the rent charged" matches the code. The first preview job charged a fee of 197,667 stroops (`BACKLOG.md` `PH2-E4-02`) |
| The minimum binds only below 0.125 XLM | 25,000 ÷ 2% = 1,250,000 stroops | **Yes**, arithmetic, and the examples above come from the function |
| The figure is provisional | `fee.ts` header; ADR-007 | **Yes**, and the copy must keep saying so |
| A failed extension refunds the whole pull, fee included | ADR-007 step 5 (Fatih, #414); `packages/engine/src/money-path.ts` | **Yes on preview.** When the extend did not succeed, reconcile refunds the whole pull (`excess = pull`). `PH2-E4-02` landed via #649. Production stays dry-run, so this has not run there |
| It runs on a schedule | `PH2-E4-04`; `apps/scheduler/src/hosted-run.ts`; `apps/scheduler/wrangler.jsonc` | **Yes on preview, not on production.** Stage 2 is `hosted-run.ts`. Preview sets `HOSTED_MODE=live` (and a cron `*/15` since 2026-11-23). `parseHostedConfig` stays dry-run unless that value is exactly `live` and `ENGINE_SECRET` is valid. Production sets neither, so a production tick does not extend for a user |
| Email me when something needs attention (alerts, renewal reminders) | `PH2-E2-06`, `PH2-E3-05` | **Not claimed in the copy, and must not be added here.** The outbox exists (migration `apps/api/db/0011_alert_outbox_and_prefs.sql`) and the dispatcher exists (`dispatchUserAlert` in `apps/api/src/alerts/dispatch.ts`). The API cron calls `runRefusalAlerts` (`apps/api/src/index.ts`). Preview `ALERTS_SEND` is the plain var `send` in `apps/api/wrangler.jsonc` (2026-12-03); recipients stay limited to `ALERTS_ALLOWLIST`. Production `ALERTS_SEND` is still the K4 secret, exactly `send`, and that value cannot be read back (`docs/ops/secrets.md`). Renewal reminders are shown on the allowance page and are not sent (`BACKLOG.md` `PH2-E3-05`) |
| Evergreen's email comes from `mail.useevergreen.dev` | `apps/api/wrangler.jsonc` `EMAIL_FROM` | **Yes, that is the sender.** Both environments set `Evergreen <alerts@mail.useevergreen.dev>` (comment: Resend domain `mail.useevergreen.dev`, verified 2026-11-30). It is not `mail.evergreenstellar.biz.id`. `docs/ops/secrets.md` still names the old domain; the Worker var is what sends. **No sentence in the copy mentions email**, so this row backs nothing. It is here so a later sentence about email is checked against the var |
| Testnet only | footer on every page; `PH2-E1-03` refuses non-testnet builds | **Yes** |

**Refreshed 2026-12-04 against `origin/main` `33547087dc8d65d62d666b8bac5f21ffa5ebaae8`.**
What the code does now, and the earlier ledger did not: `hostedFeeStroops` is
called from the allowance screen, `packages/engine/src/money-path.ts` and
`apps/api/src/alerts/refusal-alert.ts`; the approve screen exists and is live
on testnet; refunds and the pull landed with `PH2-E4-02` (#649) on preview;
scheduler stage 2 is live there with `HOSTED_MODE=live`; the alerts outbox
(migration 0011) and `dispatchUserAlert` exist, and preview `ALERTS_SEND` is
`send`; the sender is `mail.useevergreen.dev`. What did not move: `PH2-E5-03`
is still provisional, so the fee numbers stay in this draft; production hosted
mode is dry-run; the copy text above is unchanged.

**Consequence.** The pull, the refund, the preview schedule and the allowance
screen are no longer unbuilt. They are true of preview testnet and not of
production, which stays dry-run until DoD-2. The fee number is still
provisional. This file stays off the landing page until `claims-and-copy.md`
allows a published fee (`PH2-E5-03` confirmed) and Fatih says to publish it.

## Words deliberately not used

- **"non-custodial"**, and any paraphrase of it: gated on the approved custody
  statement (#423, `PH2-E4-06`).
- **"free"** as a price, in the fee sense. "Charges nothing" is used for the
  CLI because the row's lift condition is a fee that has shipped, and the
  sentence is only true of tools that do not charge.
- **"mainnet"**, and **"until"** anything.
- **"always on"**, any uptime or delivery figure.
- **"guaranteed"**, **"safe"**, **"secure"**: nothing here is measured.

## The router path is left out on purpose

`fee.ts` also names a router fee: 2% of rent, no minimum, because the user pays
the network costs on that path. It is **excluded** from this copy. The router
contract is unaudited, the fee on that path is proposed by the dashboard and not
enforced by the contract (`fee.ts`, ADR-009 §3), and the claims gate has no row
that lets it be described.

## Decided (Fatih, K2, 2026-10-29)

1. **The worked example uses the real extension.** The shared code entry
   extension in `docs/evidence/2026-10-14-shared-code-extend/` cost 28.9113 XLM,
   shown as 28.9 XLM. At 2% the hosted fee is 0.578 XLM (0.5782 XLM rounded up
   in stroops by `hostedFeeStroops`).
2. **The section stays off the landing page.** `PH2-E4-02` has since landed on
   preview (#649). That does not lift the fees row: `claims-and-copy.md` allows
   a fee number only after `PH2-E5-03` is confirmed and the fee may be
   published. The numbers (2%, 25,000 stroops, 28.9 XLM, 0.578 XLM) stay in
   this draft. This PR stays a draft.
3. **The failed-attempt network fee is said, in one sentence and without a
   stroop figure.** It cites ADR-007 step 5. The 8,000 to 12,400 stroop range
   stays in the ADR and is not copy.
