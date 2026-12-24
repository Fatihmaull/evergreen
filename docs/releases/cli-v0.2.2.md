# CLI 0.2.2 — release notes (draft until publish)

These notes describe `@evergreen-stellar/cli@0.2.2`. They do **not** publish the
package. Publishing is one step by the repository owner: push the tag
`cli-v0.2.2` on the merge commit on `main`, and `publish.yml` publishes with npm
Trusted Publishing (#741, #762).

## Install and try

Until the registry lists `0.2.2`, `latest` stays `0.2.1`. After publish:

```bash
npx @evergreen-stellar/cli@0.2.2 --version
npx @evergreen-stellar/cli scan CANZNTAW7DYMCZ6EAY5BP672H4AL2O2HVRBP4O4HRUEZRATHQRRLXL6L
```

## What changed since 0.2.1 (published 2026-11-28)

- **A Stellar Asset Contract scans as instance-only** instead of
  `undetermined` (#717). A SAC has no Wasm entry, so there is nothing else to
  read.
- **A negative `--ledgers` gets a clear error** naming the flag, instead of a
  generic one (#774, CLI-N42 from the 0.2.1 QA in #767).
- **The docs link is `https://useevergreen.dev/docs/cli/`** (#707). The old
  `evergreen-stellar.pages.dev` address still redirects there.
- **`extend --build-only`** (#795, `PH2-E6-02`): plans and simulates the
  extend, then prints each transaction **unsigned** (XDR, hash, payer,
  sequence, fee, "Valid until" 30 minutes) for the payer to sign in their own
  wallet or Stellar Lab. It works on testnet and mainnet and takes no secret:
  `--submit`, `--dry-run`, `--secret-env` and `--max-fee-stroops` are refused
  with it.
- **`extend` without `--build-only` on mainnet** is still refused, and the
  message no longer says it waits for DoD-2 (met 2026-12-08). It now reads
  `Refusing: extend is testnet-only in the CLI, …` and points to
  `--build-only`. Simulation and `--submit` stay testnet only.
- **`stellar evergreen …`** (#795, `PH2-E6-03`): the package installs a second
  bin, `stellar-evergreen`, so the Stellar CLI runs it as a plugin. Same
  bundle, same flags, same output as `evergreen`.
- `@stellar/stellar-sdk` 17.0.1 → 17.4.0 (#749).

Unchanged: exit codes, `scan --json` output, existing option names, colour
rules, and the read-only mainnet `scan`.

## Before tagging

- The 0.2.1 QA report (#776, "STABLE with notes") and #767 are the baseline.
  Its CLI-N42 note is fixed here.
- `pnpm build && pnpm check:publish && pnpm exec vitest run packages/cli`
  green on the merge commit (`publish.yml` runs the same gates before it packs).

## Provenance (fill at publish)

- npm: `@evergreen-stellar/cli@0.2.2` (link after publish)
- Tag `cli-v0.2.2` → full SHA of the merge commit on `main`
- Tarball SHA-256 from the publish run's summary

## Action pin

GitHub Action workflows can keep pinning `version: '0.2.1'`; nothing they use
changed. They can move to `0.2.2` at will.
