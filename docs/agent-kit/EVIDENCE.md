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

## 2026-12-25 · Both packages on npm (`PH2-E6-05`)

- `@evergreen-stellar/cli@0.2.2`, registry time 2026-12-24 15:38:05 UTC: published by `publish.yml` from tag `cli-v0.2.2` ([run](https://github.com/Fatihmaull/evergreen/actions/runs/51614659169)), with npm provenance. Integrity `sha512-1SCzk1ayf+zyaryhejkX3k9W4CtHQaREB/6cDwfh0kUnO6uMyIsiNEQlFFqk8RGZyIpflR6BQJeLH7nmNPz8/A==`. Installed in an empty folder, both bins print `0.2.2`.
- `@evergreen-stellar/mcp@0.1.0`, registry time 2026-12-25 03:43:36 UTC: published by hand, so it has no provenance. Integrity `sha512-Ym3fnenXzw3Mcy3k2XiE11QPHfGRsqK4g4ubosN+WqUpfYWdv4rVd94+FHFRjxzhIoss+1ivtlgOcR0++KHZOQ==`. Over stdio, `npx -y @evergreen-stellar/mcp@0.1.0` answers as `evergreen` 0.1.0 and lists `scan`, `cost` and `watchtower`. The registry also lists `0.0.0-stage`, which is npm's own placeholder.
- The plugin from the npm package: Stellar CLI `30.0.1` lists `evergreen` in `stellar plugin ls`, and `stellar evergreen scan CANZ…XL6L --no-data-keys --json` returned the same JSON as `evergreen scan` with the same arguments. Both exit 0.

Not shown yet: a release through an `mcp-v*` tag. That job has only published the CLI so far.

## 2026-12-25 · `--build-only` transactions signed and submitted (`PH2-E6-02`)

One per network, both built by the npm CLI: mainnet `5c1385bc…c0ff`, signed by Fatih in Stellar Lab, and testnet `e59a61d5…f6cb`, signed by a script and not by a person. Hashes, RPC responses and the offline check are in the [evidence bundle](../evidence/2026-12-25-build-only-signed/README.md), indexed in [`docs/EVIDENCE.md`](../EVIDENCE.md).
