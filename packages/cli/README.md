# `evergreen` (CLI)

**Find out when your Soroban contract's data expires, and what keeping it alive costs.**

Soroban ledger entries have a TTL measured in ledgers, not seconds. Every closed ledger decrements it. When it runs out the entry is **archived** — or for temporary entries **deleted outright**. An archived entry is restored, and charged for, by the next invocation that lists it in its restore list (simulation fills that list in), and it has to be restored before it can be extended. Deleted data is gone at any price. `evergreen scan` tells you how long you have, what happens when time runs out, and what an extension would cost.

`scan` is read-only: it never signs or submits. [Manual extension](#manual-extension-testnet) simulates by default and requires explicit flags before signing or submitting.

## Quickstart

Scan any Testnet contract directly from npm — you do not need to own it, and no
wallet or signup is involved:

```bash
npx @evergreen-stellar/cli scan CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L
```

That contract is our public test subject, so the command works before you have one of your own.

```
Coverage: known keys only — contract storage has NOT been fully enumerated.
  CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L: 0 explicit data key(s)
  No data keys were supplied, so any further entries are unread.

HEALTHY  instance  AAAABgAAAA…
  contracts:  CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L
  remaining:  1,424,255 ledgers — live
  ends at:    ledger 6,025,589
  approx:     2026-12-01T18:58:54Z (estimate — ledgers are the truth)
  observed:   ledger 4,601,334
  health:     HEALTHY — Above threshold.

HEALTHY  code  AAAAB8flXw…
  …

Worst entry health: HEALTHY (warn below 120,960 · act below 17,280 ledgers)
```

**That coverage block is the first thing printed, deliberately.** A scan reads the keys it is given and cannot enumerate a contract's storage, so `HEALTHY` means *"everything I was asked to check is healthy"* and never *"this contract is healthy"*. Ledger numbers drift between runs; yours will differ.

### What will it cost to keep alive?

```bash
npx @evergreen-stellar/cli scan CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L --cost --ledgers 518400
```

```
Cost to extend 2 entries by 518,400 more ledgers
  total   about 0.82 XLM  (8,212,414 stroops) — what leaves the account
    rent  about 0.82 XLM  (8,188,798 stroops)
    fees  about 0.0024 XLM  (23,616 stroops) — non-refundable resource + base fee

  99% of that rent is one entry (AAAAB8flXw…). Code entries hold the
  Wasm and are usually the expensive one — and the one shared between contracts.
```

Prices come from simulating the real operation against the network, not from a formula. **They are estimates**: rent pricing moves with network state and has differed ~18% between days, which is why the figures are rounded and labelled "about".

### For CI

```bash
npx @evergreen-stellar/cli scan <contract-id> --threshold 120960 --require-declared-scope --json
```

`--threshold N` sets the act-now boundary in ledgers for this run. A repository
that wants about a week of warning can use `120960`; the CLI default remains
`17280` (about one day). Both health tiers move with the selected threshold.
Exit code `0` is healthy, `1` is at or below the threshold, `2` is an error and
`3` is an incomplete scan. See [Coverage and exit codes](#coverage-and-exit-codes)
— the distinction between `1` and `3` matters more than it looks.

## The two things people get wrong

**Archived is not deleted.** Instance, code and persistent entries are *archived* and can be restored. **Temporary entries are deleted and cannot be.** The output always says which, because telling someone their recoverable data is gone — or that their unrecoverable data can be restored — is worse than saying nothing.

**Contracts built from the same Wasm share ONE code entry.** If you deploy 40 vaults from one Wasm, that is 40 contracts and one `ContractCode` entry. When it expires, all 40 stop working at the same moment — and a per-contract scan shows 40 healthy contracts right up until they die together. `evergreen` deduplicates by ledger key, tells you when an entry is shared, and grades severity by how many contracts an entry takes down.

A scan of a single contract says so explicitly, because it *cannot* know who else built from that Wasm:

```
⚠ sharing:  code entries are shared by every contract built from the same Wasm.
            This scan saw 1. Others may depend on this entry and are invisible here —
            pass them together to see the real blast radius.
```

## Options

```
--network testnet|mainnet which network to read (default testnet; see below)
--json                     machine-readable output; the complete record
--cost [--ledgers N]       estimate the cost of N more ledgers (default 518,400 ≈ 30 days)
--keys-file <path>         supply explicit persistent/temporary data keys
--no-data-keys             assert this contract has none beyond its instance
--require-declared-scope   also exit 3 when scope was not declared (for CI on a contract you own)
--threshold N              act-now threshold in ledgers (default 17,280)
--help                     short overview of both commands, without connecting
                           (evergreen scan --help for the full scan reference)
--version, -v              print the installed version and exit
```

### Choosing the network

`evergreen scan` reads **testnet** by default. To read mainnet instead, pass `--network mainnet` or set `EVERGREEN_NETWORK=mainnet`; the flag wins over the variable.

- **Mainnet has no default RPC endpoint.** Set `SOROBAN_RPC_URL` to a mainnet RPC; without one, the command stops and says so. The Stellar Development Foundation runs public RPC for Testnet and Futurenet only, and mainnet RPC comes from third-party providers listed at [developers.stellar.org/docs/data/apis/rpc/providers](https://developers.stellar.org/docs/data/apis/rpc/providers). Evergreen does not recommend one.
- **`SOROBAN_RPC_URL` also overrides the default public Testnet RPC.**
- **The RPC's own network passphrase is checked before anything is read.** An endpoint that serves a different network from the one you chose is refused, with both names printed. A URL that *says* mainnet proves nothing.
- **`--json` records the network it read**, as `"network": "testnet"` or `"mainnet"`.
- **Evergreen only signs on testnet.** `extend` simulates and `--submit`s on testnet only. On mainnet the one mode allowed is `extend --build-only`, which prints an unsigned transaction for you to sign in your own wallet (see below).

`--ledgers N` means **"give me N more ledgers."** The protocol wants an absolute target rather than an increment, so the CLI computes that for you and caps it at the protocol maximum, saying so when it does.

## Data keys

The optional keys file contains only this property:

```json
{
  "dataKeys": ["<canonical base64 XDR LedgerKey>"]
}
```

Supply `ContractData` keys for the requested contract, with persistent or temporary durability. Instance keys, code keys, foreign-contract keys and malformed XDR are rejected. Instance/code keys are discovered automatically; duplicate supplied keys count once. See the [recorded public A keys](https://github.com/Fatihmaull/evergreen/blob/main/docs/evidence/2026-09-08-scan-entry-types/data-keys.json) for a concrete example. These keys identify that test contract only; a missing entry is possible on later reads.

## Coverage and exit codes

`getLedgerEntries` reads known keys; it does not enumerate arbitrary contract storage. Human output states this limitation, and JSON includes `coverage.mode: "known-keys"` plus each contract's count of unique, validated supplied data keys. A live instance is not evidence of healthy persistent storage. With no keys file, the command reads instance/code only.

| Exit | Meaning, in precedence order |
|---|---|
| `2` | Invalid arguments/input/response, network refusal or RPC failure |
| `3` | The scan came back **degraded** — an entry not returned, a TTL unavailable, an executable that cannot be followed, or nothing observed |
| `1` | All observations are available and at least one TTL is at or below the selected threshold (default 17,280 ledgers) |
| `0` | Everything the command was asked to check has known TTL above the selected threshold |

**`0` means "everything I was asked to check is healthy", never "this contract is healthy".** The command reads the keys it is given and cannot enumerate storage, so coverage is printed on every scan and belongs in how you read the result.

`--no-data-keys` asserts that this contract has no data keys beyond its instance, and is mutually exclusive with `--keys-file`. **Only the contract's author can know that** — it is a caller declaration recorded as `coverage.noDataKeysDeclaredByContract[id]: true`, never an on-chain completeness check. An empty keys file says "here are my keys: none"; only this flag says "there are none".

`--require-declared-scope` additionally exits `3` when a contract's scope was not declared. **Use it in CI on a contract you own** — `evergreen-check` sets it by default. It is off otherwise, because scanning a contract you did not write makes declaring scope impossible, and an exit code every default invocation triggers is not a signal. Programmatic callers get the same choice through `exitCodeFor(result, threshold, { requireDeclaredScope })`.

Precedence is **2 > 3 > 1 > 0**. If a low TTL is observed alongside a missing entry, exit is `3` and JSON still contains both findings. Exit `1` reports low TTL; it never requests or authorizes an extension — a future engine must evaluate observations, issues, policy, payer and budgets itself. See [ADR-006](https://github.com/Fatihmaull/evergreen/blob/main/docs/adr/ADR-006-scan-health-exit-codes.md), accepted 2026-09-10 as amended.

Zero applies only to the supplied/discovered keys; it never guarantees complete storage coverage. Missing entries are reported as issues, not asserted to be archived or deleted. Temporary entries expire by deletion; other supported entry types archive. Zero remaining ledgers is still the final live ledger.

`--json` emits `ScanResult` alone on stdout once scanning starts, including partial results. Argument/file/connection failures emit a diagnostic on stderr and exit `2`. Successful entries survive another batch's failure. Dates are approximate display projections; each entry's own observation ledger drives its TTL math.

### ⚠️ Breaking in 0.2.0: expired entries in `--json`

An entry past its final live ledger is no longer `ttl.status: "known"` with a negative count ([#235](https://github.com/Fatihmaull/evergreen/issues/235)). RPC keeps returning an archived entry with `liveUntilLedgerSeq: 0`, and 0.1.x passed that placeholder through as if it were a measurement:

```json
"ttl": { "status": "known", "endsAtLedger": 0, "remainingLedgers": -4896141 }
```

From 0.2.0 the same entry reads:

```json
"ttl": { "status": "expired" }
```

- **`ttl.status` gains a third value, `"expired"`.** That arm has no `endsAtLedger` and no `remainingLedgers`.
- **`endedAtLedger` appears only when RPC reported a real, non-zero final ledger** that is already past.
- **`issues[]` gains `kind: "entry-expired"`**, one per expired entry. So `issues.length === 0` no longer reads an archived contract as clean.
- **`"known"` now always means live:** `remainingLedgers` is never negative.
- **Exit codes are unchanged:** an expired entry still exits `1`.

**If your script reads `ttl.remainingLedgers` or `ttl.endsAtLedger`, branch on `ttl.status` first.** A script that treated every non-`"known"` status as "unread" will now mislabel expired entries.

## Publication

The public npm package is `@evergreen-stellar/cli`, with command name `evergreen`.
`publishConfig.access: public` is part of the package manifest. The `scan` command
is read-only and submits no transactions.

## Manual extension (Testnet)

Simulate using your funded public Testnet payer; the package is already built:

```bash
npx @evergreen-stellar/cli extend <contract-id> --ledgers 1000 --source-account <G-public-account> --json
```

`--ledgers N` adds N ledgers to each selected entry. The target is computed separately for every entry and capped at `max_entry_ttl - 1` from live network configuration. Capping is reported. Instance only is the default; `--keys-file keys.json` adds explicit persistent/temporary keys. Shared Wasm requires `--include-code`: extending it also benefits contracts outside this scan. Selected scope never establishes whole-contract protection. Expired or unreadable selected keys are refused; restore is not automated.

The public payer can also come from `EVERGREEN_SOURCE_ACCOUNT`. There is no fallback payer and no automatic funding. Simulation does not resolve a secret, sign, or submit. A zero exit means simulation completed, not that TTL changed.

After reviewing the selected keys, target and fee, an explicit live request is:

```bash
npx @evergreen-stellar/cli extend <contract-id> --ledgers 1000 --source-account <G-public-account> --submit --secret-env EVERGREEN_SECRET_KEY --max-fee-stroops <reviewed-total-budget> --json
```

Export the secret through your private shell environment or secret manager first; never paste it into command arguments or commit it. `--secret-env` names a variable, not a secret. This command does not automatically load `.env`. A wrong key/payer, operation, footprint, network, fee or validity interval is rejected before signing. This plain local adapter is not the W3 on-chain policy signer.

The fee cap bounds the sum of prepared envelope fees for the command, in integer stroops. Each entry gets one sequential transaction with a fresh account sequence. Fees shown are prepared upper bounds, not receipts. The cap is never silently increased. The command stops on any failure and reports previous outcomes and unattempted keys.

Previews go to stderr **before signing**, including the prepared hash (not yet sent); JSON stdout contains one final report. Preserve both outputs. Exit 0 requires all entries to be simulated, justified no-ops, or confirmed and post-verified live successes. Exit 2 covers errors and partial/unconfirmed outcomes. A `submitted` record is not success: reconcile that exact hash through RPC `getTransaction` and re-read TTL before retrying. A timeout or NOT_FOUND does not authorize a replacement. No automatic retry is performed, including for TRY_AGAIN_LATER. If a process was interrupted, the prepared hash printed on stderr identifies the possible transaction.

Live success checks the absolute expiry ledger against the before observation and inclusion ledger plus target. Later remaining-TTL readings naturally decrease as ledgers advance. A concurrent third-party extension may also improve post-state; the CLI does not prove exclusive causation.

For the sprint proof use **A's instance only** after review. Do not submit for B/C or shared A/B/C Wasm while decay proofs are pending. [D11 simulation evidence](https://github.com/Fatihmaull/evergreen/blob/main/docs/evidence/2026-09-10-manual-extend-simulation/README.md) is unsigned and is not a live extension proof.

### Unsigned build for your own wallet (`--build-only`, testnet and mainnet)

```bash
SOROBAN_RPC_URL=<mainnet-rpc> npx @evergreen-stellar/cli --network mainnet \
  extend <contract-id> --ledgers 120960 --source-account <G-public-account> --build-only
```

Plans and simulates the extend exactly as above, then prints each transaction **unsigned**: its XDR, hash, payer, sequence number, simulated fee and the time it stops being valid (30 minutes). Sign it with the payer's own wallet (Freighter, or paste the XDR into [Stellar Lab](https://lab.stellar.org/transaction/sign)) and submit it yourself; several transactions must be submitted in the order printed. On mainnet, Stellar Lab first needs an RPC URL in its network menu (top right); without one its Simulate and Sign buttons stay off. Evergreen signs and sends nothing in this mode, so it takes no secret: `--submit`, `--secret-env`, `--max-fee-stroops` and `--dry-run` are refused alongside it. `--json` prints the same report as one object. This is what an AI agent should use: it can prepare an extend without ever holding a key.

### As a Stellar CLI plugin

The package also installs `stellar-evergreen`, so with the [Stellar CLI](https://developers.stellar.org/docs/tools/cli) on the same `PATH`, `stellar evergreen scan <contract-id>` runs exactly `evergreen scan <contract-id>` (same bundle, same flags, same output). `stellar plugin ls` lists it as `evergreen`.

## Storage advice

Add `--optimize` to a scan for conditional design recommendations with evidence:

```bash
npx @evergreen-stellar/cli scan <contract-id> --keys-file keys.json --optimize
npx @evergreen-stellar/cli scan <contract-id> --keys-file keys.json --optimize --cost --ledgers 1000 --json
```

The report covers temporary retention, persistent-data durability choices, and shared-code dependencies. It reads network minimum lifetimes but requires no payer or simulation unless `--cost` is also requested. Plain scans retain their existing output and network work.

Recommendations are scoped to observed keys. They do not infer payload size, duplicate contents, application requirements or unseen consumers. Instance storage is never suggested for conversion to temporary. A persistent-data suggestion applies only when the data is disposable or recomputable; durable state should remain persistent. No storage change, extension or automatic migration happens.

Current per-key rent quotes retain their pricing context when `--cost` is supplied. Missing, invalid or stale quotes remain unavailable, never zero. The historical A rent comparison is separately labelled; its approximately 1.95x ratio is not a promise of savings. Current network minimum lifetime is not the current entry's expiry: the report retains each entry's actual observed TTL. If settings cannot be read, a dated historical reference and limitation replace them.

JSON adds `optimization` alongside unchanged scan/health/cost fields. Advice does not change scan exit precedence; a healthy exit is not a complete-storage audit. Even when optional pricing fails, the scan and qualified advice remain visible. [Read-only A evidence](https://github.com/Fatihmaull/evergreen/blob/main/docs/evidence/2026-09-10-storage-advice/README.md) includes full RPC and both output modes.
