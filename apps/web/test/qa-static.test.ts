/**
 * The built site: headers-related markup, the real 404 companions, and the
 * homepage command that Cloudflare Email Obfuscation was rewriting.
 *
 * `pnpm build && node apps/web/build.mjs` runs before the tests in CI.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const PUBLIC = join(import.meta.dirname, '../../dashboard/public');

function text(path: string): string {
  return readFileSync(join(PUBLIC, path), 'utf8');
}

describe('homepage', () => {
  test('keeps the install command out of email obfuscation and loads no video in first paint', () => {
    const html = text('index.html');
    expect(html).toContain('<!--email_off-->');
    expect(html).toContain('<!--/email_off-->');
    expect(html).toContain('npx @evergreen-stellar/cli@');
    expect(html).not.toContain('<video');
    // The revamp loads its fonts from Google Fonts, which the CSP allows
    // (functions/security-headers.ts). Every other script is same-origin.
    expect(html).not.toMatch(/<script[^>]*\bsrc="https?:/);
    expect(html).toContain('<link rel="canonical" href="/" />');
  });
});

describe('dashboard scripts', () => {
  test('overview loads a deferred module, not a parser-blocking bundle', () => {
    const html = text('dashboard/index.html');
    expect(html).toMatch(/<script defer src="\/assets\/chrome\.js\?v=[0-9a-f]{10}"><\/script>/);
    expect(html).toMatch(
      /<script type="module" src="\/assets\/overview\.js\?v=[0-9a-f]{10}"><\/script>/,
    );
    expect(html).toContain('<link rel="canonical" href="/dashboard/" />');
  });
});

describe('files a crawler and a researcher ask for', () => {
  test('robots, sitemap, security.txt, and the 404 page are real files', () => {
    const robots = text('robots.txt');
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Sitemap: https://useevergreen.dev/sitemap.xml');
    expect(robots).toContain('Disallow: /api/');

    const sitemap = text('sitemap.xml');
    expect(sitemap).toContain('https://useevergreen.dev/');
    expect(sitemap).toContain('https://useevergreen.dev/dashboard/');
    expect(sitemap).not.toContain('/404');

    const security = text('.well-known/security.txt');
    expect(security).toContain(
      'Contact: https://github.com/Fatihmaull/evergreen/security/advisories/new',
    );
    expect(security).toContain('Expires: 2027-12-04T00:00:00.000Z');
    expect(security).toContain('Canonical: https://useevergreen.dev/.well-known/security.txt');

    const missing = text('404.html');
    expect(missing).toContain('This page is not on the site.');
    expect(missing).toContain('href="/"');

    const routes = JSON.parse(text('routes.json')) as string[];
    expect(routes).toContain('/');
    expect(routes).toContain('/dashboard');
    expect(routes).toContain('/robots.txt');
    expect(routes).toContain('/.well-known/security.txt');
    expect(routes).toContain('/404.html');
  });
});

describe('email obfuscation', () => {
  test('every page body is one email_off region, so `cli@0.2.2` reaches curl and agents as written', () => {
    const pages: string[] = [];
    const walk = (dir: string): void => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith('.html')) pages.push(p);
      }
    };
    walk(PUBLIC);
    expect(pages.length).toBeGreaterThan(10);
    for (const p of pages) {
      const html = readFileSync(p, 'utf8');
      if (!html.includes('<body')) continue;
      expect(html, p).toMatch(/<body[^>]*><!--email_off-->/);
      expect(html, p).toContain('<!--/email_off--></body>');
      expect(html.split('<!--email_off-->').length, p).toBe(2);
    }
  });
});
