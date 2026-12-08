/**
 * `/dashboard/contract/?c=<id>`: one watched contract as a page (Rakha's
 * contract page, #697, with DES's fixes of 2026-11-29).
 *
 * - One end date. The headline, the chart and the "Ends" fact all use the
 *   chart's reading (`readingOf`), so the page cannot show two estimates.
 * - A page, not a pasted side panel: no Close, no 640px box. Name with Rename
 *   beside it, the chip, then headline and chart; then two columns at desktop
 *   width (facts | autopilot and Extend now), one column on a phone.
 * - "Last runs" sits directly above its rows. No glossary block.
 */
import { pausedBannerHtml } from './autopilot-paused';
import { bigChartHtml, readingOf } from './decay-view';
import { extendNowPanelHtml } from './extend-now';
import { esc } from './format';
import {
  kv,
  panelAutopilotHtml,
  panelFacts,
  panelNameHtml,
  panelRunsHtml,
  stateChip,
  type JobsFact,
} from './overview-view';
import type { Row } from './watchlist-view';

export function contractPageHtml(r: Row, jobs: JobsFact, now = new Date()): string {
  const { item } = r;
  const reading = readingOf(r, now);
  const { facts, fix } = panelFacts(r, reading?.ends);
  return `<div class="ct-top">
      <div data-name-box>${panelNameHtml(item)}<p class="mono note addr">${esc(item.contractId)}</p></div>
      <p class="panel-state">${stateChip(r)}</p>
    </div>
    ${pausedBannerHtml(item, jobs)}
    <section class="ct-chart" aria-label="Time left">${bigChartHtml(r, now, { withName: false })}</section>
    <div class="ct-cols">
      <section class="ct-col" aria-labelledby="ct-facts-h">
        <p class="panel-h" id="ct-facts-h">Facts</p>
        ${kv(facts)}
        ${fix}
      </section>
      <section class="ct-col" aria-label="Autopilot and Extend now">
        ${panelAutopilotHtml(r, 'contracts')}
        ${extendNowPanelHtml(r)}
      </section>
    </div>
    <section class="ct-runs">
      ${panelRunsHtml(r, jobs)}
    </section>
    <p class="panel-links"><a href="/dashboard/decay/?c=${encodeURIComponent(item.contractId)}">Compare in TTL decay</a> · <button type="button" class="linkish" data-remove="${esc(
      item.contractId,
    )}">Remove</button></p>
    <p class="note" data-panel-status role="status"></p>`;
}
