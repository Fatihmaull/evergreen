import { OG_IMAGE, OG_IMAGE_ALT, scriptTag } from './head.mjs';

/**
 * The marketing shell: `/`, `/docs/…`, `/about/` and `/login/`.
 *
 * revamp-all (Fatih, 2026-11-30): Customer.io's structure with a Laravel-style
 * dark gradient, built from the preview he approved
 * (`/mnt/project-files/design/site-preview-2026-11-30/`). The copy, the logo
 * and every marketing decision are unchanged; only the presentation moved.
 *
 * Three rules from that decision live here:
 *
 * - The navbar is a liquid-glass pill with About, Docs and ONE button, "Use
 *   Evergreen". There is no separate "Sign in" or "Open dashboard".
 * - Every link from these pages into the dashboard goes through sign-in first
 *   (`signInFirst`). Sign-in forwards a visitor who already has a session.
 * - "Just scan a contract" on the sign-in page is the one way in without an
 *   account, as it is today; a visitor can still sign in from the dashboard.
 *
 * The stylesheet is `site.css`, scoped to `body.v2`, loaded after the
 * dashboard's `styles.css` so the documentation keeps its components.
 */

export const GITHUB = 'https://github.com/Fatihmaull/evergreen';
export const X_ACCOUNT = 'https://x.com/evergreenTTL';
export const NPM_PACKAGE = 'https://www.npmjs.com/package/@evergreen-stellar/cli';
/** The agent kit's page (fatih, 2026-12-24): hero, navbar and landing all lead here. */
export const AGENTS_PAGE = '/agents/';

/** A dashboard destination, reached through sign-in. */
export function signInFirst(path = '/dashboard/') {
  return `/login/?next=${encodeURIComponent(path)}`;
}

export const ARROW =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12H18.5M12 5L19 12L12 19"/></svg>';
const FLAG =
  '<svg width="20" height="10" viewBox="0 0 20 10" aria-hidden="true"><path d="M15 0L20 5L15 10H0V0L15 0Z" fill="currentColor"/></svg>';
const CHECK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M7.5 12.5l3 3 6-6.5"/><circle cx="12" cy="12" r="9"/></svg>';

/** The section label: a small amber flag and a line of text. */
export function eyebrow(text) {
  return `<p class="eb"><span class="fl">${FLAG}</span>${text}</p>`;
}

export function checks(items) {
  return `<ul class="chk">${items.map((item) => `<li><span>${CHECK}</span>${item}</li>`).join('')}</ul>`;
}

/** The real logo: the same mask the dashboard uses, and the wordmark in Newsreader 400. */
export function brand() {
  return `<a class="brand" href="/" aria-label="Evergreen home"><span class="mark" aria-hidden="true"></span>Evergreen</a>`;
}

const CENTRE = [
  { href: '/about/', label: 'About' },
  { href: '/docs/', label: 'Docs' },
];

const CHEVRON =
  '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>';

/**
 * "Use Evergreen" opens its ways in on hover or focus (fatih, 2026-11-30): the
 * dashboard, through sign-in, and the CLI on npm; and, since 2026-12-24, the
 * page for AI agents. A fixed sibling of the
 * navbar rather than a child, because a backdrop filter inside another one
 * blurs only the navbar and not the page. Clicking the button itself still
 * goes to sign-in, so a touch screen loses nothing; the phone sheet lists both.
 */
function useMenu() {
  return `<div class="usemenu" id="use-menu" aria-label="Use Evergreen">
      <a href="${signInFirst()}"><span class="t">Dashboard</span><span class="d">Sign in and watch your contracts</span></a>
      <a href="${NPM_PACKAGE}" target="_blank" rel="noopener"><span class="t">CLI</span><span class="d">Install @evergreen-stellar/cli from npm</span></a>
      <a href="${AGENTS_PAGE}"><span class="t">For AI agents</span><span class="d">MCP server, Skill and Stellar CLI plugin</span></a>
    </div>`;
}

