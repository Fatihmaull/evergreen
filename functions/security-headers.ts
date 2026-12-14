/**
 * Response headers for HTML and for `/api/*`.
 *
 * `frame-ancestors 'none'` and `X-Frame-Options: DENY` stop the clickjacking
 * case proved on `/dashboard/` and `/login/`. Style attributes stay, because a
 * few controls set `style` from script. `upgrade-insecure-requests` is added
 * only on HTTPS, so a local `wrangler pages dev` on http still loads.
 *
 * Enforcing `script-src` is not `script-src 'self'` alone. Production HTML
 * (read 2026-12-04 on https://useevergreen.dev/) is rewritten at the edge:
 *
 * - an inline bootstrap whose body contains that response's `cf-ray` and a
 *   one-time token, then a hidden iframe that injects another inline script
 *   loading `/cdn-cgi/challenge-platform/scripts/jsd/main.js` (Bot Fight
 *   JavaScript detections);
 * - `<script src="/cdn-cgi/scripts/.../email-decode.min.js">` (Email
 *   Obfuscation; same origin, so `'self'` already allows it);
 * - `<script src="https://static.cloudflareinsights.com/beacon.min.js">`
 *   (Web Analytics);
 * - `<meta name="agent:*">` tags. Those are not scripts. CSP does not apply
 *   to them.
 *
 * A hash cannot pin the bootstrap: the ray id changes every response. Without
 * `'unsafe-inline'` the bootstrap never runs, `main.js` never loads, and a
 * visitor who fails JavaScript detection is the one Bot Fight challenges.
 * The challenge interstitial itself is Cloudflare's page, not this site's, so
 * this header is not on it. The breakage is the detection that decides
 * whether a real browser is sent there.
 *
 * The enforcing policy therefore allows that inline bootstrap and the
 * analytics beacon. `Content-Security-Policy-Report-Only` is the strict
 * policy (`script-src 'self'` only). Reports go to `POST /csp-report`. Drop
 * `'unsafe-inline'` and `https://static.cloudflareinsights.com` from the
 * enforcing policy only after that report stream is quiet and the zone no
 * longer injects them. See the pull request rollout note.
 */

export const PERMISSIONS_POLICY =
  'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()';

export const HSTS = 'max-age=31536000; includeSubDomains';

/**
 * Same-origin `/cdn-cgi/...` scripts are covered by `'self'`. `'unsafe-inline'`
 * is only for the per-request challenge bootstrap. The insights host is the
 * Web Analytics beacon already on the production page.
 */
const SCRIPT_ENFORCED = "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com";
/**
 * `rpc.lightsail.network` is the public mainnet RPC the allowance screen's
 * Mainnet choice reads, simulates and submits through (fase B3d,
 * `apps/web/src/lib/network.ts` `MAINNET_WEB_RPC_URL`).
 */
const CONNECT_ENFORCED =
  "connect-src 'self' https://soroban-testnet.stellar.org https://rpc.lightsail.network https://cloudflareinsights.com";

/** What we want once the edge stops injecting an inline script and the beacon. */
const SCRIPT_STRICT = "script-src 'self'";
const CONNECT_STRICT =
  "connect-src 'self' https://soroban-testnet.stellar.org https://rpc.lightsail.network";

const SHARED = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  // Google Fonts: the revamp branches still load Inter, Newsreader and Space Mono from it
  // (apps/web/src/chrome.mjs, site.mjs). Drop both hosts once they self-host the fonts.
  "style-src 'self' https://fonts.googleapis.com",
  "style-src-attr 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' https://fonts.gstatic.com",
  "media-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  // The detection bootstrap appends a same-origin about:blank iframe.
  "frame-src 'self'",
];

function documentDirectives(https: boolean, script: string, connect: string): string {
  const parts = [...SHARED, script, connect];
  if (https) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

export function documentCsp(https: boolean): string {
  return documentDirectives(https, SCRIPT_ENFORCED, CONNECT_ENFORCED);
}

/**
 * Strict script and connect sources, reported and not enforced.
 * `report-uri` is the one browsers still send. `report-to` names the
 * `Reporting-Endpoints` group `csp`.
 */
export function documentCspReportOnly(https: boolean, origin: string): string {
  return `${documentDirectives(https, SCRIPT_STRICT, CONNECT_STRICT)}; report-uri ${origin}/csp-report; report-to csp`;
}

export function reportingEndpoints(origin: string): string {
  return `csp="${origin}/csp-report"`;
}

/** JSON has nothing to execute or frame. */
export function apiCsp(): string {
  return "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";
}

export function withSecurityHeaders(
  response: Response,
  csp: string,
  reportOnly?: { readonly policy: string; readonly origin: string },
): Response {
  const headers = new Headers(response.headers);
  headers.set('content-security-policy', csp);
  if (reportOnly !== undefined) {
    headers.set('content-security-policy-report-only', reportOnly.policy);
    headers.set('reporting-endpoints', reportingEndpoints(reportOnly.origin));
  }
  headers.set('x-frame-options', 'DENY');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  headers.set('permissions-policy', PERMISSIONS_POLICY);
  headers.set('strict-transport-security', HSTS);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
