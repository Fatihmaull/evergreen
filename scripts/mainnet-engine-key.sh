#!/usr/bin/env bash
# Body of .github/workflows/mainnet-engine-key.yml (one copy for the staging and production jobs).
# Env: TARGET (staging|production), ROTATE (true|false), CONFIRM, WRANGLER_VERSION, Cloudflare creds.
set -euo pipefail
case "$TARGET" in
  staging) ENV_FLAG=(--env preview) ;;   # evergreen-scheduler-preview
  production) ENV_FLAG=() ;;             # evergreen-scheduler
  *) echo "::error::unknown environment"; exit 1 ;;
esac
if [ "$ROTATE" = "true" ] && [ "$TARGET" = "production" ] && [ "${CONFIRM:-}" != "rotate-production" ]; then
  echo "::error::rotating the production mainnet key needs confirm = rotate-production"
  exit 1
fi
cd apps/scheduler
# Capture first, then test: a failed list must stop the run, never read as "no key yet".
LIST="$(npx --yes "wrangler@${WRANGLER_VERSION}" secret list "${ENV_FLAG[@]}" --format json)"
if ! jq -e 'type == "array"' <<<"$LIST" >/dev/null; then
  echo "::error::could not read the $TARGET scheduler's secret list"
  exit 1
fi
if jq -e 'any(.[]; .name == "MAINNET_ENGINE_SECRET")' <<<"$LIST" >/dev/null; then
  if [ "$ROTATE" != "true" ]; then
    echo "::error::$TARGET scheduler already has MAINNET_ENGINE_SECRET. Not overwritten (tick rotate to replace it)."
    exit 1
  fi
  echo "::warning::rotating the $TARGET mainnet engine key: allowances approved to the old key stop working, and the old secret cannot be read back from the Worker"
fi
umask 077
KEYFILE="$(mktemp)"
trap 'shred -u "$KEYFILE" 2>/dev/null || rm -f "$KEYFILE"' EXIT
PUB="$(node -e "
  const { Keypair } = require('@stellar/stellar-sdk');
  const k = Keypair.random();
  require('fs').writeFileSync(process.argv[1], k.secret());
  process.stdout.write(k.publicKey());
" "$KEYFILE")"
echo "::add-mask::$(cat "$KEYFILE")"
# The public key is not secret: show it before the put, so a failed read-back never hides it.
echo "public key: $PUB"
{
  echo "### Mainnet engine key for $TARGET"
  echo ""
  echo "- Public key (mainnet engine spender): \`$PUB\`"
} >> "$GITHUB_STEP_SUMMARY"
tr -d '\n' < "$KEYFILE" | npx --yes "wrangler@${WRANGLER_VERSION}" secret put MAINNET_ENGINE_SECRET "${ENV_FLAG[@]}" >/dev/null
npx --yes "wrangler@${WRANGLER_VERSION}" secret list "${ENV_FLAG[@]}" --format json \
  | jq -e 'any(.[]; .name == "MAINNET_ENGINE_SECRET")' >/dev/null
CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "https://horizon.stellar.org/accounts/${PUB}")"
if [ "$CODE" = "200" ]; then FUNDED="yes"; else FUNDED="no (send at least 2 XLM to create it; start with 10)"; fi
{
  echo "- Exists on mainnet: $FUNDED"
  echo "- MAINNET_ENGINE_SECRET installed on the $TARGET scheduler; the secret was never printed."
} >> "$GITHUB_STEP_SUMMARY"
echo "exists on mainnet: $FUNDED"
