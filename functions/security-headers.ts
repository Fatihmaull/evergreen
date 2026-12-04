/**
 * Response headers for HTML and for `/api/*`.
 *
 * `frame-ancestors 'none'` and `X-Frame-Options: DENY` stop the clickjacking
 * case proved on `/dashboard/` and `/login/`. The document CSP allows only
 * same-origin scripts, styles, fonts, images and media, plus the testnet
 * Soroban RPC the dashboard reads. Style attributes stay, because a few
 * controls set `style` from script. `upgrade-insecure-requests` is added only
 * on HTTPS, so a local `wrangler pages dev` on http still loads.
 */

export const PERMISSIONS_POLICY =
  'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()';

export const HSTS = 'max-age=31536000; includeSubDomains';

const DOCUMENT = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "media-src 'self'",
  "connect-src 'self' https://soroban-testnet.stellar.org",
  "manifest-src 'self'",
  "worker-src 'self'",
];

export function documentCsp(https: boolean): string {
  return https ? `${DOCUMENT.join('; ')}; upgrade-insecure-requests` : DOCUMENT.join('; ');
}

/** JSON has nothing to execute or frame. */
export function apiCsp(): string {
  return "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";
}

export function withSecurityHeaders(response: Response, csp: string): Response {
  const headers = new Headers(response.headers);
  headers.set('content-security-policy', csp);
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