function nav(active) {
  const links = CENTRE.map(
    (item) =>
      `<a href="${item.href}"${active === item.href ? ' aria-current="page"' : ''}>${item.label}</a>`,
  ).join('');
  return `<header class="gnav">${brand()}<nav class="links" aria-label="Site">${links}</nav><a class="use" href="${signInFirst()}" aria-haspopup="true" aria-expanded="false" aria-controls="use-menu">Use Evergreen${CHEVRON}</a><button class="burger" type="button" aria-label="Menu" aria-expanded="false" aria-controls="site-sheet"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg></button></header>
    ${useMenu()}
    <nav class="sheet" id="site-sheet" aria-label="Site menu">${links}<a href="${signInFirst()}">Sign in to the dashboard</a><a href="${NPM_PACKAGE}" target="_blank" rel="noopener">Install the CLI</a><a href="${AGENTS_PAGE}">For AI agents</a></nav>`;
}

const FOOTER_COLUMNS = [
  {
    title: 'Dashboard',
    links: [
      { href: signInFirst('/dashboard/'), label: 'Dashboard' },
      { href: signInFirst('/dashboard/blast-radius/'), label: 'Blast radius' },
      { href: signInFirst('/dashboard/decay/'), label: 'TTL decay' },
    ],
  },
  {
    title: 'Docs',
    links: [
      { href: '/docs/', label: 'CLI reference' },
      { href: '/docs/archival/', label: 'State archival' },
      { href: '/docs/evidence/', label: 'Evidence' },
      { href: AGENTS_PAGE, label: 'For AI agents' },
    ],
  },
  {
    title: 'Project',
    links: [
      { href: '/about/', label: 'About' },
      { href: GITHUB, label: 'GitHub' },
    ],
  },
];

function footer() {
  const cols = FOOTER_COLUMNS.map(
    (col) =>
      `<div><h4>${col.title}</h4><ul>${col.links.map((l) => `<li><a href="${l.href}">${l.label}</a></li>`).join('')}</ul></div>`,
  ).join('');
  return `<footer data-tone="dark"><div class="c">
      <div class="top"><div>${brand()}
        <div class="soc">
          <a href="${GITHUB}" aria-label="Evergreen on GitHub"><img src="/assets/site/si-github.svg" alt="" /></a>
          <a href="${X_ACCOUNT}" aria-label="Evergreen on X"><img src="/assets/site/si-x.svg" alt="" /></a>
          <a href="${NPM_PACKAGE}" aria-label="The Evergreen CLI on npm"><img src="/assets/site/si-npm.svg" alt="" /></a>
        </div></div>
        <div class="cols">${cols}</div>
      </div>
      <div class="bot"><span>Built for Stellar, funded by an SCF Instawards grant.</span><span class="st"><i></i>Testnet and mainnet.</span></div>
    </div></footer>`;
}

function head(title, description) {
  return `<meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Evergreen" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${OG_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${OG_IMAGE_ALT}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="@evergreenTTL" />
    <meta name="twitter:image" content="${OG_IMAGE}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Newsreader:opsz,wght@6..72,400&family=Space+Mono&display=swap" />
    <link rel="stylesheet" href="/assets/styles.css" />
    <link rel="stylesheet" href="/assets/site.css" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />`;
}

/**
 * The navbar's glass follows whatever is behind it: light text over the dark
 * gradient sections (`data-tone="dark"`), dark text over the white ones. Also
 * the phone menu, the documentation rail and the copy button.
 */
