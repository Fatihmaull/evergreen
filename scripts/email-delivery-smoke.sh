#!/usr/bin/env bash
# Email delivery smoke test for one environment (audit 2026-12-23, finding A0).
#
# Production could not send a single email from 2026-11-30 to 2026-12-23: the Resend
# key was restricted to the old sending domain, every POST /emails answered 403, and
# no check noticed. /api/v1/health stays 200 through that, configCheck only sees that
# EMAIL_API_KEY and EMAIL_FROM are set, and the operator alert for a failed sign-in
# mail goes out through the same Resend key, so it failed too.
#
# This asks the API for a real sign-in code, sent to a Resend test inbox
# (delivered+<label>@resend.dev: accepted and dropped by Resend, never a real person,
# no account is created until a code is verified). The answer tells us whether the
# mail left:
#   202                         sent (or a live code for that address already exists;
#                               the label is unique per run, so it does not)
#   502 EMAIL_NOT_SENT          Resend refused: key, domain or sender setting  -> fail
#   503 UPSTREAM_UNAVAILABLE    Resend or the database is down                 -> fail
#   429 RATE_LIMITED            our own limit, retried once after Retry-After  -> fail
#   403 CSRF_FAILED             the origin below does not match DASHBOARD_ORIGIN -> fail
#
# Usage: scripts/email-delivery-smoke.sh <origin> [label]
#   origin  https://useevergreen.dev | https://staging.useevergreen.dev | https://dev.useevergreen.dev
#   label   a short tag for the inbox address; default: the GitHub run id, or the time
set -euo pipefail

origin="${1:?usage: email-delivery-smoke.sh <origin> [label]}"
origin="${origin%/}"
label="${2:-${GITHUB_RUN_ID:-$(date -u +%s)}-${GITHUB_RUN_ATTEMPT:-1}}"
label="$(printf '%s' "$label" | tr -c 'a-zA-Z0-9-' '-' | cut -c1-40)"
address="delivered+smoke-${label}@resend.dev"
url="${origin}/api/v1/auth/email/start"

body="$(mktemp)"
headers="$(mktemp)"
trap 'rm -f "$body" "$headers"' EXIT

for attempt in 1 2; do
  code="$(curl -sS -o "$body" -D "$headers" -w '%{http_code}' --max-time 30 \
    -X POST "$url" \
    -H "Origin: ${origin}" \
    -H 'Content-Type: application/json' \
    -H 'User-Agent: evergreen-email-smoke (github actions)' \
    --data "{\"email\":\"${address}\"}" || echo 000)"
  echo "attempt ${attempt}: HTTP ${code} from ${url}"
  if [ "$code" = 202 ]; then
    echo "email delivery ok: ${origin} sent a sign-in code to a Resend test inbox"
    exit 0
  fi
  error_code="$(jq -r '.error.code // empty' "$body" 2>/dev/null || true)"
  if [ "$code" = 429 ] && [ "$attempt" = 1 ]; then
    wait_s="$(awk 'tolower($1)=="retry-after:" {print $2+0}' "$headers" | tail -1)"
    wait_s="${wait_s:-30}"
    if [ "$wait_s" -gt 120 ]; then wait_s=120; fi
    echo "rate limited, retrying in ${wait_s}s"
    sleep "$wait_s"
    continue
  fi
  if [ "$code" = 000 ] && [ "$attempt" = 1 ]; then
    sleep 10
    continue
  fi
  break
done

case "${error_code:-}" in
  EMAIL_NOT_SENT) hint="Resend refused the send: check that the API key may send from EMAIL_FROM's domain, and that the domain is verified." ;;
  UPSTREAM_UNAVAILABLE) hint="Resend or the database was unavailable, or a mail setting is missing." ;;
  CSRF_FAILED) hint="The API refused the origin: is ${origin} this environment's DASHBOARD_ORIGIN?" ;;
  RATE_LIMITED) hint="Our own sign-in rate limit refused the request twice." ;;
  *) hint="Unexpected answer." ;;
esac
echo "::error title=Email delivery smoke failed (${origin})::HTTP ${code} ${error_code:-} - ${hint}"
exit 1
