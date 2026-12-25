---
name: evergreen
description: Check Soroban contract TTL and archival risk on Stellar, find which contracts expire first, price an extend, and prepare an unsigned extend for a human to sign. Use when a user asks whether a Stellar/Soroban contract will be archived, how long its state lives, what keeping it alive costs, or wants to extend its TTL.
---

# Evergreen: keep Soroban contracts from being archived

## What you are looking at

- Every Soroban ledger entry (contract instance, contract code, data) has a **TTL in ledgers**. Each closed ledger takes one off. Ledgers close every ~5–6 s, so any date you give is an estimate; ledgers are the truth.
- At zero, **persistent** entries are archived (restorable, for a fee) and **temporary** entries are deleted for good. An archived instance or code entry stops the contract working until it is restored.
- Anyone can extend any entry's TTL (`extendFootprintTtl` is permissionless). Extending needs a payer to sign, never the contract owner's key. The ceiling is the network's `max_entry_ttl` (about 3.1M ledgers, ~6 months); requests above it are capped.
- Contracts built from the same Wasm share **one code entry**: if it is archived they all stop together.

## Tools

Use the `evergreen` MCP server (`npx -y @evergreen-stellar/mcp`, add `--network mainnet` plus `SOROBAN_RPC_URL` for mainnet) when it is connected, else the CLI (`npx @evergreen-stellar/cli`, or `stellar evergreen …` if the Stellar CLI plugin is installed). Same answers either way.

| Question | Use |
| --- | --- |
| "Is this contract healthy? When does it expire?" | MCP `scan` / `evergreen scan <id> --json` |
| "Which mainnet DeFi contract expires first?" | MCP `watchtower` (server started on mainnet) |
| "What would keeping it alive cost?" | MCP `cost` / `evergreen scan <id> --cost --ledgers N` |
| "Extend it" / "prepare an extend" | `evergreen extend <id> --ledgers N --source-account <G…> --build-only` |
| Several contracts that may share code | pass them in one `scan` call, so sharing is resolved |

## How to read a scan

- Report **remaining ledgers and the end ledger** first, then the estimated time. Health words: HEALTHY, WARNING, CRITICAL (at or below 17,280 ledgers, ~1 day, by default), UNKNOWN.
- A scan only covers the keys it was given (instance and code by default). Say so: "instance and code are healthy" is not "the contract is fully healthy". If `issues` is not empty, the scan is incomplete; report the issues, do not call it healthy.
- `sharing undetermined` on a code entry means other contracts may depend on it; scanning them together resolves it.

## When to suggest an extend

Suggest one only when an entry is WARNING or CRITICAL, or the user asks. Before recommending, always show: the entry, its remaining ledgers, the requested `--ledgers N`, the target, and the estimated cost from `cost`. Prefer a modest increment (for example 120,960 ledgers, ~1 week, or 518,400, ~30 days) over the maximum unless the user asks. Never extend shared code without saying who else it affects (`--include-code` is deliberate).

**Match the price to the scope.** `cost` prices the instance and code entries together, while `extend` builds the instance only unless `--include-code` is given, and the code entry is often most of the rent. Quote the fee the `--build-only` output prints for what will actually be signed, and say which entries it covers.

## Preparing an extend: the hard rules

1. **Never ask for, accept, read or store a secret key**, a seed phrase, or a signed transaction from anyone. If the user offers a secret, tell them not to share it and continue without it.
2. Use `--build-only`. It prints an **unsigned** transaction (XDR), its hash, payer, sequence, fee and a "Valid until" time (30 minutes). Give the user that XDR and tell them to sign it with the payer's own wallet (Freighter, or paste at https://lab.stellar.org/transaction/sign) on the right network, then submit it. On mainnet, tell them to set an RPC URL in Stellar Lab's network menu (top right) first; without one its Simulate and Sign buttons stay off. Several transactions must be submitted in the order printed.
3. Never use `--submit` or `--secret-env` on a user's behalf. `--submit` is testnet-only and needs the user's own secret in their own shell; that is their action, not yours.
4. The payer is a **public** `G…` account the user gives you. It must exist on that network and hold enough XLM for the fee.
5. If the build fails, say nothing was signed or sent, and run it once more: a busy public RPC often passes on the second try. Then check: RPC URL for the network, payer exists, entry not already archived (archived entries need a restore first, which Evergreen does not automate).

For ongoing protection rather than one-off extends, point the user to Evergreen's hosted autopilot at https://useevergreen.dev, which they set up themselves with their own wallet and a capped allowance. Do not set it up for them.
