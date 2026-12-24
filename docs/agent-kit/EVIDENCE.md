# Agent kit — checks run by hand

Offline tests cover the logic; these are the runs against real networks and tools that tests cannot make. Newest last.

## 2026-12-24 · `extend --build-only` builds on testnet and mainnet (`PH2-E6-02`)

Branch build (`pnpm bundle` in `packages/cli`), payer `GAHVRI6PCPCZ4EFXDHGVGZGZUSCXFQDQZME7XULLRI6FIYD3DIVFHLD3` (public key only; nothing was signed):

- testnet, guinea-pig `CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L`, `--ledgers 1000`: one unsigned envelope, fee 7,652 stroops, valid 30 minutes, exit 0;
- mainnet via `rpc.lightsail.network`, Soroswap Router `CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH`, `--ledgers 1000`: one unsigned envelope, fee 7,681 stroops, exit 0.

Neither envelope was signed or submitted. The signed-and-submitted proof (one testnet hash, one mainnet hash, both signed by a person in their own wallet) is recorded in `docs/EVIDENCE.md` when it happens.

## 2026-12-24 · `stellar evergreen` as a Stellar CLI plugin (`PH2-E6-03`)

Stellar CLI `30.0.1` (`f2a7b741`), with the branch bundle on `PATH` as `stellar-evergreen`:

- `stellar plugin ls` lists `evergreen`;
- `stellar evergreen scan CANZ…XL6L --no-data-keys --json` and `evergreen scan CANZ…XL6L --no-data-keys --json` returned identical JSON apart from `scannedAt`; both exit 0.

## 2026-12-24 · MCP `watchtower` on mainnet (`PH2-E6-01`)

Branch bundle `evergreen-mcp --network mainnet`, `SOROBAN_RPC_URL=https://rpc.lightsail.network`, one `tools/call watchtower {}` over stdio at about 02:50 UTC. All 10 contracts read and healthy; soonest first: Soroswap Aggregator v3 (instance, 502,855 ledgers left, ~29 days), DeFindex Factory, DeFindex Blend Fixed USDC strategy v2.1, Blend Backstop v2.1, Blend Comet BLND:USDC v1.1, Blend Pool Factory v2.1, Soroswap Factory, Soroswap Router, Aquarius AMM Router, USDC (Circle) asset contract (~170 days). The order is identical to the Watchtower page's committed snapshot (`apps/web/data/watchtower.json`, captured 02:34 UTC).
