/**
 * Tags shared by the marketing shell and the dashboard shell.
 *
 * Fonts are self-hosted Latin subsets (weight 400). A stylesheet from
 * fonts.googleapis.com blocked the first paint; these files do not.
 */

export const FONT_PRELOAD = `<link rel="preload" href="/assets/inter-latin-400.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/assets/newsreader-latin-400.woff2" as="font" type="font/woff2" crossorigin />`;

/** `defer` for classic bundles. `type="module"` for code-split entries, which are deferred already. */
export function scriptTag(src, { module = false } = {}) {
  if (!src) return '';
  return module
    ? `<script type="module" src="${src}"></script>`
    : `<script defer src="${src}"></script>`;
}
