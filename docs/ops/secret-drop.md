# Secret drop

How a Worker secret reaches Cloudflare without its value appearing in a log, a workflow input, a chat or git (Fatih, 2026-12-14: "isiin sama kamu dong"). Workflow: [`secret-drop.yml`](../../.github/workflows/secret-drop.yml). Script: [`scripts/secret-drop.mjs`](../../scripts/secret-drop.mjs).

## How it works

1. Dispatch **Secret drop** from `main` (other refs are refused) with `target` (`development` or `staging`) and `branch` (where the envelope will be pushed).
2. The runner makes a one-time X25519 key pair and publishes only the **public** key: in its log, its summary, and a notice annotation (readable through the check-run annotations API while the run waits).
3. The operator seals a JSON object for that public key and pushes it to `.secret-drop/<run id>.json` on that branch:
   ```
   echo '{"api.DATABASE_URL":"…","scheduler.DATABASE_URL":"…","api.EMAIL_API_KEY":"…"}' \
     | node scripts/secret-drop.mjs seal <publicKey> > .secret-drop/<run id>.json
   ```
4. The runner opens it (ephemeral X25519, HKDF-SHA256, AES-256-GCM), masks every value, and pipes each one into `wrangler secret put`. It prints names only. The private key never leaves the runner and is gone when the run ends, so the committed envelope cannot be opened later by anyone. Delete the file afterwards anyway. The envelope is confidential, not authenticated: push it to a branch only you push to, and check the installed names in the run summary.

| Target | Allowed |
|---|---|
| development | `api.DATABASE_URL` (role `eg_api`), `api.EMAIL_API_KEY`, `scheduler.DATABASE_URL` (role `eg_scheduler`) |
| staging | `scheduler.MAINNET_ENGINE_RPC_URL` only |

Engine keys never travel this way: they are generated on a runner ([`mainnet-engine-key.yml`](../../.github/workflows/mainnet-engine-key.yml), [`engine-key.yml`](../../.github/workflows/engine-key.yml)).

## Rotating

Rotation never needs the old value.

| Secret | Rotate |
|---|---|
| `DATABASE_URL` (dev) | Neon console, branch `dev`, Roles, reset the password of `eg_api` / `eg_scheduler`; then a new drop (or `wrangler secret put … --env dev` from a laptop) |
| `EMAIL_API_KEY` (dev) | Resend, API keys: create a new one, put it, then delete the old one (`evergreen-dev`) |
| `MAINNET_ENGINE_RPC_URL` | the provider's dashboard: new key, then a new drop |
| `MAINNET_ENGINE_SECRET` | **Mainnet engine key** with `rotate` ticked (production also needs `confirm` = `rotate-production` and the `production` environment's approval). Allowances approved to the old public key stop working, and the old secret cannot be read back from the Worker, so move the old account's XLM first from wherever its key is kept |
