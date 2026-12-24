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
