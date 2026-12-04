import { FONT_PRELOAD, scriptTag } from './head.mjs';

/**
 * The marketing shell: `/`, `/docs/` and `/about/`.
 *
 * These three sit outside the dashboard's sidebar chrome. The sidebar is a
 * working instrument with twelve destinations in it; a visitor who has not yet
 * been told what the product is does not need a table of contents, and the
 * pages that explain the product should not open with one.
 *
 * Everything here is governed by one idea: hierarchy is carried by size and
 * colour, never by weight. Nothing in this shell is bold. That is measured from
 * the reference the rework was asked to take its feel from, where every element
 * in the site's own typeface is weight 400 and the only bold in the DOM belongs
 * to simulated app UI inside product screenshots.
 */

/** Exactly two centre links. No dropdowns, no chevrons, no icons — see §7. */
const CENTRE = [
  { href: '/about/', label: 'About' },
  { href: '/docs/', label: 'Docs' },
];

/**
 * Plain link list. No logo lockup, no newsletter box, no social row.
 *
 * Two lines under it. The read-only statement is the claim this site is
 * obliged to make on every page and it stays in full. The attribution was
 * shortened on 2026-09-26: the team, the chapter, the grant's size and dates
 * and the licence all live on `/about/`, which is the page whose job that is,
 * so repeating them in a footer on every page was length without information.
 */
const FOOTER_LINKS = [
  { href: '/dashboard/', label: 'Dashboard' },
  { href: '/dashboard/blast-radius/', label: 'Blast radius' },
  { href: '/dashboard/decay/', label: 'TTL decay' },
  { href: '/docs/', label: 'CLI reference' },
  { href: '/docs/archival/', label: 'State archival' },
  { href: '/docs/evidence/', label: 'Evidence' },
  { href: '/about/', label: 'About' },
  { href: 'https://github.com/Fatihmaull/evergreen', label: 'GitHub' },
];

/**
 * The header is not fixed and does not react to scroll.
 *
 * It was fixed, solid and permanently visible, which is free on a site that is
 * one colour from top to bottom. Ours is not: the landing's hero is dark green
 * and everything below it is the warm surface, so a fixed light bar would sit
 * on the green with its pill dissolved into it. The two ways out are a header
 * that changes colour as you scroll — which is the scroll-reactive navbar this
 * rework removed, in a different costume — or a header that scrolls away. On a
 * 3,783px page nobody needs a permanently available nav, so it scrolls away.
 *
 * `tone` is the page's own background behind the bar, not a state: 'dark' on
 * the landing, where the bar is part of the hero's green field.
 */
function nav(active, tone) {
  const centre = CENTRE.map(
    (item) =>
      `<a class="site-link${item.href === active ? ' current' : ''}" href="${item.href}"${
        item.href === active ? ' aria-current="page"' : ''
      }>${item.label}</a>`,
  ).join('');
  /**
   * On a phone the three zones are 92 + 89 + 160 = 341px of content in a bar
   * 390px wide, and holding them there took 29px clawed back from padding and
   * gaps. That was a fit, not a layout. Below 760px they collapse behind a
   * button instead.
   *
   * `display: contents` on the wrapper keeps the desktop bar exactly as it
   * was — the links and the button stay direct grid items of the three-zone
   * grid — so one set of links serves both, and a screen reader is never
   * offered the same destination twice.
   */
  return `<header class="site-nav${tone === 'dark' ? ' on-dark' : ''}">
      <nav class="site-nav-inner" aria-label="Site">
        <a class="site-brand" href="/"><span class="site-mark" aria-hidden="true"></span>Evergreen</a>
        <button class="site-burger" type="button" aria-label="Menu" aria-expanded="false" aria-controls="site-menu" hidden>
          <span class="site-bars" aria-hidden="true"></span>
        </button>
        <div class="site-links" id="site-menu">
          <div class="site-centre">${centre}</div>
          <a class="site-cta" href="/dashboard/">Open dashboard <span aria-hidden="true">→</span></a>
        </div>
      </nav>
    </header>`;
}

