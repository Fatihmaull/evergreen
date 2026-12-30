# Evergreen API v1: the contract between the backend and the dashboard

**Status: DRAFT for review (`PH2-E2-02`), 2026-10-20. Both halves are in (WEBF's #351 folded in), and Fatih's decisions are applied.**
- **Server side:** written by CEF. It covers auth, watchlist, scan, allowance state, jobs and history, and fee-ledger reads.
- **Client side:** WEBF — §9a the error taxonomy, §9b the screen→call map, §9c what may be cached. §9a replaces the provisional user-facing set.
- **Rakha (CER) reviews** against the Neon schema he is drafting (`PH2-E2-03`). The spec's shapes follow what the engine actually stores; where his schema says otherwise, the schema wins and this changes.

Nothing is built against this until it merges. "Written before either side builds" is the card.

**Inputs:**
- [ADR-007](adr/ADR-007-allowance-funded-hosted-engine.md): the allowance and the hosted flow.
- [ADR-008](adr/ADR-008-authentication.md): auth.
- [`phase-2/PHASE2-PLAN.md`](../phase-2/PHASE2-PLAN.md) §3.1–§3.3 and the Definitions of Done.
- Rakha's Workers spike ([evidence](evidence/2026-10-15-workers-spike/README.md)).
- The shared types in `packages/shared-types`.

---

## 1 · Where the backend lives: decided, option B (Fatih, 2026-10-20)

**A constraint found while writing this, and verified:** `pages.dev` and `workers.dev` are both on the Public Suffix List (publicsuffix.org, read 2026-10-20, Cloudflare's section). So `evergreen-stellar.pages.dev` and any `*.workers.dev` Worker are **different sites**. ADR-008's session cookie is `SameSite=Lax`, which a browser does not send on a cross-site `fetch`. **A backend on its own `workers.dev` hostname cannot use ADR-008's cookie from the dashboard.**

| Option | How | Trade-off |
|---|---|---|
| **A. Pages Functions** in the dashboard project | `/api/*` is a Function beside the static site, so it is same origin | Simplest. But the API's secrets (the SEP-10 signing key, Resend, Neon) live in the static site's project, and an API deploy is a site deploy |
| **B. Its own Worker, reached through a Pages Function proxy** (recommended) | API code in `apps/api` as its own Worker. The dashboard's `/api/*` is a few-line Pages Function forwarding over a **service binding** (Cloudflare: *"Service bindings enable you to call a Worker from within your Pages Function"*) | Same origin to the browser, so the cookie works. Secrets stay in the API Worker. The two deploy independently. One extra in-datacenter hop |
| **C. A custom domain** for both | Site and API as routes on one registered domain | Cleanest URLs. Needs a domain bought and owned. Not decided anywhere; that is Fatih's call |

**Decided: B** (Fatih, 2026-10-20; recorded in ADR-003's amendment). It moves to C unchanged if a domain is bought later, because only the proxy goes away. **Secrets live only in the API Worker** (`wrangler secret put`, per environment; names fixed by `PH2-E2-04`):
- `DATABASE_URL`: the Neon connection string.
- `SIGNIN_CODE_PEPPER`: the HMAC key that sign-in codes are stored under.
- `EMAIL_API_KEY`: the Resend key. Same name the engine's EmailChannel already uses (CONVENTIONS.md).
- `CHALLENGE_SIGNING_KEY`: the `S…` seed of the challenge-signing key (§4).
- `ALERTS_UNSUBSCRIBE_SECRET`: HMAC key for the unauthenticated one-click unsubscribe link (§6a). It is not `SIGNIN_CODE_PEPPER`. Unset, blank, or containing whitespace, `POST /alerts/unsubscribe` answers `503` and optional alerts are sent without the one-click header. Auth does not require it. The value is never logged. DevOps sets it on `evergreen-api-preview` first; production waits for Fatih. No value belongs in the repo.

Two plain vars, not secret: `EMAIL_FROM` (the sign-in code's sender) and `DASHBOARD_ORIGIN` (the CSRF `Origin`, and the SEP-10 home and web-auth domain). `DASHBOARD_ORIGIN` is one exact origin per environment, set in `apps/api/wrangler.jsonc`: production `https://useevergreen.dev`, staging (`env.preview`) `https://staging.useevergreen.dev`, development (`env.dev`) `https://dev.useevergreen.dev` (docs/ops/environments.md). An optional third var, `DASHBOARD_EXTRA_ORIGINS`, lists further exact `https` origins (comma-separated, no wildcard, no path) that the origin check also accepts; a wallet challenge requested from one of them names that origin's host as its home and web-auth domain. Staging sets its old hostnames `https://preview.useevergreen.dev` and `https://preview.evergreen-stellar.pages.dev`; development sets `https://evergreen-dev.pages.dev`. Production leaves the var unset. One malformed entry makes the session, wallet and email routes answer `503 UPSTREAM_UNAVAILABLE`. `EMAIL_FROM` is `alerts@mail.evergreenstellar.biz.id` on both production (top-level `vars`) and preview (`env.preview` vars), sent through the verified Resend domain `mail.evergreenstellar.biz.id`. A send Resend refuses surfaces as `502 EMAIL_NOT_SENT` (§4, §9). Until every one is set, the auth routes answer `503 UPSTREAM_UNAVAILABLE`. The Pages project holds the proxy and the service binding, nothing secret.
- **Folder:** `apps/api`.
- **Worker names:** production `evergreen-api`; preview `evergreen-api-preview`.
- **Service binding:** the Pages project binds the API Worker as `API`. The dashboard's `/api/*` is a Pages Function that forwards each request over `API` to the Worker; the Worker serves base path `/api/v1`.
- **Engine:** a separate Worker, Rakha's (`PH2-E4-04`). The API never signs or submits anything; it writes job rows the engine picks up.

**Resolved: one Cloudflare account** (Fatih, decided 2026-10-18 on [#310](https://github.com/Fatihmaull/evergreen/issues/310) and in ADR-003). Pages and the API Worker share the account that already hosts the `evergreen-stellar` Pages project, upgraded to Workers Paid. A service binding needs both in one account (Cloudflare: *"This Worker must be on your Cloudflare account."*), so it is usable, nothing moves accounts, and the URL is unchanged.

**Plan.** The spike recommends **Workers Paid** for the engine, and Fatih is upgrading the account.
- **Verified, per account:** Cloudflare's pricing page states a *"minimum charge of $5 USD per month for an account"* (developers.cloudflare.com/workers/platform/pricing, read 2026-10-20). The subscription is the account's, not one Worker's, so the API Worker runs under the same plan as the engine.
- **Undetermined:** whether the included allotments (10 million requests and 30 million CPU ms a month) are pooled across the account's Workers, including the shared account's other Worker. The page describes them at account level but does not say how usage is aggregated. To confirm on the account's billing page after the upgrade, not by assumption.

---

## 2 · Conventions

- **Base path** `/api/v1`. JSON in and out, `Content-Type: application/json`.
- **Amounts** are stroops as decimal strings: the shared `Stroops` type, `` `${bigint}` ``. Never JS numbers, never XLM floats.
- **Ledgers** are integers. **Times** are ISO 8601 UTC strings. A TTL is in ledgers; a time is only ever an estimate derived from one, labelled as such.
- **`network`** appears on every contract-bearing object.
  - Until DoD-2 is met (`PH2-E5-02`), every write route (watchlist autopilot, jobs) accepts only `testnet`.
  - Reads may name `mainnet` where core can read it (`PH2-E1-03`).
- **Pagination** is by cursor: `?cursor=<opaque>&limit=<1..100>`, answered with `{ items, nextCursor: string | null }`.
- **Every health or TTL value carries the observation it came from**: `observedAtLedger` and `observedAt`. The API never returns a health state without them.
  - A false health state shown to a user is a **P0** under the Definitions of Done.
  - "Unknown" is a state, never a missing field.
- **No route returns another user's email, wallets or watchlist.** Only scan works anonymously, and it returns no personal data.

## 3 · Sessions, CSRF and rate limits

**The session cookie** (ADR-008):
- `__Host-evergreen_session`, `HttpOnly; Secure; SameSite=Lax; Path=/`, an opaque random ID.
- Its row is server-side (`PH2-E2-03`).
- Lifetimes are **configuration, not constants** (Fatih's starting values, 2026-10-20; he may tune them): `SESSION_IDLE_TIMEOUT` **7 days**, `SESSION_ABSOLUTE_TIMEOUT` **30 days**.
- **Rotation** (Fatih's option 2, `PH2-E2-04`; fixed policy in `apps/api/src/auth/sessions.ts`):
  - A token older than `SESSION_ROTATE_AFTER_SECONDS` (**24 hours**) is replaced on its next authenticated request; the new cookie rides on that response.
  - The old token keeps working for `SESSION_ROTATION_GRACE_SECONDS` (**60 seconds**) so in-flight requests do not fail, and is never rotated again.
  - The new token keeps the session's absolute expiry and CSRF token, so rotation never extends a session past 30 days from login.
  - Every sign-in issues a fresh token and revokes any session cookie the browser already sent.
- Logout deletes the row, together with its rotation predecessor or successor, so no grace token survives.

**CSRF:** every state-changing request (`POST`, `PATCH`, `DELETE`) must pass both checks, or it is refused with `403 CSRF_FAILED`:
- **an `Origin` check:** it must equal the dashboard's origin;
- **a synchronizer token:** the `X-Evergreen-CSRF` header must equal the token stored on the session row and returned by `GET /me`.

**Exception:** `POST /alerts/unsubscribe` (§6a). RFC 8058 one-click comes from a mail client, which sends no session cookie and no `X-Evergreen-CSRF` header, and whose `Origin` is not the dashboard. The HMAC on the query token is the authorisation. The route updates optional alert preferences only. It does not send mail and does not move XLM.

**Rate limits:**
- They answer `429` with `Retry-After` (seconds) and error code `RATE_LIMITED`.
- They are **required**, not polish. ADR-008: without per-address and per-IP limits, the login form is a free mail relay.

Every number below is **configuration** (named, read at startup), not a constant in code. The starting values are Fatih's (2026-10-20), and he may tune them.

| Route | Setting | Starting value |
|---|---|---|
| `POST /auth/email/start` | `EMAIL_SENDS_PER_ADDRESS`, `EMAIL_SENDS_PER_ADDRESS_WINDOW` | **3 per client and address per 15 minutes** (the bucket is IP plus address, so one client cannot use up someone else's sends). A fixed window aligned to the clock (to Unix time, so a 15-minute window starts at :00, :15, :30 or :45), not a rolling one. `Retry-After` is the seconds until the end of the current window. A refused request still counts, but it does not extend the window (`apps/api/src/auth/rate-limit.ts`, `hitLimit`) |
| `POST /auth/email/start` | `EMAIL_SENDS_PER_ADDRESS_TOTAL` | **6 per address per 15 minutes from all clients together**, so rotating IPs cannot buy unlimited fresh codes. Same window as above |
| `POST /auth/email/start` | `EMAIL_SENDS_PER_IP`, `EMAIL_SENDS_PER_IP_WINDOW` | **20 per IP per hour** when `cf-connecting-ip` is a single address. When it is missing, the per-IP cap is not applied and the per-address cap above is; those requests are not put in a shared `unknown` bucket. One log line, `auth.client_ip_missing`, names the route only |
| `POST /auth/email/verify` | `SIGNIN_CODE_TTL`, `SIGNIN_CODE_MAX_FAILURES`, `SIGNIN_CODE_DIGITS` | a code lives **10 minutes** and is **single use**. **5 failed attempts per client per code** (`401`, the same answer as a wrong code), and **10 per code from all clients together** (`SIGNIN_CODE_MAX_FAILURES_TOTAL`), after which the code is void and the next start issues a new one. A new code starts a fresh count. **8 digits** by default; Fatih set the limits, not the length, and the arithmetic for 8 is in `apps/api/src/auth/config.ts` |
| `POST /jobs` (`extend-now`) | `EXTEND_NOW_PER_USER_CONTRACT_PER_DAY` | **1 per (user, contract) per rolling 24 hours** (plan §3.3's daily limit; per-user since 2026-10-23, §10; 1 since Fatih, 2026-11-24, was 3). Only a job that pulled funds counts (§7) |
| `POST /scans` | `SCANS_PER_IP`, `SCANS_PER_USER` | per IP for anonymous callers, per user when signed in. **No value set yet**, so it is set before launch |

## 4 · Auth (ADR-008; built by `PH2-E2-04`)

| Route | Auth | Does |
|---|---|---|
| `POST /auth/email/start` `{ email }` | no session. `Origin` on the allowlist and `Content-Type: application/json` | Sends a one-time code through the Resend channel. **`202` whether or not an account exists**, so the route cannot enumerate users, and `202` for a malformed address too (nothing is sent). The code: `SIGNIN_CODE_TTL` (10 min), single use, stored hashed. A start while that code is unused and unexpired does not replace it and does not send again. If the mail provider **refuses** the send (a sender or key setting, or the sandbox rule in §1), the answer is `502 EMAIL_NOT_SENT`; if it is busy (`429`), down (`5xx`), unreachable, or a setting or the database is unavailable, it is `503 UPSTREAM_UNAVAILABLE`. The send can also be refused with `429 RATE_LIMITED` (§3). **None of these depends on whether an account exists.** A refusal writes one log line, `auth.email_send_failed` (§9) |
| `POST /auth/email/verify` `{ email, code }` | no session. `Origin` on the allowlist and `Content-Type: application/json` | On success, creates the account if new, **or reactivates a deactivated one** (§10), sets the session cookie, and returns `200 { user }`. Otherwise `401 CODE_INVALID`. An expired, used or wrong code gets the same answer |
| `POST /auth/logout` | session | Deletes the session row. Returns `204` |
| `GET /me` | session | `{ user: { id, email, createdAt }, wallets: Wallet[], csrfToken }` |

**A code, not a magic link** (Fatih, 2026-10-20). It survives a phone-to-laptop switch and gives phishing nothing to click. ADR-008 allows either.

**Wallet linking** (the SEP-10 pattern; the pinned SDK 17.0.1 ships `WebAuth`):

| Route | Auth | Does |
|---|---|---|
| `POST /wallets/challenge` `{ account, network? }` | session | Builds a challenge with `WebAuth.buildChallengeTx`, signed by the **challenge-signing key**, for `network` (`testnet` or `mainnet`, default `testnet`): the network the wallet is on, so linking never asks the user to switch (Fatih, 2026-12-25). Returns `{ challengeXdr, networkPassphrase, expiresAt }` |
| `POST /wallets` `{ challengeXdr }` (signed by the wallet) | session + CSRF | Verifies it with `WebAuth.readChallengeTx` and `verifyChallengeTxSigners` under the testnet or mainnet passphrase (the hash covers it, so a challenge verifies only as the network it was issued for), then links `account` to the user. Returns `201 { wallet }`, or `200` if already linked to this user, **in which case `linkedAt` is set to now** (signing again is how a reactivated user's wallet counts as a payer again, §10). If another user has the wallet, `409 WALLET_LINKED_ELSEWHERE` |
| `DELETE /wallets/{account}` | session + CSRF | Unlinks the wallet; success is `204 No Content` with an empty body. **Refused with `409 WALLET_PAYS_FOR_WATCHED_CONTRACT` while any watch item uses it as `payerWallet`** (Fatih, 2026-10-20). An allowance on chain does not go away when the link does, so the dashboard shows the revoke (`approve(0)`, signed by the user's wallet) next to unlink |

`Wallet = { account: string /* G… */, network: 'testnet', linkedAt: string }`

**The challenge-signing key** is distinct from the engine and treasury keys and unfunded (ADR-008). It is the Worker secret `CHALLENGE_SIGNING_KEY` in the API Worker (§1), which is one reason for option B.

**Email never authorises anything that moves XLM.** §7 says exactly how "Extend now" stays inside that rule.

## 5 · Scan

| Route | Auth | Does |
|---|---|---|
| `POST /scans` `{ network, contractIds: ContractId[] (1..10), dataKeys?: LedgerKey[], noDataKeys?: boolean }` | none, rate-limited | Runs core's `scanContracts` server-side. Returns **the same JSON as `evergreen scan --json`**: `ScanResult` plus `health`, from the shared type, so the dashboard and the CLI cannot disagree |

- **Scan is anonymous, as it is today** (ADR-008, `docs/READY.md`). The dashboard may keep scanning in the browser, as it does now. This route exists for the watchlist's "add" and "refresh" paths and for clients without the bundle.
- **CPU:** the spike measured a scan at 10–20 ms median CPU, deployed. That is over the free limit; see §1's plan note.
- **`network: 'mainnet'`** needs a mainnet RPC configured on the API Worker. Until one is, the route answers `422 NETWORK_UNAVAILABLE`, never a testnet answer labelled mainnet.

## 6 · Watchlist (`PH2-E2-05`, CER)

| Route | Auth | Does |
|---|---|---|
| `GET /watchlist` | session | `{ items: WatchItem[], watchNetworks: NetworkName[], autopilotNetworks: NetworkName[] }`. `watchNetworks` is what `POST /watchlist` accepts in this environment (`WATCH_NETWORKS`, default `testnet`), testnet first. `autopilotNetworks` is where autopilot and Extend now are accepted (`AUTOPILOT_NETWORKS`, default `testnet`), testnet first (fase B3d) |
| `POST /watchlist` `{ network, contractId, label?, scope }` | session + CSRF | Adds the contract. Returns `201`, or `200` if already present: idempotent on (user, network, contractId). A network outside `watchNetworks` is `422 NETWORK_NOT_WRITABLE` |
| `PATCH /watchlist/{network}/{contractId}` `{ label?, scope?, autopilot? }` | session + CSRF | Updates the item. Turning autopilot on needs a linked `payerWallet` and a `budget` |
| `DELETE /watchlist/{network}/{contractId}` | session + CSRF | Removes it from the user's view. Returns `204`. **A soft delete:** the item gets `removed_at`, and the jobs → watch item FK stays `ON DELETE RESTRICT`, so jobs and their fee-ledger rows survive for reconciliation (Fatih, 2026-10-22; Rakha's point 2). Any job for it still `queued` (not pulled) moves to `cancelled`; a job that has pulled runs to completion. A later `POST /watchlist` for the same contract restores the item (clears `removed_at`) |

```ts
type WatchItem = {
  network: NetworkName;
  contractId: ContractId;
  /** This item's network is in `AUTOPILOT_NETWORKS` here: autopilot and Extend now are accepted for it (fase B3d). */
  autopilotWritable: boolean;
  label?: string;
  addedAt: string;
  /** What the scan covers. Without declared data keys a scan is incomplete, and says so. */
  scope: { dataKeys: LedgerKey[] } | { noDataKeys: true };
  autopilot:
    | { enabled: false; spent30dStroops?: Stroops }
    | {
        enabled: true;
        /**
         * Net autopilot spend on this contract in the last 30 days: pulled minus refunded, per job
         * that pulled in the last 720 hours. The engine's budget check subtracts this from
         * per30DaysMaxStroops, so a budget at or below it leaves nothing and the item is skipped.
         * Absent when unknown (a pulled job has no pull row); never read absence as "0".
         */
        spent30dStroops?: Stroops;
        payerWallet: string; // a linked G-account holding the allowance
        thresholdLedgers: number; // act below this many ledgers left
        extendToLedgers: number;
        budget: { perJobMaxStroops: Stroops; per30DaysMaxStroops: Stroops };
      };
  /**
   * "Extend now" use for this contract today, so the client can say "N of N"
   * without a second call (§9b: one watch item renders from the list).
   */
  extendNow: { enabled: boolean; limitPerDay: number; usedToday: number; resetsAt: string }; // enabled = EXTEND_NOW_ENABLED and autopilotWritable; rolling 24h, counted for the caller on this contract: resetsAt is when the caller's oldest counted use leaves the window
  /** The engine's most recent scan of this item, or null before the first one. */
  lastObservation: {
    observedAtLedger: number;
    observedAt: string;
    scan: ScanResult; // shared type, as `scan --json`
    health: EntryHealth; // core's 'healthy' | 'warning' | 'critical' | 'unknown'
  } | null;
};
```

**Limits the API applies that this spec does not state.** These are our own choices (`PH2-E2-05`), not requirements from the spec. Rakha confirmed keeping the caps on #385 (2026-10-24); the gaps below are on the pre-launch list in `BACKLOG.md` (`PH2-E2-05`):
- `label`: 1 to 100 characters after trimming, no control characters.
- `scope.dataKeys`: 1 to 100 keys, each at most 2048 characters of canonical base64 `LedgerKey` XDR; duplicates are dropped.
- **At most 50 live (not removed) items per user** (Rakha, 2026-11-02). `POST /watchlist` that would add or restore a 51st answers `422 INVALID_REQUEST` with `details: { field: 'body', limit: 50 }` and stores nothing. Re-adding an item already on the list is still `200`, and removing one makes room. Two adds racing at 49 can both pass and leave 51 rows: the cap bounds storage, it is not an exact invariant.
- There is no pagination on `GET /watchlist`, and no upper bound on `extendToLedgers` (it waits for the engine's limit, `PH2-E4-04`).
- A `budget` must have `perJobMaxStroops <= per30DaysMaxStroops` (equal is accepted), and neither amount may be `"0"` (Rakha, 2026-11-02). Either refusal is `400 INVALID_REQUEST`; `details.field` names `autopilot.budget.perJobMaxStroops` for the order check.
- Turning autopilot on answers `503 UPSTREAM_UNAVAILABLE` until `THRESHOLD_FLOOR_LEDGERS` is configured on the API. There is no default floor: the number is the engine's to publish (`PH2-E4-04`, `B-D31-01`) and is undetermined (Rakha, #385, 2026-10-24).

**`thresholdLedgers` is per item** because the core config already allows it per contract (`bumpWhenRemainingLedgersBelow`). That bears on DoD-2's scheduler-gap threshold:
- The engine's worst scheduler gap has to clear the **lowest** threshold in use.
- So the API refuses a threshold below a floor the engine publishes: `422 THRESHOLD_BELOW_FLOOR`.
- The floor's value is Rakha's (`PH2-E4-04`, `B-D31-01`).

## 6a · Alert preferences (`PH2-E2-06`, CEF)

Per-user email alerts. **This route does not send mail and does not move XLM.** A session, including one opened by email, only reads and writes a boolean. Sending stays behind `ALERTS_SEND` (exactly `send`) and `ALERTS_ALLOWLIST` on the alert dispatcher, which is not this route.

| Route | Auth | Does |
|---|---|---|
| `GET /me/alert-preferences` | session | `{ items: AlertPreference[] }`, every kind, in the order of `ALERT_SPECS` |
| `PATCH /me/alert-preferences` `{ kind, enabled }` or `{ kind, reset: true }` | session + CSRF | Sets one optional kind, or puts it back to its default. Returns the same `{ items }` list |

```ts
type AlertPreference = {
  kind: AlertKind;                 // the ten kinds in apps/api/src/alerts/policy.ts
  class: 'required' | 'optional';
  enabled: boolean;                // effective. A required kind is always true
  defaultOn: boolean;
  stored: boolean;                 // true only when an optional kind has a row
};
```

- **Required kinds cannot be stored and cannot be turned off** (`preflight_failed`, `allowance_missing`, `extend_failed_refund`, `refund_delayed`, `unexplained_charge`, `testnet_reset`, `restore_lost_changes`). A well-formed PATCH of one is `422 INVALID_REQUEST` with `details.field: "kind"`. The message does not repeat the sent kind.
- **Optional kinds** (`allowance_expiring`, `approaching_critical`, `extend_succeeded`) default on. A missing row means that default (`stored: false`). `enabled: false` writes a row. `reset: true` updates that row back to `defaultOn` and leaves it (`stored` stays true). There is no DELETE: the API role has none on `alert_preferences`. Reset with no row is `200` and writes nothing.
- **The body has no other fields.** `enabled` and `reset` together, a missing one of them, a non-boolean `enabled`, `reset` other than `true`, an unknown kind, or any other field (including a user id) is `400 INVALID_REQUEST`. `details.field` names the field and does not echo the value.
- **The user id comes from the session.** The response has no email and no user id. One user cannot read or write another's row. The top-level object is `{ items }` only. Each item's fields are `kind`, `class`, `enabled`, `defaultOn`, `stored`. There is no `updated_at`. A missing optional row is still an item, with `enabled` true and `stored` false: the read is not a list of only the stored rows.
- **No per-contract override.** A `contractId` (or any other field) on the PATCH body is `400`. The primary key is `(user_id, kind)`.
- **No email-verification field.** `users` has `email`, `created_at`, and `deactivated_at` (`apps/api/db/schema.sql`). `GET /me` returns `{ id, email, createdAt }` and nothing about verification. This route does not add one. A session means a sign-in code was accepted once. It does not say a later alert arrived.
- **No send-mode field.** `ALERTS_SEND` is not in this response. Exactly `send` is the only value that sends, and the API Worker cannot see the scheduler Worker's copy of that setting.
- **No outbox history.** This slice does not list `alert_outbox`. If a later route does, `sent` means Resend accepted the message. Inbox delivery stays unverified (`receivedInInbox: 'unverified'`). The word is accepted, not delivered and not received.
- **`POST`, `PUT` and `DELETE` are `405`** with `Allow: GET, PATCH`.
- A missing database or dashboard origin, or a store the Worker could not build, is `503 UPSTREAM_UNAVAILABLE`. The message names no setting.
- **Not decided here:** when `allowance_expiring` is sent, and the ledger count for `approaching_critical`. Neither is a field on this route. F3 and F5 send no user email. The user hears the final outcome only: success (`extend_succeeded`), F4 `extend_failed_refund` (the whole pull, fee included), or F6 `refund_delayed`. F4 keeps `extend_failed_refund`. F3 and F5 have no alert kind. Recorded in [`docs/PH2-E4-05-FAILURE-MODES.md`](PH2-E4-05-FAILURE-MODES.md) and [#634](https://github.com/Fatihmaull/evergreen/pull/634).

### One-click unsubscribe (RFC 8058)

**Public API change, for Fatih's review before merge.** Unauthenticated. It is not a session route and it is not under CSRF (§3). It does not send mail and does not move XLM.

| Route | Auth | Does |
|---|---|---|
| `GET /alerts/unsubscribe?token=` | none | HTML page: opening the link does not change alerts. One-click is a POST from the mail client. The page links `DASHBOARD_ORIGIN/dashboard/alerts/` when that origin is usable, and otherwise names the preferences page with no host. It does not read or write a preference, does not check the token, and does not echo the token, an address, or a user id. It is not `{ ok: true }` |
| `POST /alerts/unsubscribe?token=` | the token | Body is one field `List-Unsubscribe` = `One-Click`. RFC 8058 §3.2 says this SHOULD be `multipart/form-data` and MAY be `application/x-www-form-urlencoded` (a `;charset` or `boundary` parameter is allowed). The §8.3 example body is accepted with the boundary from verified errata 5117 (`boundary=-FormBoundaryjWmhtjORrn`); the boundary parameter printed in §8.3 does not parse. Any other content type or body is refused. A valid POST sets every optional kind to `enabled: false` and returns `{ ok: true }` |

- **Headers on an optional alert**, when the secret and `DASHBOARD_ORIGIN` are both usable: `List-Unsubscribe: <https://<dashboard-origin>/api/v1/alerts/unsubscribe?token=…>` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click`. There is no `mailto:`. The absolute URL is `DASHBOARD_ORIGIN` plus `/api/v1` (this document's option B: the dashboard origin is the public API base). No hostname is invented. Required alerts do not get these headers. They say they cannot be turned off.
- **The body of an optional alert** links `DASHBOARD_ORIGIN/dashboard/alerts/` (WEBF's screen; the page is not built in `apps/web`). Per-kind control stays on `PATCH /me/alert-preferences`. One-click is list-level: it turns off `allowance_expiring`, `approaching_critical` and `extend_succeeded` together.
- **Token.** HMAC-SHA-256 over the user id, the fixed purpose `alerts-optional`, and an expiry. Query parameter `token` only. TTL is **90 days** from mint. PM accepted the path, the all-optional switch, the 90-day TTL, and this secret name (review 5903652258). Fatih still reviews this public API before merge. A secret rotation invalidates outstanding links immediately.
- **Secret.** `ALERTS_UNSUBSCRIBE_SECRET`, its own Worker secret, not `SIGNIN_CODE_PEPPER`. Missing or unusable: this route is `503 UPSTREAM_UNAVAILABLE` and the message names no setting. Optional alerts then omit the one-click header. The preferences-page link still uses `DASHBOARD_ORIGIN`.
- **Writes.** One database transaction of three `INSERT ... ON CONFLICT` updates, `enabled = false`, through `PgAlertPreferencesStore.disableOptional`. `eg_api` already has INSERT and UPDATE on those columns (migration 0011). No `DELETE` and no new migration. A second POST leaves those kinds false. Required kinds are not written. A deactivated user, or a user id that matches no row, is `{ ok: true }` and writes nothing: `PgAuthStore.getUser` treats a deactivated row as no user, and the response is the same as a write. This is not a ledger transaction and moves no XLM.
- **Failures that do not write** (missing, malformed, tampered, expired, wrong secret, any content type other than the two form types, a form with any field besides `List-Unsubscribe`, or a value other than `One-Click`) are one `400 INVALID_REQUEST`. The message does not say which, and the body contains no email, no user id, no token and no secret. GET does not check the token, so it is not an oracle.
- **No separate rate limit** is defined. A bad token does not touch the database. A valid token's write is idempotent.
- `PUT`, `PATCH` and `DELETE` are `405` with `Allow: GET, POST`.

### Operator alert test (`PH2-E4-09`, not a route)

`runOperatorTestAlert` (`apps/api/src/alerts/operator-test.ts`, `PH2-E4-09`) mails the operator channel a fixed body whose subject and first word are `TEST`. It is not a failure report and it does not move XLM. **It is not mounted.** Decided by Evergreen PM (relayed), 2026-11-22, not by Fatih: the HTTP trigger stays unwired. `handle` and `scheduled` do not call it. `GET`, `POST` and `PUT /api/v1/alerts/operator-test` answer `404 NOT_FOUND`, including when the query or the body names a recipient (`to`). A session cookie does not change that. There is no operator authenticator in this Worker. A user session is not one. No new secret.

The sender, when called, follows the same gate as the F16 sign-in operator email:

- Recipients are `ALERTS_ALLOWLIST` only (`parseAllowlist`). The function takes no recipient argument.
- `ALERTS_SEND` must be exactly `send`. Any other value, including unset, is `action: 'dry-run'` and does not call Resend.
- If `EMAIL_API_KEY` or `EMAIL_FROM` is unset or blank, the log is `event: 'alerts.operator_test'`, `action: 'email_channel_down'`, `blockedBy` the setting names, and Resend is not called.
- Each recipient is its own `try`. One failure logs `action: 'send_failed'` (status or error name only) and the next recipient is still tried.
- The Resend idempotency key is `operator-test:<UTC hour YYYY-MM-DDTHH>/<recipient hash>` (`operatorIdempotencyKey`). The body is fixed, so a reused key is the same payload.
- The log event is `alerts.operator_test`. The line does not carry an address, a key, or a provider body.

Wiring this as a route is a public API change and is not done here. Whether it has been called on a deployed Worker is **undetermined**.

## 7 · Allowance state, jobs and history

### Allowance

| Route | Auth | Does |
|---|---|---|
| `GET /wallets/{account}/allowance` | session (own wallet only) | Reads the native-XLM SAC `allowance(from: account, spender: engine)` and the account's XLM balance **on chain, now**, and joins the engine's last stored record of this allowance |

```ts
type AllowanceState = {
  network: 'testnet';
  account: string;
  spender: string; // the engine's public account
  amountStroops: Stroops; // as read now: 0 after expiry, after a revoke, and when none ever existed
  liveUntilLedger: number | null; // as read now; null unless active
  /** From the chain read joined with stored history. See the note below: the chain alone cannot tell the last three apart. */
  status: 'active' | 'expired' | 'revoked' | 'none';
  /** The last allowance the engine recorded for this wallet, or null if it never saw one. */
  lastKnown: { amountStroops: Stroops; liveUntilLedger: number; observedAtLedger: number } | null;
  balanceStroops: Stroops;
  observedAtLedger: number;
  observedAt: string;
  /** Renewal reminders go at 30, 7 and 1 days before expiry (plan §3.3); this is the estimate they use. */
  expiresAtEstimate: string | null;
};
```

- **The chain cannot tell expired from revoked from never.** The #297 spike measured `allowance()` reading `"0"` after expiry **and** after revocation ([evidence](evidence/2026-10-14-sac-allowance-spike/README.md)); the allowance is a temporary entry, so expiry deletes it. So `expired` and `revoked` come from `lastKnown`, the engine's stored history (`PH2-E2-03`): an allowance last seen live whose `liveUntilLedger` has passed is `expired`, and one that reads zero before then is `revoked`. With no history, zero is `none`. §9a's `ALLOWANCE_EXPIRED` copy ("the ledger it expired at") reads `lastKnown.liveUntilLedger`.
- **The engine stores the allowance's expiry in its history** (amount, `liveUntilLedger`, the ledger it was observed at), append-only. An expired allowance reads `"0"` on chain exactly like a revoked one, so without the stored expiry the two cannot be told apart. One limit, stated: a revoke that happens after the last observation reads as `expired` once `liveUntilLedger` passes (Rakha's point 10). This history is kept forever until DoD-2's evidence is gathered (Fatih, 2026-10-22; §10).
- **The API never builds, signs or submits an `approve` or a revoke.** The dashboard builds it and the user's wallet signs it (`PH2-E3-05`, WEBR). The API reads the result.
- **"A new approve replaces the cap rather than adding to it"** (ADR-007) is UI copy. **The cap-sizing estimate** was waiting for a fee (Fatih, 2026-10-20). The fee is now set **provisionally** (2% of charged rent, minimum 25,000 stroops, Fatih, 2026-10-27; `PH2-E5-03` stays open until it is confirmed final at `PH2-E5-02`), so the estimate can use `hostedFeeStroops()` from core (`packages/core/src/fee.ts`). There is still no estimate *route*: the allowance screen computes it in the browser from core, and an item whose per-job budget is below the minimum plus its rent can never run, so the screen shows the minimum (`PH2-E3-05`).

### Jobs: one hosted action

| Route | Auth | Does |
|---|---|---|
| `POST /jobs` `{ network: 'testnet', contractId, kind: 'extend-now' }` + header `Idempotency-Key` | session + CSRF | Queues a one-click "Extend now" for an autopilot-enabled item. Returns `202 { job }` |
| `GET /jobs?contractId=&cursor=` | session | The user's jobs, newest first |
| `GET /jobs/{jobId}` | session (own only) | One job with its steps |

**Why "Extend now" does not break "email never authorises XLM".**
- The XLM it moves is authorised by the user's **on-chain allowance**: their own wallet signature, capped and expiring (ADR-007).
- The session only asks the engine to use an authority the user already granted, within the item's `budget`.
- It is bounded by the **daily limit** and announced by an **email notice** on every use (plan §3.3, Rakha's proposal on #299). A takeover of the email session can therefore spend at most the remaining allowance, within the budget and the daily limit, and the user is told each time.
- **The limit is per (user, contract)** (decided 2026-10-23, §10). It was per contract across all users, which let one watcher use up the quota for everyone else watching the same contract. `EXTEND_NOW_PER_USER_CONTRACT_PER_DAY` is 1 (Fatih, 2026-11-24; was 3), and the engine checks the same limit at preflight (core `EXTEND_NOW_DAILY_LIMIT`), so a session takeover's ceiling per rolling 24 hours is `1 × (that user's autopilot-enabled contracts) × perJobMaxStroops`, capped by the allowance and by each item's `per30DaysMaxStroops`. For one contract that is one extend; for twenty it is twenty. **The allowance remains the real ceiling** — it is the user's own signature, capped and expiring — but the daily limit is not a per-account brake, and the custody statement (`PH2-E4-06`) should say so in those terms rather than naming "the daily limit" as though it were one.
- **What counts as a use** (Fatih, 2026-10-22). The window is a **rolling 24 hours**, not a UTC day. **Only a job that actually pulled funds counts.** A job that ends `preflight-failed`, is `cancelled`, or is refused before queuing never consumes quota: a refusal before money moves is not a use.
- **Linking a wallet requires the wallet's signature (§4). Naming a payer does not need a new one on testnet** (Rakha on #385, 2026-10-24; decided by the PM; **accepted as merged by Fatih, 2026-10-26**, and any future change to security wording in this spec goes through Fatih): a wallet that is already linked to the user is enough as `payerWallet`. **A fresh payer signature is required before mainnet**, and until DoD-2 the mainnet payer stays locked, because turning autopilot on for a `mainnet` item is refused (`422 NETWORK_NOT_WRITABLE`, error table below). There is no code change: `PATCH /watchlist` already checks only that the wallet is linked to the caller. This relaxes the earlier sentence ("changing who pays does require the wallet's signature") for testnet only.

```ts
type Job = {
  id: string;
  network: 'testnet';
  contractId: ContractId;
  kind: 'extend-now' | 'autopilot';
  createdAt: string;
  status: 'queued' | 'preflight-failed' | 'cancelled' | 'pulled' | 'extended' | 'refunded' | 'failed'; // cancelled: only from queued, before any pull
  /** The §3.3 steps, each with its own transaction where one exists. */
  steps: {
    preflight?: { at: string; ok: boolean; reason?: string; rentStroops?: Stroops };
    pull?: { at: string; txHash: string; amountStroops: Stroops };
    extend?: BumpRecord[]; // shared type, one per entry: the engine's own record
    reconcile?: { at: string; rentPulledStroops: Stroops; rentChargedStroops: Stroops; differenceStroops: Stroops };
    refund?: { at: string; txHash: string; amountStroops: Stroops };
  };
};
```

**As built (`PH2-E2-08`, 2026-11-24).** `GET /jobs` and `GET /jobs/{jobId}` are live. What the read routes return, beyond the type above:
- `GET /jobs` answers `{ items: Job[], nextCursor }` (§2 pagination; `limit` defaults to 50, at most 100). `GET /jobs/{jobId}` answers `{ job }`; another user's job is `404`, the same as no job.
- Each `Job` also carries `payerWallet` and `updatedAt`. Additive; clients may ignore them.
- `steps.extendTx: { txHash, rentChargedStroops | null }` is the extend transaction as the engine stores it today (`jobs.extend_tx_hash`, `extend_rent_charged`). `rentChargedStroops` is null when that extend did not confirm. `steps.extend` (`BumpRecord[]`) appears only once the engine writes `jobs.extend_records`.
- A step is present only when its data is. `pull.amountStroops` and `refund.amountStroops` are left out, never zero, when the column is null. `refund.at` is the refund's `fee_ledger` row time and is left out until that row exists. `reconcile` appears only when every one of its amounts is stored.

**`steps.extend` is the engine's existing `BumpRecord`.** It is not a new shape:
- `succeeded` means a confirmed transaction **and** a verified post-extend observation;
- `submitted` is never shown as success.

**Idempotency on anything that moves XLM.** The only client route that can move XLM is `POST /jobs`.
- **`Idempotency-Key` is required.** A UUID v4 from the client, one per user intent. A missing key is refused with `400 IDEMPOTENCY_KEY_REQUIRED`.
- **Same key, same body:** returns the same job (`200`), never a second one.
- **Same key, different body:** `409 IDEMPOTENCY_KEY_REUSED`.
- **Keys are kept as long as the job row exists,** scoped per user, stored on the job with a hash of the request body (Fatih, 2026-10-22; confirmed by Rakha on #350, 2026-10-22). Pruning would only follow a job-retention decision.
- **Autopilot jobs carry no client key** (Rakha's point 7). They are deduplicated on a **scheduler key**: one autopilot job per (watch item, scheduler window), enforced by a unique constraint in the schema. The window's definition belongs to the hosted scheduler, `PH2-E4-04`, and is undetermined until it lands.
- **The job ID is the engine's pull idempotency key.** One job is at most one `transfer_from` (ADR-007 step 2), and a refund reuses the same key (step 5). That part is the engine's guarantee (`PH2-E4-02`); the API's part is that one intent makes one job.

**Refused before queuing:**

| Code | When |
|---|---|
| `422 AUTOPILOT_OFF` | the item has no autopilot |
| `422 ALLOWANCE_MISSING` / `ALLOWANCE_EXPIRED` | the payer wallet has no live allowance |
| `429 DAILY_LIMIT_REACHED` | the caller's "Extend now" uses of this contract in the rolling 24 hours have reached `EXTEND_NOW_PER_USER_CONTRACT_PER_DAY`; other users watching the same contract are unaffected. `details: { limit, used, resetsAt }` |
| `422 NETWORK_NOT_WRITABLE` | any network but testnet |
| `403 EXTEND_NOW_DISABLED` | `EXTEND_NOW_ENABLED` is not exactly `true` on this Worker. Production keeps it off until DoD-2 (Fatih, 2026-11-24); preview testnet has it on |

**`POST /jobs` as built (Fatih, 2026-11-24, option A).** "Extend now" always goes through autopilot, so the XLM flow is the one users already approved:
- The route writes one `jobs` row, `kind = 'extend-now'`, `status = 'queued'`, paid by the item's autopilot `payerWallet`. The hosted engine runs it at its next tick (about every 15 minutes) through the same money path as autopilot: pre-flight (allowance, balance, budget, daily limit), one pull, extend, reconcile, refund of the unused part. The API never moves XLM.
- Only the caller's own live watch item, on testnet, with autopilot on (`422 AUTOPILOT_OFF` otherwise, `404` for a contract not on their list).
- The limit is **1 per (user, contract) per rolling 24 hours** (`EXTEND_NOW_PER_USER_CONTRACT_PER_DAY`, default 1, the same as core's `EXTEND_NOW_DAILY_LIMIT`). The route counts this user's extend-now jobs on the contract created in the last 24 hours, except `preflight-failed` and `cancelled` ones; the engine's pre-flight counts pulled ones again before any pull.
- `202 { job }` for a new job, `200 { job }` for the same `Idempotency-Key` and body. Each new job sends the user the required alert `extend_now_requested` (it cannot be turned off), so a session takeover cannot use Extend now silently.
- The dashboard shows the estimate (simulated rent, the Evergreen fee and the retry margin) and checks the allowance left before it sends the request. The engine's pre-flight is the authority; the dashboard check only saves a refused run.
- Each `WatchItem.extendNow` carries `enabled`, so the dashboard shows the button only where the flag is on.

Balance and exact rent are checked by the engine's pre-flight, not here. A pre-flight failure is a job in `preflight-failed` with its reason, and the user is alerted (§3.3 step 1). It does not count against the daily limit.

### Fee ledger (reads)

| Route | Auth | Does |
|---|---|---|
| `GET /ledger?wallet=&contractId=&cursor=` | session (own wallets only) | The user's fee-ledger rows, newest first |

```ts
type LedgerRow = {
  id: string;
  jobId: string;
  network: 'testnet';
  wallet: string;
  contractId: ContractId;
  kind: 'pull' | 'rent' | 'network-fee' | 'evergreen-fee' | 'refund' | 'difference';
  amountStroops: Stroops; // always positive; `kind` gives the direction
  txHash: string | null; // null exactly for derived kinds: see below
  ledger: number | null;
  recordedAt: string;
};
```

**As built (`PH2-E2-08`, 2026-11-24).** `GET /ledger` answers `{ items: LedgerRow[], nextCursor }`, newest first (`recorded_at`, then `id`), `limit` 1 to 100 (default 50). It also takes `jobId=` to show one job's rows. **Ownership is the job's user**, not the wallet's current owner: `wallets` is keyed on `(network, account)`, so a wallet re-linked to another account does not take its old rows along. `?wallet=` only narrows the caller's own rows. Needs migration 0017 (`eg_api` SELECT on `fee_ledger`).

This is what DoD-2's **zero subsidy** is measured from. Every XLM the engine moves for a user has a row, and the rows reconcile against the transactions:
- per job, `pull` = `rent` + `evergreen-fee` + `refund` + `difference`, where `rent` is the **charged** rent and `evergreen-fee` is the ADR-007 fee on the **charged** rent, `max(2% × charged rent, 25,000 stroops)`: the fee inside the pull is an estimate and the final fee is set at reconcile (K11, Fatih, 2026-11-03). **`refund` is everything returned on-chain to the user** (the unused part of the pull), and **`difference` is only what was not returned**, normally 0, so each stroop is counted once and the balance view double-counts nothing. **`network-fee` is not in this sum** (Fatih, 2026-10-28, #414, which changes what an earlier draft of this section said): a `network-fee` row records what one of the job's transactions (the pull, the extend, a refund) cost the engine. It is **evidence of the engine's cost and is never billed to the user**. The user pays the rent plus the Evergreen fee, and the fee is what covers the engine's network costs;
- **zero subsidy per job** is `evergreen-fee` ≥ the sum of that job's `network-fee` rows. This applies to a job that charges a fee. **A job that pulled and whose extend finally failed is refunded in full, fee included** (Fatih, 2026-10-28): it has no `evergreen-fee`, its `pull` is returned by `refund` (plus any `difference`), and Evergreen absorbs its network cost (about 8,000 to 12,400 stroops) as an operating cost, which is not a rent subsidy. That is counted separately, as a per-user failure rate (`PH2-E4-05`), so abuse would be visible. **So this is a check on the jobs that charge a fee, not an invariant every job must satisfy, and a fully refunded job is not a violation of it** (Fatih, 2026-10-28);
- **Stored vs derived** (Rakha's points 1 and 4). **Stored** kinds are each backed by their own transaction and always carry `txHash`: `pull`, `refund`, and `network-fee` (the fee charged on one of the job's transactions). **Derived** kinds are split out of another row by reconciliation and have `txHash: null`: `rent`, `evergreen-fee` (part of the pull amount) and `difference` (the recorded reconcile difference, so the zero-subsidy sum closes on rows alone);
- how declared vs charged resource fee are stored stays a placeholder until the `PH2-E4-02` spike (Rakha's point 8);
- **a shortfall** is `charged rent + final fee − pull` when that is positive (K13 (a) and K15, Fatih, 2026-11-04): the charged rent came in above what was pulled. Reconcile records it, raises a P1 operator alert, the user's autopilot keeps running, the job counts as a zero-subsidy violation for DoD-2, and there is no second `transfer_from`. `amountStroops` is always positive and a `difference` row cannot carry it, so it is stored on `jobs.shortfall_stroops` (`NULL` until reconcile, `0` when reconciled with no shortfall, `CHECK >= 0`). DoD-2 counts `shortfall_stroops > 0`. On such a job the row identity does not close: `fee_ledger_job_balance.unexplained` is the negative of that column. The balance view is not the count;
- an unexplained difference is a P0 or P1 by definition.

The exact row split is Rakha's schema; this shape is the read view.

## 8 · What the API does not do

- **Sign or submit anything.** The engine signs (with the engine key) and the wallet signs (with the user's). The API holds only the challenge-signing key.
- **Return a health or TTL without its observation.**
- **Accept an RPC URL from a client.** RPC endpoints are server configuration, as for the MCP server (`PH2-E1-07`): a URL can carry a provider key.
- **Serve mainnet writes** before DoD-2 is met (`PH2-E5-02`).
  **Watching** a mainnet contract is not a money write: since fase B1 (2026-12-10) `POST /watchlist` accepts the networks in the Worker var `WATCH_NETWORKS` (comma-separated `testnet`/`mainnet`; unset = `testnet`; anything else leaves the watchlist routes unmounted, `503`). A network outside it answers `422 NETWORK_NOT_WRITABLE`. Autopilot and Extend now follow a separate var, `AUTOPILOT_NETWORKS` (fase B3b, same grammar, unset = `testnet`, malformed = routes unmounted `503`): `PATCH /watchlist/{id}` with autopilot on, and `POST /jobs` (`network` in the body), answer `422 NETWORK_NOT_WRITABLE` outside it. It is unset in every environment until the staging canary. Autopilot on a mainnet item copies the caller's own linked testnet wallet row to mainnet (a G-account is the same account on both networks); `DELETE` of a wallet link removes every network's row. The scheduler observes mainnet items read-only when it has `MAINNET_RPC_URL` (secret) or `MAINNET_RPC_URLS` (public, comma-separated), using the first that proves the mainnet passphrase ([`docs/ops/environments.md`](ops/environments.md)).
- **Offer an operator-alert test route.** `PH2-E4-09`: the sender exists and is not mounted (§6a). Evergreen PM (relayed), 2026-11-22, not Fatih: the trigger stays unwired. A request cannot choose a recipient.

## 9 · The error envelope (CEF)

```json
{ "error": { "code": "DAILY_LIMIT_REACHED", "message": "…", "retryable": false, "details": {} } }
```

- `code`: stable, `UPPER_SNAKE`. Clients branch on it, never on `message`.
- `message`: for logs and developers. The dashboard writes its own copy per code.
- `retryable`: true only where retrying the same request can succeed: `RATE_LIMITED`, `UPSTREAM_UNAVAILABLE`.
- **An error never echoes a secret, an RPC URL, an email that isn't the caller's own, or another user's data.**

Codes used above: `CSRF_FAILED`, `RATE_LIMITED`, `CODE_INVALID`, `WALLET_LINKED_ELSEWHERE`, `WALLET_PAYS_FOR_WATCHED_CONTRACT`, `CHALLENGE_INVALID`, `NETWORK_UNAVAILABLE`, `NETWORK_NOT_WRITABLE`, `THRESHOLD_BELOW_FLOOR`, `AUTOPILOT_OFF`, `ALLOWANCE_MISSING`, `ALLOWANCE_EXPIRED`, `DAILY_LIMIT_REACHED`, `EXTEND_NOW_DISABLED`, `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_KEY_REUSED`, `INVALID_REQUEST`, `NOT_FOUND`, `METHOD_NOT_ALLOWED`, `UNAUTHENTICATED`, `UPSTREAM_UNAVAILABLE`, `EMAIL_NOT_SENT`.

`INVALID_REQUEST` is the generic validation code (added with `PH2-E2-05`; the watchlist routes use it). `retryable: false`. `details.field` names the offending field and never echoes the value sent.
- `400`: the request is malformed. The body is not a JSON object, a field has the wrong type or shape, an unknown field was sent, a path segment is not a valid network or contract ID, a `budget` amount is `"0"`, or `perJobMaxStroops` is above `per30DaysMaxStroops` (§6).
- `422`: the request is well-formed but refused on its meaning. Today that is a `POST /watchlist` past the 50-item cap (`details: { field: 'body', limit: 50 }`, §6), `autopilot.extendToLedgers` not above `thresholdLedgers`, an `autopilot.payerWallet` that is not linked to the caller, an `autopilot.payerWallet` that the caller linked **at or before their account's last reactivation** (the message says to sign with that wallet again, §10), and a `PATCH /me/alert-preferences` for a required alert kind (§6a).
- **The web client has copy for it** (WEBF's, in `apps/web/src/lib/watchlist.ts`, #444; the copy belongs to the web client, not to the API contract). When `POST /watchlist` answers `INVALID_REQUEST` (`400` or `422`, the code decides, not the status), the dashboard says: "The API did not accept this request, so nothing was added. The scan above is unaffected: it read the chain directly." If the scan declared more data keys than a watchlist item takes, it appends: "This scan declared N data keys, and a watchlist item takes at most 100." (N is the number declared). It branches on the code, never on `message`.

**Known limitation: an absent item and an unknown route look the same.** `DELETE /watchlist/{network}/{contractId}` (and `PATCH`) for an item the caller does not have answers `404 NOT_FOUND`, and so does a path the API does not serve at all, such as `/watchlist/a/b/c`. The two differ only in `message` ("No such watch item." and "No such route."), which is not part of the contract, so a client that branches on the code and status cannot tell them apart. This is documented, not a planned code change. A malformed `network` or `contractId` segment is not part of it: that is `400 INVALID_REQUEST`. The web client shows "Nothing to remove for this account." for the `DELETE` case (its copy, see §9a).

`METHOD_NOT_ALLOWED` is `405` with `retryable: false`: the path exists but not for that method (live in `apps/api` since #387).

**`UPSTREAM_UNAVAILABLE` means something the API depends on did not answer, or is not set up:** the RPC, the database, the mail provider (busy, down or unreachable), or a required setting that is unset. It is never reported as "unhealthy" or "not found": absence is not health.

**`EMAIL_NOT_SENT` (`502`, `retryable: false`) means the mail provider refused this sign-in send.** Retrying the same request will not help; it needs a setting changed or a different address. Only `POST /auth/email/start` returns it. It tells the caller the cause class (provider refusal rather than we are down), never which setting, and never whether an account exists.

**Diagnosing a refused send.** The Worker writes one JSON line to `console.error`, event `auth.email_send_failed`, with only these fields: `provider` (`resend`), `kind` (`rejected` or `unavailable` or `network`), `reason` (our own token, e.g. `testing_recipient_restricted`, `sender_domain_not_verified`, `api_key_rejected`, `recipient_invalid`, `sender_invalid`, `quota_or_rate_limited`, `provider_5xx`, `network_error`, `request_invalid`, `unexpected_redirect`, `unclassified`), `httpStatus` and `providerErrorName` when the provider answered, `fetchErrorName` when building the request or `fetch` itself threw (`kind: network`; only the thrown error's `name`, kept only if it is 1 to 64 letters, e.g. `TypeError`; never its message), and, for `kind: network` only, `fetchStage`, `keyLength`, `keyHasNonPrintableAscii`, `keyHasInnerWhitespace` and, for the `send` stage, `elapsedMs` (below), `senderDomain`, `recipientDomain`, `environment`, and `rayId` when `cf-ray` is present. **Telling a refused request from a failed connection.** A `TypeError` from `fetch` can mean either. The mailer therefore builds the request first and calls `fetch` second, and logs which step threw. `fetchStage` is a closed list: `build` (constructing the request threw, so nothing was sent; `reason: request_invalid`) or `send` (`fetch` itself threw; `reason: network_error`). Either way `kind` stays `network` and the answer is the same `503`, byte for byte, whether or not the address has an account. `keyLength` is the trimmed key's length in a bucket, `0`, `1-31`, `32-63`, `64-127` or `128+`, never the exact length (a Resend key has one fixed-looking shape, so four wide buckets tell a reader nothing it could not guess). `keyHasNonPrintableAscii` is true if any character of the trimmed key falls outside `0x21` to `0x7e` (a space, a control character or a non-ASCII character), and `keyHasInnerWhitespace` is true if the trimmed key has whitespace in the middle. Both are booleans computed from the key and never carry any of it. `elapsedMs` (`send` only) is the whole milliseconds from just before `fetch` to the throw, rounded to 100, so a refused or unresolvable connection reads near `0` and a timeout reads large; **whether the Workers clock advances faithfully across that wait is undetermined here**, so read a `0` as "quick", not as proof. A `TypeError` at `fetchStage: send` with `elapsedMs` near `0` can also be a wrong `this` binding (Workers' `fetch` throws `Illegal invocation` when called as a method of another object); the mailer now calls `fetch` with no `this`, and whether that was the cause of the preview `503` is undetermined until the first send after this change is read in the log. **A redirect from the provider.** The send request uses `redirect: "manual"`. Workers does not implement `redirect: "error"`; per the Workers docs (Request, read 2026-10-24) it throws a `TypeError` when the request is built, before anything is sent, which would show here as `fetchStage: build`, `reason: request_invalid`, `fetchErrorName: TypeError`. The mailer no longer sets it. With `manual`, any `3xx` answer (or an opaque redirect, status 0) is never followed and its `Location` is never read, so the `Authorization` header goes only to `https://api.resend.com/emails`; it is a failed send logged as `kind: unavailable`, `reason: unexpected_redirect`, with `httpStatus` for a real `3xx` and none for an opaque one. `unavailable`, not `rejected`, because `rejected` answers `502 EMAIL_NOT_SENT` and the page then tells the person to use a different address, which a redirect from Resend's API has nothing to do with; the person gets the plain `503`, byte for byte the same whether or not the address has an account. Retrying will not fix a redirect; it needs an operator to look at the log. Whether `redirect: "error"` was the cause of the preview `503` is undetermined until the first send after this change is read in the log. **What this split does and does not prove.** The `build` step runs `new Request(url, init)`, and workerd's own `fetch(url, init)` begins by running the same constructor on the same arguments (workerd `http.c++`, `fetchImpl`, read 2026-10-24; Workers docs, Request), so a constructor throw is reported as `build` and a later throw as `send`. Verified here only on Node 24 (undici), where a header value with a newline, a carriage return, a NUL, a non-Latin-1 character or a lone surrogate makes the constructor throw, and a space, a tab or BEL does not. **Not verified: the Workers runtime itself** (what it rejects in a header value, and that a `build`-stage throw there is always raised before any connection). The sender, the recipient and the sign-in code go into the JSON body only, never a header, so they cannot make the request invalid. The Worker trims whitespace around `EMAIL_API_KEY` before using it, and an all-whitespace value counts as unset (`503`, nothing sent). **Never logged: the full recipient address (the domain only), the API key, the sign-in code, or the provider's message text** (Resend's sandbox message contains the account owner's address). Where the line can be read depends on Workers Logs or `wrangler tail`; whether Workers Logs is enabled is undetermined here.

## 9a · The error taxonomy, user-facing (WEBF)

This replaces the provisional set. §9's envelope is unchanged; this is the part
the dashboard branches on and what it says to a person.

**Three rules before the table.**

1. **The client branches on `code` and never on `message` or on the HTTP
   status.** Two codes share a status all over this spec — `422` carries six —
   so a status is not a branch.
2. **The set is closed, and the default is `undetermined`.** An unrecognised
   code must render as *"we could not establish this"*, never as an empty
   state, a zero or a success. A dashboard that meets a code it does not know
   and shows nothing has invented an answer. A new code is therefore a
   deliberate client change, and adding one to the server without telling the
   client degrades gracefully instead of lying.
3. **Every code has one of two kinds of next step, and the table says which:**
   something the user can do, or nothing they can do. *Nothing they can do* is
   a real and acceptable answer, written as such. What is not acceptable is an
   error that implies an action the user does not have.

### Authentication and session

| Code | The UI shows | Next step |
|---|---|---|
| `CODE_INVALID` | "That code did not work. It may be wrong, used or expired. Ask for a new one." | Re-send. **One message for expired, used and wrong, because the server deliberately answers all three identically** (§4) — copy that distinguished them would leak what the server refuses to |
| `UNAUTHENTICATED` | the signed-out state for the whole screen, not an error toast | Sign in. The screen's own data is cleared first: a stale watchlist under a sign-in prompt is another user's data as far as the next person at that keyboard knows |
| `EMAIL_NOT_SENT` | "The code could not be sent to that address. Nothing was sent. Trying again will not help; use a different address." (proposed; WEBF owns the copy) | Use a different address. Nothing else the user can do. Not retried automatically |
| `CSRF_FAILED` | "This page was open too long. Reload and try again." | Reload. Never retried automatically — a silent retry of a state-changing request is the thing CSRF protection exists to stop |
| `RATE_LIMITED` | "Too many codes asked for. Try again in N min." from `Retry-After` (the login screen: there `RATE_LIMITED` comes only from `POST /auth/email/start`, and wrong guesses are `CODE_INVALID`, never `429`; the watchlist uses generic wording) | Wait. The control is disabled for that long rather than left clickable, and the countdown is shown |
| `WALLET_LINKED_ELSEWHERE` | "That wallet is already linked to another account." | **Nothing they can do here.** No "contact support" — there is no support channel, and offering one is a promise with a date on it |
| `CHALLENGE_INVALID` | "The signing request expired. Try linking again." | Retry from the start. Never reuse a challenge |
| `WALLET_PAYS_FOR_WATCHED_CONTRACT` | which watched contracts this wallet pays for, and that unlinking does not stop the allowance on chain | Move those contracts to another wallet or turn their autopilot off, **and** the revoke button beside unlink. *(Row added by CEF when folding #351, for Fatih's unlink decision; copy for WEBF to confirm.)* |

**The rule the login screen is built around:** nothing on it may suggest an
email session can move XLM (`PH2-E3-01`, ADR-008). That is copy, not an error
code, and it is why "Extend now" is never reachable from a signed-in state
without a linked wallet and a live allowance — the button is absent, not
disabled.

### Health, and the three honest states

**This is not an error taxonomy and it must not be rendered as one.** Core
emits `'healthy' | 'warning' | 'critical' | 'unknown'` plus `isExpired`, and
`PH2-E1-01` adds `expired` as its own TTL status. The dashboard renders
**three conclusions**, which is the product's thesis and not a style choice:

| Conclusion | From | Rendered as |
|---|---|---|
| **healthy** | `health: 'healthy'` with its observation | the healthy chip and its word |
| **at risk** | `'warning'`, `'critical'`, or expired | the matching chip; `expired` carries *archived* or *deleted*, never the same chip for both |
| **undetermined** | `'unknown'`, a missing observation, or **any failed read** | its own colour, its own shape and its own word |

- **Absence is not health.** `UPSTREAM_UNAVAILABLE` on a watch item renders
  **undetermined**, never "healthy", never an empty row, never "not found".
  This is the one the taxonomy exists for.
- **The UI must distinguish two things that both render undetermined:** *the
  API answered and could not establish the state* versus *the API did not
  answer*. Same colour, different sentence, because the first is about the
  contract and the second is about us.
- **"No entry came back" is not undetermined.** It is a finding with its own
  copy, reported as a result with its observation. *(CEF, folding: on the wire
  it is never the `NOT_FOUND` error code. `POST /scans` answers `200` with an
  `entry-not-found` issue in the `ScanResult`, exactly as `scan --json` does.
  `NOT_FOUND` is for a missing route resource, such as an unknown job ID, or a watch item the caller does not have, §9.)*
- **A health state without `observedAtLedger` is a client-side error, not a
  state to render.** §2 says the API never returns one; if it does, the
  dashboard shows undetermined and that is a P0 against the Definitions of
  Done, not a display bug.

### Watchlist, jobs and allowance

| Code | The UI shows | Next step |
|---|---|---|
| `AUTOPILOT_OFF` | the autopilot toggle, with what turning it on needs | Turn it on. This is a precondition stated as one, not a failure |
| `ALLOWANCE_MISSING` | "No allowance yet. Approve one to let Evergreen extend for you." | Approve, in the user's wallet — **with the full §3.3 disclosure, every time**: amount in XLM *and* stroops, the spender, the expiry as a date *and* a ledger, and that a new approve **replaces** the current cap |
| `ALLOWANCE_EXPIRED` | the amount and the ledger it expired at, not just the word | Re-approve, same disclosure. Shown with how long the autopilot has been stopped, because an expired allowance silently not protecting a contract is the failure this product names |
| `DAILY_LIMIT_REACHED` | "You have used today's extends for this contract (N of N)." with the reset time, from `details` or the item's `extendNow` | Wait, or let the autopilot handle it. **The screen states the limit before it is reached** (Fatih, 2026-10-21) — a limit a user discovers by hitting it reads as a fault, so the count is shown beside the control from the first use, not only on refusal |
| `EXTEND_NOW_DISABLED` | "Extend now is switched off on this network for now. Autopilot still extends on its own schedule." | Nothing. The dashboard hides the button while the item's `extendNow.enabled` is false, so this is reached only by a stale page |
| `THRESHOLD_BELOW_FLOOR` | the floor, and that it comes from the engine's measured scheduler gap | Raise the threshold. **The floor's number is quoted from the API, never typed into the client** |
| `NETWORK_NOT_WRITABLE` | "That network cannot be written to from here. Nothing was added." (the web client's copy, `apps/web/src/lib/watchlist.ts`; names no network and gives no date) | Nothing. **Should be unreachable from this UI** — see below |
| `NETWORK_UNAVAILABLE` | "That network cannot be read here yet." | Switch back to testnet |
| `IDEMPOTENCY_KEY_REUSED` | "That action was already taken." and then the existing job | **Nothing to retry** — this is the protection working, so it reads as information, not failure |

**`NETWORK_NOT_WRITABLE` should be unreachable from the dashboard** and is
listed so it is handled rather than assumed away. The site refuses to be
*built* for anything but testnet (`PH2-E1-03`), so a client that could send a
mainnet write would be a second defect. If it ever arrives, the client
shows the sentence in the table above, in the *undetermined* tone with the word
"not added" (`POST /watchlist`, #444). That wording is the web client's copy
(WEBF's path), not part of the API contract.

Also in the web client's copy (WEBF's path, not part of the API contract):
`INVALID_REQUEST` is in the client's known-code list and has its own sentence
(§9); a `DELETE` that answers `NOT_FOUND` shows "Nothing to remove for this
account."; and `UPSTREAM_UNAVAILABLE` on the watchlist no longer names a cause:
"The API answered, but could not complete this, so the watchlist could not be
read. This is about us, not your contracts." for `GET`, and "The API answered,
but could not complete this. Nothing was confirmed as added." for `POST`.

**One thing the client needs that §7 does not provide.** `ALLOWANCE_EXPIRED`
and `GET /allowance` give a status, and the copy above needs *how long it has
been expired* to say "nothing has been protected since …". `liveUntilLedger`
plus `observedAtLedger` is enough to derive it, and the client should derive it
rather than ask for a field. Noting it so nobody adds one.

---

## 9b · Screen → call map (WEBF)

What each screen calls, and what it must not. **No screen calls a route it does
not need** — the watchlist does not fetch allowance state until an item shows
autopilot, because a page that reads a wallet's balance to render a list has
made a list into a financial disclosure.

| Screen | Card | On load | On action |
|---|---|---|---|
| `/` landing, `/docs/*`, `/about/` | shipped | **nothing.** Static, and they stay static | — |
| the shell's status bar | shipped | one RPC read, in the browser, no API | — |
| `/dashboard/scanner/` (anonymous scan) | `PH2-E3-03` | nothing | `POST /scans`, **or the browser's own scan as today** — see the note below |
| login | `PH2-E3-01` | `GET /me` | `POST /auth/email/start` → `POST /auth/email/verify` |
| account | `PH2-E3-01` | `GET /me` | `POST /wallets/challenge` → `POST /wallets`; `DELETE /wallets/{account}`; `POST /auth/logout` |
| watchlist | `PH2-E3-02` | `GET /watchlist` | `POST /watchlist`; `PATCH …`; `DELETE …` |
| one watch item | `PH2-E3-02` | from the list's `lastObservation` — **no second call** | `POST /scans` to refresh; `GET /jobs?contractId=` for its history |
| extend (WEBR) | `PH2-E3-04` | `GET /wallets/{account}/allowance` | `POST /jobs` with `Idempotency-Key`; then `GET /jobs/{id}` |
| allowance (WEBR) | `PH2-E3-05` | `GET /wallets/{account}/allowance` | nothing through the API — the wallet signs, the API reads |
| support (WEBR) | `PH2-E3-07` | nothing | nothing |

**Anonymous scan keeps working in the browser, and that is a decision, not an
omission.** Scanning from the browser straight to the chain is a trust property
the product argues for: anyone can check a contract without trusting us, and it
costs about 165 KB gzipped per live page (measured, `PH2-BL-03`). Fatih
confirmed it on 2026-10-15. `POST /scans` exists for the watchlist's add and
refresh paths, where there is a server in the loop anyway.

**`GET /me` is the session's single source of truth** and carries the CSRF
token, so every screen that can make a state-changing request has it from one
call. A screen that has not called `GET /me` may not render a signed-in state.

---

## 9c · What may be cached (WEBF)

The discipline the site already has: **a figure read live says so, and a figure
that was recorded says when.** This maps it onto the API.

| Data | Cache | Why |
|---|---|---|
| `GET /me` | in memory, for the page's life | Invalidated by logout and by any `UNAUTHENTICATED`. Never `localStorage`: a session fact in a store that outlives the session is how the next person at that keyboard sees the last one's state |
| `GET /watchlist` | yes, with its `lastObservation` age **shown** | The list is the engine's last scan, not now. The age is rendered beside every health state, not hidden in a tooltip |
| `POST /scans` results | yes, keyed by `(network, contractId, dataKeys)`, age shown | A scan is an observation at a ledger. It does not become stale, it becomes **older**, and the UI says how much |
| `GET /jobs/{id}` **while in flight** | **never** | A job moves through pull, extend, reconcile. A cached "pulled" rendered as current is a wrong answer about money |
| `GET /wallets/{account}/allowance` **before signing** | **never** | The screen that asks a user to approve a cap must show the cap that is live at that moment. §3.3's "a new approve replaces the current one" is only true copy if the current one is current |
| `GET /ledger` | yes, paginated, append-only | Rows do not change once written |
| the status bar's ledger | not cached | It is the page's one claim to being live |

**Two rules that outrank the table.**

- **Nothing cached is rendered without its age.** If a screen cannot show the
  age, it may not use the cache.
- **Cache is per session and in memory.** No `localStorage`, no
  `sessionStorage`, for anything derived from a signed-in call. The site's own
  rule for browser storage is per-viewer conveniences only, and a watchlist is
  not a convenience.

---


## 10 · Decided, and still open

**Decided by Fatih, 2026-10-20:**
1. **Location:** option B (§1).
2. **A wallet that pays for a watched contract cannot be unlinked.** The revoke button is shown next to unlink (§4).
3. **Session lifetimes, sign-in codes and rate limits:** the starting values in §3, as configuration.
4. **"Extend now"** is limited per contract, at 3 a day. **Amended 2026-10-23 (PM decision, on Rakha's proposal in #350): per (user, contract), still 3 per rolling 24 hours, still only jobs that pulled funds; the counting index change is Rakha's `0002_*` migration.** The original text follows. The count travels on each `WatchItem` (`extendNow`), not on `GET /me`. That answers WEBF's question 6 the other way, because the limit is per contract and §9b renders one item from the list without a second call.
5. **The cap-sizing estimate** can now use the provisional fee (`PH2-E5-03`, 2% of charged rent, minimum 25,000 stroops), computed from core's `hostedFeeStroops()`; the value is re-measured in `PH2-E5-02`.

**Decided by Fatih, 2026-10-22** (after Rakha's review of #350):
- **Account:** Pages and the API Worker share one Cloudflare account (§1; decided on #310 on 2026-10-18, confirmed for the spec today).
- **`DELETE /watchlist` is a soft delete** with `removed_at`; the jobs FK stays `ON DELETE RESTRICT` (§6).
- **The "Extend now" window is a rolling 24 hours**, 3 per contract. It is not an account-level brake (§7).
- **Only a job that pulled funds counts as a use.** `preflight-failed`, `cancelled` and refused-before-queuing never consume quota (§7).
- **Idempotency keys live as long as the job row** (§7; confirmed by Rakha on #350).
- **Personal-data deletion is a soft delete** (Fatih, 2026-10-22; Rakha's point 11). Deleting an account deactivates it: the user row, its email and linked wallets stay in the database, marked deactivated, and sessions are revoked. **Consequence:** because the email and personal data stay stored, the custody statement (`PH2-E4-06`) and all public copy must say accounts are **"deactivated and can be reactivated by email", never "deleted"**.
- **A deactivated user who signs in again with the same email gets the old account reactivated** (Fatih, 2026-10-22). **Reactivation by email does not re-enable autopilot or allowance use.** Every watch item's autopilot comes back off, and the engine draws on no allowance, until the user re-signs with their wallet (the §4 challenge) and turns autopilot on again. **How that is enforced** (Rakha, #385 option 2; migration 0004): reactivation stamps `users.reactivated_at`, and a wallet counts as an autopilot payer only if the account was never reactivated or the wallet's `linked_at` is **strictly after** that instant. Re-signing refreshes `linked_at`. The API's PATCH and the engine's planner apply the same condition, so a stale wallet cannot be turned back on through either. Until the user signs again the wallet still appears in `GET /me`; PATCH answers `422` and says to sign again. An email session never authorises XLM movement (ADR-008). **One email can never have two accounts:** reactivation is the only path, never a fresh account (ADR-008, 2026-10-22).
- **`focuswebstudio`** (the shared account's other Worker) stays as it is, not deleted (Fatih, 2026-10-22), and is reviewed again at `PH2-E5-02`. Whether it draws on Workers Paid's included usage is undetermined until the billing check.
- **Observation and allowance history are kept forever** until the DoD-2 evidence is gathered (Fatih, 2026-10-22; Rakha's point 10). Retention is decided again after that.
- **One shared Cloudflare account** supersedes the 2026-10-15 project-owned decision (#299, #310); reviewed again at `PH2-E5-02` (ADR-003, 2026-10-22).

**Still open:**
6. ~~Which account the dashboard's Pages project lives in.~~ Resolved 2026-10-22, above.
7. **Router-contract extends** (`PH2-E4-07`) do not pass through a job. If the router is viable, how its transactions reach the fee ledger (DoD-1 counts "an extend recorded in the fee ledger") needs a route. That is undecided until the spike's verdict.
8. **Rakha's schema review** (`PH2-E2-03`). Where the stored shape disagrees with §6 and §7, the schema wins. The allowance history behind `lastKnown` is one thing it must hold. His 2026-10-21 points 1–4, 7 and 12 are applied; these stay open:
   - `fee_ledger.job_id` is `NOT NULL`, so router extends cannot be recorded without a job (his point 9; same as item 7).
   - ~~Retention of observation and allowance history (point 10).~~ Decided 2026-10-22: kept forever until DoD-2's evidence is gathered.
   - ~~Personal-data deletion (point 11).~~ Decided 2026-10-22: soft delete, "deactivated" in all copy.
   - The scheduler window behind autopilot dedupe (point 7, `PH2-E4-04`).
9. **Machine-checkable form.** Once this text is agreed, the shapes above move into `packages/shared-types` as TypeScript types both sides compile against. That is a shared-types change, so Fatih reviews it.
