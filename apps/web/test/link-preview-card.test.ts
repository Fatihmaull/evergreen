/**
 * Every published page carries a link-preview card: a link shared on X, Discord
 * or a hackathon page shows the 1200 x 630 image instead of a bare URL. Reads the
 * built output, which is what a scraper gets.
 */
import { describe, expect, test } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../../dashboard/public/', import.meta.url));

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name === 'index.html' ? [path] : [];
  });
}

describe('link-preview card', () => {
  test('the image ships at the site root, 1200 x 630 PNG', () => {
    const png = readFileSync(join(OUT, 'og-image.png'));
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });

  test('every page names it, with its own title, and a large Twitter card', () => {
    const all = pages(OUT);
    expect(all.length).toBeGreaterThan(20);
    for (const path of all) {
      const html = readFileSync(path, 'utf8');
      expect(html, path).toContain(
        '<meta property="og:image" content="https://useevergreen.dev/og-image.png" />',
      );
      expect(html, path).toContain('<meta name="twitter:card" content="summary_large_image" />');
      const title = /<title>([^<]*)<\/title>/.exec(html)?.[1];
      expect(html, path).toContain(`<meta property="og:title" content="${title}" />`);
    }
    expect(existsSync(join(OUT, 'og-image.png'))).toBe(true);
  });
});
