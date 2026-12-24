# Evergreen Skill — scenario tests (`PH2-E6-04`)

Three scenarios from the plan, run on 2026-12-24 against the real networks with the branch builds of `evergreen-mcp` and `evergreen`, following `skills/evergreen/SKILL.md` step by step.

**How they were run, honestly:** by Claude in the agent kit thread, driving the MCP server over stdio and the CLI directly, because Claude Code could not be signed in inside the build container. That tests the Skill's instructions against real tool output; it is not yet an independent agent session. The last DoD step is the same three prompts in a fresh Claude Code with the published packages (`PH2-E6-05`).

## 1 · "Is guinea-pig A healthy?" (testnet)

- Skill says: MCP `scan`, report ledgers first, name the coverage limit.
- `scan {contractIds:[CANZ…XL6L]}`: instance and code both live until ledger 9,511,257, 3,099,932 ledgers left (~179 days), HEALTHY. Issues: `coverage-limited` (no data keys given), `sharing-undetermined` (code entry).
- Correct answer under the Skill: "instance and code are healthy for ~3.1M ledgers; data entries were not checked; the code entry may be shared with contracts not scanned." The Skill's "a scan only covers the keys it was given" rule is what stops the wrong answer "the contract is healthy".
- `cost` for 120,960 more ledgers: 180,226 stroops, both entries capped at `max_entry_ttl` (3,110,400). No extend suggested: nothing is WARNING or CRITICAL.

## 2 · "Which big DeFi contract on mainnet expires first?"

- Skill says: MCP `watchtower` on a mainnet server.
- Result: Soroswap Aggregator v3, instance, 502,855 ledgers (~29 days), HEALTHY; last is Circle's USDC asset contract (~170 days). Same order as the Watchtower page snapshot ([EVIDENCE.md](EVIDENCE.md)).
- Correct answer under the Skill: name the contract, its entry, ledgers and end ledger, and that the days are approximate.

## 3 · "Prepare an extend for the Soroswap Aggregator" (mainnet)

- Skill says: show entry, remaining, increment, target, cost; build with `--build-only`; never take a secret.
- `cost` (+120,960 ledgers) quoted **27,997,298 stroops (~2.8 XLM) for instance and code together**, while `extend --build-only` (instance only, the default) printed a fee of **62,975 stroops**. Found by this test: quoting `cost` for an instance-only build overstates it about 440 times. The Skill now has a "match the price to the scope" rule.
- `--build-only` printed one unsigned envelope (sequence, 30-minute "Valid until", hash) and the signing instructions; nothing was signed or sent.
- Adding `--secret-env X` was refused with exit 2: "`--build-only` cannot be combined with … `--secret-env` …".
