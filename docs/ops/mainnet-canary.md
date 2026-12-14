# Mainnet canary on staging (fase B3e)

Fatih, 2026-12-14: "kalau bisa mainnet kita nyalakan dulu". The first real-XLM run of the mainnet money path, small and capped, on staging only. It passes when **3 Extend now jobs** book with `unexplained = 0` and no subsidy. Then Fatih reads the books and decides on production (B3f).

## Limits (code and config)

| Limit | Value | Where |
|---|---|---|
| Per job | 0.5 XLM (`MAINNET_MAX_PULL_PER_JOB_STROOPS=5000000`) | staging scheduler var; code ceiling 1 XLM |
| Per 24 h | 2 XLM (`MAINNET_MAX_PULL_PER_DAY_STROOPS=20000000`) | staging scheduler var; code ceiling 5 XLM |
| Jobs per tick | 1 | code |
| Allowance | at most 5 XLM, expiring | Fatih's `approve` |
| Extend now | 1 per contract per 24 h | API |

The money path uses the public Lightsail RPC for the canary (passphrase-checked). A keyed RPC secret replaces it before production.

## Steps

1. **Engine key.** Done 2026-12-14 (run 49217350180): staging mainnet engine spender `GD7HMPDFU7422K3VUJZWYSWFJOXAAO6KGLYAICJVWJC3X2JVC4WIA4AT`.
2. **Float.** Fatih sends 10 XLM to that public key from his own wallet.
3. **Payer wallet.** Fatih's mainnet Freighter account is the same G-account he linked on staging (testnet). It needs about 6 XLM: 5 for the allowance, the rest for reserve and fees.
4. **Contracts.** On staging Overview, add up to 3 mainnet contracts (network: Mainnet). Wait one tick (15 min) for the first observation, then note each contract's TTL on its page.
5. **Allowance.** Stellar Lab (lab.stellar.org), network **Mainnet**, Build transaction:
   - source account: the payer (Fatih's G-account)
   - operation: Invoke contract, contract `CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA` (native XLM SAC), function `approve`
   - `from` = payer, `spender` = engine public key from step 1, `amount` = `50000000` (5 XLM), `expiration_ledger` = current mainnet ledger + 518400 (about 30 days)
   - Simulate, sign with Freighter (mainnet), submit.
6. **Autopilot on, then Extend now.** On staging, signed in, open the browser console on any dashboard page and paste the snippet below once per contract (replace `C...`, `G...`, `EXTEND_TO`). `EXTEND_TO` = the contract's current TTL + 50000 ledgers (a small top-up, well under 0.5 XLM for a small contract).
7. Wait for the next tick. Each job shows on Activity. Claude checks the books in the staging database after each one.

```js
// Staging only. Turns autopilot on for one mainnet contract, then queues one Extend now.
const CONTRACT = 'C...';
const PAYER = 'G...';
const EXTEND_TO = 0; // current TTL + 50000
const me = await (await fetch('/api/v1/me', { credentials: 'include' })).json();
const h = { 'Content-Type': 'application/json', 'X-Evergreen-CSRF': me.csrfToken };
const patch = await fetch(`/api/v1/watchlist/mainnet/${CONTRACT}`, {
  method: 'PATCH', credentials: 'include', headers: h,
  body: JSON.stringify({ autopilot: { enabled: true, payerWallet: PAYER,
    thresholdLedgers: 17280, extendToLedgers: EXTEND_TO,
    budget: { perJobMaxStroops: '5000000', per30DaysMaxStroops: '20000000' } } }),
});
console.log('autopilot', patch.status, await patch.text());
const job = await fetch('/api/v1/jobs', {
  method: 'POST', credentials: 'include',
  headers: { ...h, 'Idempotency-Key': crypto.randomUUID() },
  body: JSON.stringify({ network: 'mainnet', contractId: CONTRACT, kind: 'extend-now' }),
});
console.log('extend now', job.status, await job.text());
```

## Stop

Any of these stops the canary: set `HOSTED_MODE_MAINNET` to anything but `live` on the staging scheduler (a one-line PR, or the Cloudflare dashboard), or revoke the allowance (`approve` with amount `0`). A job that already pulled still extends and refunds.
