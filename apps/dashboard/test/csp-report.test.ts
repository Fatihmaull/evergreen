import { describe, expect, it, vi } from 'vitest';
import { onRequest, summariseCspReport } from '../../../functions/csp-report.js';

describe('CSP report sink', () => {
  it('names the directive and the blocked URI from a legacy report', () => {
    expect(
      summariseCspReport(
        JSON.stringify({
          'csp-report': {
            'violated-directive': 'script-src',
            'blocked-uri': 'inline',
            'document-uri': 'https://useevergreen.dev/',
          },
        }),
      ),
    ).toBe('csp-report violated=script-src blocked=inline');
  });

  it('reads a Reporting API batch', () => {
    expect(
      summariseCspReport(
        JSON.stringify([
          {
            type: 'csp-violation',
            body: {
              effectiveDirective: 'script-src-elem',
              blockedURL: 'https://evil.example/a.js',
            },
          },
        ]),
      ),
    ).toBe('csp-report violated=script-src-elem blocked=https://evil.example/a.js');
  });

  it('answers POST 204 and does not echo the body', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      const res = await onRequest({
        request: new Request('https://useevergreen.dev/csp-report', {
          method: 'POST',
          headers: { 'content-type': 'application/csp-report' },
          body: JSON.stringify({
            'csp-report': { 'violated-directive': 'script-src', 'blocked-uri': 'inline' },
          }),
        }),
      });
      expect(res.status).toBe(204);
      expect(await res.text()).toBe('');
      expect(log).toHaveBeenCalledWith('csp-report violated=script-src blocked=inline');
    } finally {
      log.mockRestore();
    }
  });

  it('refuses GET', async () => {
    const res = await onRequest({
      request: new Request('https://useevergreen.dev/csp-report', { method: 'GET' }),
    });
    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('POST');
  });
});
