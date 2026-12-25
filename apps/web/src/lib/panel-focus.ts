/**
 * Moves focus into a side panel that has just opened, without moving the page.
 *
 * A plain `focus()` on the panel's Close button scrolls the window to the top
 * of the panel, which on a wide screen is the top of the page: a person who
 * clicked the last contract in a long list lost their place (fatih,
 * 2026-12-25). On a wide screen the panel is sticky beside the list, so it is
 * already in view. On a narrow screen it stacks under the list, so there it is
 * scrolled into view on purpose; otherwise the click would seem to do nothing.
 */
export const NARROW_PANEL = '(max-width: 760px)';

export function focusPanel(panel: HTMLElement): void {
  panel.querySelector<HTMLElement>('[data-panel-close]')?.focus({ preventScroll: true });
  if (window.matchMedia(NARROW_PANEL).matches) {
    panel.scrollIntoView({ block: 'start' });
    return;
  }
  // Opening the panel narrows the list, so rows grow taller and the one just
  // clicked can slide below the fold. Keep it in sight; `nearest` moves the
  // page only when it has to.
  document
    .querySelector<HTMLElement>('[data-open][aria-current="true"]')
    ?.scrollIntoView({ block: 'nearest' });
}