const SHELL_SCRIPT = `<script>
      (function () {
        var nav = document.querySelector('.gnav');
        var sheet = document.getElementById('site-sheet');
        var burger = nav && nav.querySelector('.burger');
        var menu = document.getElementById('use-menu');
        var use = nav && nav.querySelector('.use');
        if (menu && use) {
          var timer;
          var show = function (open) {
            clearTimeout(timer);
            menu.classList.toggle('open', open);
            use.setAttribute('aria-expanded', String(open));
          };
          var later = function () { clearTimeout(timer); timer = setTimeout(function () { show(false); }, 160); };
          [use, menu].forEach(function (el) {
            el.addEventListener('mouseenter', function () { if (matchMedia('(hover: hover)').matches) show(true); });
            el.addEventListener('mouseleave', later);
            el.addEventListener('focusin', function () { show(true); });
            el.addEventListener('focusout', function (e) {
              if (!menu.contains(e.relatedTarget) && e.relatedTarget !== use) later();
            });
          });
          use.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown') { e.preventDefault(); show(true); menu.querySelector('a').focus(); }
          });
          document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && menu.classList.contains('open')) { show(false); use.focus(); }
          });
        }
        if (nav) {
          var dark = [].slice.call(document.querySelectorAll('[data-tone="dark"]'));
          var tone = function () {
            var y = nav.getBoundingClientRect().top + 31;
            var over = dark.some(function (el) {
              var r = el.getBoundingClientRect();
              return r.top <= y && r.bottom >= y;
            });
            nav.classList.toggle('light', !over);
            if (menu) menu.classList.toggle('light', !over);
          };
          tone();
          addEventListener('scroll', tone, { passive: true });
          addEventListener('resize', tone);
        }
        if (burger && sheet) {
          var set = function (open) {
            sheet.classList.toggle('open', open);
            burger.setAttribute('aria-expanded', String(open));
          };
          burger.addEventListener('click', function () { set(!sheet.classList.contains('open')); });
          sheet.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
          document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && sheet.classList.contains('open')) { set(false); burger.focus(); }
          });
        }
        var docs = document.querySelector('.docs-shell');
        var docsButton = docs && docs.querySelector('.docs-menu-button');
        if (docs && docsButton) {
          docsButton.hidden = false;
          docs.setAttribute('data-docs', 'closed');
          docsButton.addEventListener('click', function () {
            var open = docs.getAttribute('data-docs') !== 'open';
            docs.setAttribute('data-docs', open ? 'open' : 'closed');
            docsButton.setAttribute('aria-expanded', String(open));
          });
        }
        // The copy button appears only where the clipboard exists; without it
        // the command is still there and selectable.
        [].forEach.call(document.querySelectorAll('[data-copy]'), function (copy) {
          if (!navigator.clipboard) return;
          copy.hidden = false;
          copy.addEventListener('click', function () {
            var done = function (label) {
              copy.textContent = label;
              setTimeout(function () { copy.textContent = 'Copy'; }, 1800);
            };
            navigator.clipboard.writeText(copy.getAttribute('data-copy')).then(
              function () { done('Copied'); },
              function () { done('Select it'); },
            );
          });
        });
      })();
    </script>`;

/**
 * The page shell for the landing, About and the documentation.
 *
 * A page that passes `heading` gets the short dark hero (About); the landing
 * passes none and draws its own. `script` is the page's bundle, if any — the
 * build asserts it is emitted (`guardPublishedAssets`).
 */
export function siteShell({
  title,
  description,
  active,
  eyebrow: label,
  heading,
  lead,
  body,
  script,
  scriptModule = false,
  path,
}) {
  if (typeof path !== 'string' || !path.startsWith('/')) {
    throw new Error('siteShell: every page needs a canonical path');
  }
  const intro = heading
    ? `<section class="phero" data-tone="dark"><div class="c">${eyebrow(label)}
        <h1>${heading}</h1>
        ${lead ? `<p class="sub">${lead}</p>` : ''}
      </div></section>`
    : '';
  return `<!doctype html>
<html lang="en">
  <head>
    ${head(title, description)}
    <link rel="canonical" href="${path}" />
  </head>
  <body class="v2">
    <a class="skip" href="#main">Skip to content</a>
    ${nav(active)}
    <main id="main">
    ${intro}
${body}
    </main>
    ${footer()}
    ${SHELL_SCRIPT}${script ? `\n    ${scriptTag(script, { module: scriptModule })}` : ''}
  </body>
</html>
`;
}

/**
 * The sign-in shell: the form on the left, the hero's gradient on the right.
 * No navbar — the brand goes home, and the page is a single task.
 */
export function authShell({ title, description, body, script, scriptModule = false, path }) {
  return `<!doctype html>
<html lang="en">
  <head>
    ${head(title, description)}${path ? `\n    <link rel="canonical" href="${path}" />` : ''}
  </head>
  <body class="v2 auth">
    <div class="split">
      <div class="form">${brand()}
        <main class="box" id="main">
${body}
        </main>
        <p class="legal">Built for Stellar, funded by an SCF Instawards grant. Testnet and mainnet.</p>
      </div>
      <aside class="art" aria-hidden="true" data-tone="dark">
        <div>
          <h2>Your contract expires. You just don't know when.</h2>
          <p>Soroban state runs on a timer measured in ledgers, about five seconds each, and nothing tells you it is running out.</p>
        </div>
        <div class="glass"><img src="/assets/site/hero-overview.jpg" alt="" /></div>
      </aside>
    </div>${script ? `\n    ${scriptTag(script, { module: scriptModule })}` : ''}
  </body>
</html>
`;
}
