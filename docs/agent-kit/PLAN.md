# Evergreen agent kit — development plan

**Status:** approved by Fatih 2026-12-24 (small version, about 3 working days). Scope doc: [Rencana Evergreen Agent Kit](https://claude.ai/artifact/75ATtkB5djyeafXiwoMTHr). Backlog rows: `PH2-E6-01` … `PH2-E6-05`.

## Goal

An AI coding agent (Claude Code, Cursor, anything that speaks MCP or runs the Stellar CLI) can check a Soroban contract's TTL, find which contracts run out first, price an extend, and **prepare** an extend for a human to sign. The agent never holds, reads or asks for a secret key.

## The one safety rule

**The kit reads and builds. A human signs.** Concretely:

- no MCP tool takes a secret, an RPC URL or a network (strict input schemas, tested);
- the only new write-shaped surface is `evergreen extend --build-only`, which prints an **unsigned** transaction and exits. It cannot be combined with `--submit`, `--secret-env` or `--max-fee-stroops`;
- `--submit` stays testnet-only, exactly as today. `--build-only` is the only `extend` mode allowed on mainnet, and Evergreen's own signer still refuses any non-testnet passphrase, so a mainnet envelope cannot be signed by Evergreen code even by mistake.

## Parts, in build order

Each part is its own commit on one branch and one PR, so any part can be dropped without unpicking the others.

### 1. MCP release-ready, with a `watchtower` tool — `PH2-E6-01`

- `packages/mcp`: new read-only tool `watchtower` (no arguments, strict schema). It scans the curated list of the biggest Stellar DeFi mainnet contracts and returns them sorted by soonest expiry: for each contract, the lowest remaining TTL across its instance and code entries, the ledger it ends at, an approximate day count and the health word.
- The contract list is **one module in `packages/core`** (`watchtower-contracts.ts`) that the dashboard's Watchtower page also imports, so the agent and the page give the same numbers. Built with the hackathon thread, which owns the page.
- The tool refuses with a clear message when the server was started on testnet (the list is mainnet contracts).
- Package becomes publishable: `private` removed, version `0.1.0`, `SERVER_VERSION` read from the same value, `publishConfig.access public`, README with copy-paste config for Claude Code (`claude mcp add`) and Cursor (`.cursor/mcp.json`).
- `scripts/check-publish-safety.mjs` grows from "exactly one package" to "exactly two binary-only packages", with the same rules applied to both (bundled workspace deps, pinned runtime deps, `files` limited to the bundle).
- Publishing: a `mcp-v*` tag job in `publish.yml` (same file, because npm Trusted Publishing matches the filename). Rakha owns the npm release, so the first publish also needs the npm Trusted Publisher entry for the new package.

### 2. `evergreen extend --build-only` — `PH2-E6-02`

- New flag. Plans the extend exactly as today, simulates it, and prints for each selected entry: the unsigned transaction XDR, its hash, network passphrase, fee, source account and sequence number, and the time it stops being valid.
- Validity window: 30 minutes (dry-run and `--submit` keep 60 seconds). Printed as an absolute UTC time so a human knows when the XDR expires.
- Several entries become several transactions with consecutive sequence numbers, signed in order.
- Allowed on testnet and mainnet. On mainnet it needs `SOROBAN_RPC_URL`, as `scan` does.
- Core: `planExtension` and `prepareExtension` take an explicit network for unsigned builds only. `submitExtension`, `confirmExtension` and the Ed25519 signer keep their testnet-only checks unchanged.
- Tests: flag combinations refused, mainnet allowed only with `--build-only`, the XDR decodes to exactly one `extendFootprintTtl` with the planned footprint, no signature, the chosen passphrase, and the 30-minute bound.
- Evidence: one testnet and one mainnet transaction built with `--build-only`, signed by a human in Freighter or Stellar Lab, recorded in `docs/EVIDENCE.md` with hash and RPC JSON. The mainnet signature is Fatih's.

### 3. Stellar CLI plugin `stellar evergreen` — `PH2-E6-03`

- Stellar CLI runs any `stellar-<name>` executable on `PATH` as `stellar <name>`. The CLI package gets a second bin, `stellar-evergreen`, pointing at the same bundle.
- `check:publish` updated to expect exactly these two bins.
- Test: `stellar-evergreen scan <id> --json` equals `evergreen scan <id> --json` (offline, through the artifact test).
- After the CLI release: PR to Stellar's plugin list.

### 4. Evergreen Skill — `PH2-E6-04`

- `skills/evergreen/SKILL.md`: what TTL and archival are in five lines, when an extend is worth suggesting, how to read the numbers, which tool to use for which question, and the rule that the agent shows ledger numbers and cost before recommending anything, and never asks for a key.
- Tested on three agent scenarios with Claude Code against the MCP server: "check this contract", "which DeFi contract on mainnet expires first", "prepare an extend for this contract". Transcripts summarised in `docs/agent-kit/SKILL-TESTS.md`.

### 5. Release and docs — `PH2-E6-05`

- Docs page "Use with AI agents" on useevergreen.dev (MCP config, plugin, Skill, the safety rule).
- npm: `@evergreen-stellar/mcp@0.1.0` and the CLI release carrying `--build-only` and `stellar-evergreen` (Rakha, via tags).
- Stellar plugin list PR opened.

## Definition of done

Same list as the approved scope doc, as of 2026-12-25:

- [ ] `npx @evergreen-stellar/mcp` runs in Claude Code with the README config, and `tools/list` returns `scan`, `cost`, `watchtower`. *The published 0.1.0 does this over stdio; not yet tried inside Claude Code.*
- [ ] An agent answers "which mainnet DeFi contract expires first" with the same numbers as the Watchtower page. *Only the agent that built the kit has, so far ([SKILL-TESTS.md](SKILL-TESTS.md)).*
- [x] `evergreen extend <id> --ledgers N --build-only` produces XDR that signs and submits in Stellar Lab: one testnet and one mainnet hash. *Mainnet was signed and submitted in Stellar Lab. Testnet was signed by a script, not in Lab ([record](../evidence/2026-12-25-build-only-signed/README.md)).*
- [x] No path in the kit reads or asks for a secret key; MCP tools refuse `secret`, `rpcUrl` and `network` arguments (tested).
- [x] `stellar evergreen scan <id>` gives the same result as `evergreen scan <id>`.
- [ ] Skill tested on 3 scenarios, results in the repo. *Run by the agent that built the kit; a run in a separate agent session is still open.*
- [ ] Packages on npm, Stellar plugin-list PR open, "Use with AI agents" docs live. *Packages and [docs](https://useevergreen.dev/agents/) are live. The listing takes no PR: [Stellar's docs](https://developers.stellar.org/docs/tools/cli/plugins) ask for the topic `stellar-cli-plugin` on the plugin's GitHub repository, and this one does not have it yet.*
- [x] CI green, no skipped tests.

## Who does what

| Step | Owner |
| --- | --- |
| Parts 1–4 code, tests, docs | Claude (agent kit thread) |
| Watchtower contract list and page | Claude (hackathon thread), shared module in core |
| npm Trusted Publisher entry for `@evergreen-stellar/mcp`, pushing release tags | Rakha (npm release owner), or Fatih |
| Signing the mainnet `--build-only` evidence transaction | Fatih (Freighter) |
| README text | hackathon thread owns README; this kit sends it one paragraph |

## Timeline

Hackathon submissions close 2026-12-29 20:00 UTC; only work from 2026-12-14 counts. Target: parts 1–4 merged by 2026-12-26, releases and evidence by 2026-12-28, leaving a day of slack.

## Out of scope

Agent-held keys or agent signing; any `--submit` through MCP; agents managing allowance or the hosted autopilot; x402/MPP payments; a hosted (remote) MCP server.
