# PH2-E6-02 — two `--build-only` extends, signed and on chain (2026-12-24 and 2026-12-25)

`evergreen extend --build-only` prints an unsigned transaction and stops. Here are two of them, one per network, that were then signed outside Evergreen and submitted. `@evergreen-stellar/cli@0.2.2` from npm built both.

| | Mainnet | Testnet |
|---|---|---|
| Transaction | [`5c1385bc91afafef61034f5a549fb35e176c5c5a66c6b31d2e9e0c6b2791c0ff`](https://stellar.expert/explorer/public/tx/5c1385bc91afafef61034f5a549fb35e176c5c5a66c6b31d2e9e0c6b2791c0ff) | [`e59a61d50b5da6f1c95daec834435f49d1307a4c603f0054ec027d62bde0f6cb`](https://stellar.expert/explorer/testnet/tx/e59a61d50b5da6f1c95daec834435f49d1307a4c603f0054ec027d62bde0f6cb) |
| Result | `SUCCESS` in ledger 66,187,096, 2026-12-25 19:28:44 UTC (26 Dec 02:28 WIB) | `SUCCESS` in ledger 6,420,625, 2026-12-24 15:39:44 UTC (22:39 WIB) |
| Entry extended | instance of the Soroswap Router, a third-party contract: `CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH` | instance of our guinea-pig A: `CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L` |
| Live until, before → after | 67,255,250 → **67,256,390** (+1,140 ledgers) | 9,521,336 → **9,522,338** (+1,002 ledgers) |
| Payer | `GAHVRI6PCPCZ4EFXDHGVGZGZUSCXFQDQZME7XULLRI6FIYD3DIVFHLD3` | `GDZKAH3E6KZTDRZBATED2RXZCTITT67XJOTFV5NE2ZQFJYNIVDMXRSJU`, a throwaway account |
| Signed by | Fatih, with their own wallet in Stellar Lab ([Lab's result panel](lab-submitted.png)) | a script holding the throwaway key |
| Fee cap / fee charged | 7,694 / 2,686 stroops | 7,652 / 2,640 stroops |
| Full RPC response | [getTransaction](raw/mainnet-getTransaction.json) | [getTransaction](raw/testnet-getTransaction.json) |

**Only the mainnet one was signed by a person.** The plan asked for a person in Freighter or Stellar Lab on both networks. The testnet run shows that the printed XDR signs and lands, not that someone signed it by hand.

## The mainnet hash is not the one the CLI printed

The CLI [printed](raw/mainnet-build-only.json) `bb4bc8a422a50bf613097331bdbc8c2f4c5cd142eab175e5317503a50bf40167`. Stellar Lab simulated the transaction again before signing, and that raised the fee cap from 7,681 to 7,694 stroops, which changes the hash. Decoded side by side, the printed envelope and the landed one differ in the fee, the resource fee and the signature, and in nothing else: same payer, sequence number, ledger entry, `extend_to` and expiry.

## The gain is more than the 1,000 ledgers asked for

Both builds asked for `--ledgers 1000`. The network counts `extend_to` from the ledger the transaction lands in, so the time spent signing is added on top. The mainnet build read ledger 66,186,956 and landed 140 ledgers later, after a person had signed it. The testnet one landed 2 ledgers after its build.

## Check it from the files

No network is needed: the live-until values are in the transaction's own metadata. From this folder, with Node and the Stellar CLI (for testnet, replace `mainnet` everywhere):

```bash
node -p "require('./raw/mainnet-getTransaction.json').result.envelopeXdr" \
  | stellar tx hash --network mainnet
node -p "require('./raw/mainnet-getTransaction.json').result.resultMetaXdr" \
  | stellar xdr decode --type TransactionMeta --input single-base64 --output json-formatted \
  | grep live_until_ledger_seq
```

The first prints the hash above, the second the two live-until values.

## Files

| File | What it is |
|---|---|
| `raw/mainnet-build-only.json` | the CLI's `--build-only --json` report, written 2026-12-25 19:17 UTC. No copy of the testnet report was kept |
| `raw/mainnet-getTransaction.json`, `raw/testnet-getTransaction.json` | unedited responses from `rpc.lightsail.network` and `soroban-testnet.stellar.org`, read 2026-12-25 19:29–19:31 UTC. For testnet that is the day after it landed |
| `raw/mainnet-ledger-entry-after.json` | `getLedgerEntries` for the Router's instance at ledger 66,187,107, showing the new live-until ledger |
| `lab-submitted.png` | Stellar Lab's result panel, a screenshot by Fatih; colours converted to sRGB and metadata removed |
| `SHA256SUMS` | checksums of the files above |