function footer(tone) {
  const links = FOOTER_LINKS.map(
    (item) => `<a class="site-link" href="${item.href}">${item.label}</a>`,
  ).join('');
  return `<footer class="site-foot${tone === 'dark' ? ' on-dark' : ''}">
      <div class="site-wrap">
        <div class="site-foot-links">${links}</div>
        <p class="site-foot-note">Testnet only.</p>
        <p class="site-foot-note">Built for Stellar, backed by Instawards.</p>
      </div>
    </footer>`;
}

/**
 * A reference section: a label column on the left, the substance on the right.
 *
 * `/docs` and `/about` are reference pages, and their sections are genuinely
 * parallel — usage, exit codes, JSON shape, how to run it. A consistent shape
 * for parallel content is structure; the template tell is the same shape
 * imposed on content that is not parallel, which is why the landing varies its
 * composition and these two do not.
 *
 * It also uses the width. Left-aligned prose at a 52ch measure inside a
 * 1300px container is a narrow column clinging to one edge of a wide empty
 * field, which reads as under-filled rather than as restraint. The label rail
 * gives the measure something to sit against.
 */
export function refSection({ label, heading, body, id }) {
  return `<section class="ref"${id ? ` id="${id}"` : ''}>
        <div class="site-wrap ref-grid">
          <div class="ref-label">
            ${label ? `<p class="eyebrow">${label}</p>` : ''}
            ${heading ? `<h2>${heading}</h2>` : ''}
          </div>
          <div class="ref-body">${body}</div>
        </div>
      </section>`;
}

/**
 * `head` is shared with the dashboard shell on purpose — one place that knows
 * which weights are fetched. Only 400 is loaded for Newsreader here; a weight
 * that is not downloaded cannot be reached for by accident.
 *
 * `script` exists because this shell renders documentation pages too, and one
 * of them reads the network. `/docs/archival/` declared its bundle in its own
 * meta and `build.mjs` passed it here, but this function did not destructure
 * it: the field was dropped in silence, the page shipped with the words
 * "Refreshing live…" and no code to make them true, and 748 KB of bundle was
 * published for nothing. The build log said "script" throughout, because it
 * reported the page's intent rather than the emitted HTML. Dropping an unknown
 * argument is the failure mode a shell has; `guardPublishedAssets` in
 * `build.mjs` is what makes it loud.
 */
export function siteShell({
  title,
  description,
  active,
  eyebrow,
  heading,
  lead,
  body,
  navTone,
  script,
  scriptModule = false,
  path,
  preloadImage = '',
}) {
  if (typeof path !== 'string' || !path.startsWith('/')) {
    throw new Error('siteShell: every page needs a canonical path');
  }
  /**
   * The landing supplies its own opening section and passes no heading. The
   * reference pages get this one: eyebrow, heading, lead, and nothing else —
   * the same three elements a feature column is allowed.
   */
  const intro = heading
    ? `<section class="page-intro-wrap"><div class="site-wrap ref-grid page-intro">
        <div class="ref-label">
          <p class="eyebrow">${eyebrow}</p>
          <h1>${heading}</h1>
        </div>
        <div class="ref-body">${lead ? `<p class="lead">${lead}</p>` : ''}</div>
      </div></section>`
    : '';
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${path}" />
    ${preloadImage ? `<link rel="preload" as="image" href="${preloadImage}" fetchpriority="high" />` : ''}
    ${FONT_PRELOAD}
    <link rel="stylesheet" href="/assets/styles.css" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
  </head>
  <body class="site">
    <a class="skip" href="#main">Skip to content</a>
    ${nav(active, navTone)}
    <main id="main">
    ${intro}
${body}
    </main>
    ${footer(navTone)}
    ${scriptTag('/assets/site.js')}
    ${script ? scriptTag(script, { module: scriptModule }) : ''}
  </body>
</html>
`;
}
