/**
 * Skeleton placeholders for the dashboard while it waits on the Evergreen API
 * (fatih, 2026-11-30). Each one sketches the layout the page is about to show,
 * so the page does not jump when the answer lands, and it carries the old
 * sentence for screen readers.
 *
 * They live inside each page's status line (`#…-status`, a `<p>`), so they are
 * spans with `display: block`. The page's script already replaces that line's
 * contents or hides it when the API answers, which removes the skeleton with no
 * extra code; an error sentence takes its place exactly as before.
 */

const bar = (cls) => `<span class="sk ${cls}"></span>`;

const SHAPES = {
  overview: () =>
    `<span class="sk-block">${bar('sk-label')}${bar('sk-title')}${bar('sk-figure')}${bar('sk-line w60')}</span>` +
    `<span class="sk-facts">${[0, 1, 2, 3]
      .map(() => `<span>${bar('sk-label')}${bar('sk-num')}${bar('sk-line w80')}</span>`)
      .join('')}</span>` +
    rows(3),
  list: () => rows(5),
  detail: () =>
    `<span class="sk-block">${bar('sk-title')}${bar('sk-figure')}${bar('sk-line w60')}</span>` +
    `<span class="sk-facts">${[0, 1, 2]
      .map(() => `<span>${bar('sk-label')}${bar('sk-num')}</span>`)
      .join('')}</span>`,
  chart: () => `${bar('sk-chart')}${rows(2)}`,
  rows: () => rows(3),
  figure: () => `<span class="sk-block">${bar('sk-figure')}${bar('sk-line w60')}</span>`,
};

function rows(n) {
  return `<span class="sk-rows">${Array.from(
    { length: n },
    () =>
      `<span class="sk-row">${bar('sk-cell w30')}${bar('sk-cell w20')}${bar('sk-cell w15')}</span>`,
  ).join('')}</span>`;
}

/** A skeleton of `shape`, announced to assistive technology as `text`. */
export function skeleton(shape, text = 'Asking the Evergreen API…') {
  return `<span class="visually-hidden">${text}</span><span class="skel" aria-hidden="true">${SHAPES[shape]()}</span>`;
}
