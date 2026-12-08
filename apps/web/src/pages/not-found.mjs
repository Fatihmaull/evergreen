/**
 * /404.html — what Cloudflare Pages serves, with status 404, for any path the
 * build did not write (fatih, 2026-11-30). Before this file existed the host
 * fell back to the landing page with a 200, so a mistyped or retired link
 * looked like the home page and said nothing about the address.
 *
 * One task: get the visitor somewhere real. The landing first, as asked; the
 * dashboard (through sign-in) and the docs beside it.
 */
import { ARROW, eyebrow, signInFirst } from '../site.mjs';

export const meta = {
  title: 'Page not found — Evergreen',
  description: 'This address is not part of Evergreen.',
  active: null,
  layout: 'site',
  script: null,
};

export function render() {
  return `<section class="phero nf" data-tone="dark"><div class="c">${eyebrow('404 · page not found')}
        <h1>This page has expired, or it never existed.</h1>
        <p class="sub">Nothing lives at this address. The link may be old or mistyped. Your contracts are not affected.</p>
        <div class="nf-cta">
          <a class="btn p" href="/">Back to the landing ${ARROW}</a>
          <a class="btn s" href="${signInFirst()}">Open the dashboard</a>
          <a class="btn s" href="/docs/">Read the docs</a>
        </div>
      </div></section>`;
}
