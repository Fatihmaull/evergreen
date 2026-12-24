# @evergreen-stellar/mcp

A read-only [MCP](https://modelcontextprotocol.io) server for [Evergreen](https://useevergreen.dev): it lets an AI agent (Claude Code, Cursor, any MCP client) check how long Soroban contracts have before their state is archived, and what keeping them alive would cost. It imports Evergreen's `core`, so its answers are the CLI's answers (`PH2-E1-07`, released with the agent kit, `PH2-E6-01`).

**It never signs, submits or holds a key.** No tool takes a secret, and none can send a transaction. To prepare an extend, an agent runs `evergreen extend --build-only`, which prints an unsigned transaction for a person to sign in their own wallet (see the [CLI README](../cli/README.md)).

## Install

Node 24 or newer. Nothing to install globally: the client starts it with `npx`.

**Claude Code**

```bash
# testnet (default network, public SDF RPC)
claude mcp add evergreen -- npx -y @evergreen-stellar/mcp

# mainnet: bring a mainnet RPC (providers: https://developers.stellar.org/docs/data/apis/rpc/providers)
claude mcp add evergreen-mainnet -e SOROBAN_RPC_URL=https://rpc.lightsail.network -- npx -y @evergreen-stellar/mcp --network mainnet
```

**Cursor** (`.cursor/mcp.json` in the project, or `~/.cursor/mcp.json`), and any client that takes the same `mcpServers` shape:

```json
{
  "mcpServers": {
    "evergreen": {
      "command": "npx",
      "args": ["-y", "@evergreen-stellar/mcp", "--network", "mainnet"],
      "env": { "SOROBAN_RPC_URL": "https://rpc.lightsail.network" }
    }
  }
}
```

Drop `--network mainnet` and `SOROBAN_RPC_URL` for testnet.

## Tools

All read-only (`readOnlyHint: true`).

- `scan` — `{ contractIds, dataKeys? }` (at most **10 contracts per call**, `MAX_CONTRACTS_PER_CALL` in `src/server.ts`; a longer list is refused, not truncated) → the `ScanResult` that `evergreen scan --json` returns for the same scope.
- `watchtower` — `{}` → the largest Stellar DeFi contracts on mainnet (Blend, Soroswap, Aquarius, DeFindex, Circle's USDC; the list on useevergreen.dev's Watchtower page, `WATCHTOWER_CONTRACTS` in core) ranked by soonest expiry: archived first, then each contract's soonest-ending instance or code entry, with remaining ledgers, end ledger, health and approximate days (rounded down). Same rule as the page. Needs a server started with `--network mainnet`.
- `cost` — `{ contractId, dataKeys?, additionalLedgers? }` → a simulated estimate of what an extend would cost (default 518,400 ledgers, about 30 days, as the CLI's `--cost`). An estimate to budget against, not a quoted price.

## Configuration is the server's, never a tool argument's

- The network is chosen once at start: `--network testnet|mainnet`, else `EVERGREEN_NETWORK`, else testnet.
- The RPC URL comes from `SOROBAN_RPC_URL` only. Tool arguments are visible in chat and a URL can carry a provider key, so the input schemas are strict and refuse `rpcUrl`, `network` and `secret` arguments rather than ignore them.
- Diagnostics go to stderr; stdout is the protocol channel.

## Tests

Tests never touch the network. `test/server.test.ts` drives the server in memory against a recorded RPC fixture; `test/stdio-smoke.test.ts` bundles `evergreen-mcp`, spawns it, and over stdio checks the tool list and that a `tools/call` carrying `rpcUrl`, `network` or `secret` is refused by the strict schema.

## Release

Published from `.github/workflows/publish.yml` by pushing an `mcp-v<version>` tag on a main commit whose `packages/mcp/package.json` has that version. It is a separate package so the CLI keeps one runtime dependency.
