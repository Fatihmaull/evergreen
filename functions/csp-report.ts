/**
 * `POST /csp-report` — sink for `Content-Security-Policy-Report-Only`.
 *
 * The browser posts a violation here. The answer is always 204. The log line
 * is the directive and the blocked URI only, capped, so a report cannot put a
 * page or a token into the log. Nothing is stored.
 */

const MAX_BYTES = 8_192;

export function summariseCspReport(body: string): string {
  let violated = 'unknown';
  let blocked = 'unknown';
  try {
    const data: unknown = JSON.parse(body);
    if (Array.isArray(data)) {
      const first = data[0] as
        { body?: { effectiveDirective?: unknown; blockedURL?: unknown } } | undefined;
      if (typeof first?.body?.effectiveDirective === 'string')
        violated = first.body.effectiveDirective;
      if (typeof first?.body?.blockedURL === 'string') blocked = first.body.blockedURL;
    } else if (typeof data === 'object' && data !== null && 'csp-report' in data) {
      const report = (
        data as { 'csp-report'?: { 'violated-directive'?: unknown; 'blocked-uri'?: unknown } }
      )['csp-report'];
      if (typeof report?.['violated-directive'] === 'string')
        violated = report['violated-directive'];
      if (typeof report?.['blocked-uri'] === 'string') blocked = report['blocked-uri'];
    }
  } catch {
    // Not JSON. The status is still 204; the line says the body was unreadable.
    violated = 'unreadable';
  }
  const clip = (value: string): string => value.replace(/[\r\n]/g, ' ').slice(0, 180);
  return `csp-report violated=${clip(violated)} blocked=${clip(blocked)}`;
}

export async function onRequest(context: { request: Request }): Promise<Response> {
  if (context.request.method !== 'POST') {
    return new Response(null, {
      status: 405,
      headers: { allow: 'POST', 'cache-control': 'no-store' },
    });
  }
  const declared = Number(context.request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > MAX_BYTES) {
    return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
  }
  let text: string;
  try {
    text = await context.request.text();
  } catch {
    return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
  }
  if (text.length > MAX_BYTES) text = text.slice(0, MAX_BYTES);
  console.log(summariseCspReport(text));
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
}
