/**
 * The side panel, shared by Overview and Contracts (components.md § "Dashboard
 * revamp", Side panel). It opens on a row click or `Open`, and closes with
 * Close, Escape, or a second click on the open row. The URL carries
 * `?c=<contractId>`, so a reload or a shared link reopens it. Opening is not
 * motion: the panel appears, no slide.
 *
 * The page owns the data; this owns the URL, the panel element and the
 * clicks. Remove and Turn off are here because both live in the panel.
 */
import { panelNameHtml, renameFormHtml } from './overview-view';
import {
  labelProblem,
  removeFromWatchlist,
  renameOutcomeText,
  renameWatchItem,
  turnAutopilotOff,
} from './watchlist';
import type { NetworkName } from '../../../../packages/shared-types/src/index';
import { autopilotOffOutcomeText, removeOutcomeText, type Row } from './watchlist-view';

export interface PanelHost {
  /** Every row the page knows, in any order. */
  rows(): readonly Row[];
  /** Redraw the list (the open row is marked) — not the panel. */
  renderList(openId: string | undefined): void;
  /** The panel's HTML for one row. */
  panelHtml(row: Row): string;
  /** After a 204 from `DELETE`: drop the row and redraw. */
  removed(contractId: string): void;
  /** After `PATCH` turned autopilot off: reload the row's state. */
  autopilotOff(contractId: string): void;
  /** After `PATCH` saved a new name: update the row and redraw. */
  renamed(contractId: string, label: string): void;
}

export function openIdFromUrl(): string | undefined {
  return new URLSearchParams(location.search).get('c') ?? undefined;
}

/**
 * `elementId` lets the contract page (`/dashboard/contract/`) reuse Rename,
 * Remove and Turn off on its own body instead of a side panel; `asPanel: false`
 * then leaves `body.panel-open` alone.
 */
export function mountPanel(
  host: PanelHost,
  opts: { readonly elementId?: string; readonly asPanel?: boolean } = {},
): { render(): void; setOpen(id?: string): void } {
  const elementId = opts.elementId ?? 'side-panel';
  const asPanel = opts.asPanel ?? true;
  const panel = document.getElementById(elementId);
  if (panel === null) throw new Error(`mountPanel: the page has no #${elementId}`);

  /**
   * The row's own network, for the API path. A contract id is derived from the
   * network's passphrase, so one id names one network; an unknown row (already
   * gone from the list) falls back to testnet, which only reaches a 404.
   */
  const networkOf = (id: string): NetworkName =>
    host.rows().find((r) => r.item.contractId === id)?.item.network ?? 'testnet';

  const render = (): void => {
    const open = openIdFromUrl();
    const row =
      open === undefined ? undefined : host.rows().find((r) => r.item.contractId === open);
    if (row === undefined) {
      panel.hidden = true;
      panel.innerHTML = '';
      if (asPanel) document.body.classList.remove('panel-open');
      return;
    }
    panel.innerHTML = host.panelHtml(row);
    if (asPanel) panel.setAttribute('aria-label', row.item.label ?? row.item.contractId);
    panel.hidden = false;
    if (asPanel) document.body.classList.add('panel-open');
  };

  const setOpen = (id?: string): void => {
    const url = new URL(location.href);
    if (id === undefined) url.searchParams.delete('c');
    else url.searchParams.set('c', id);
    history.replaceState(null, '', url);
    host.renderList(id);
    render();
    if (id !== undefined) panel.querySelector<HTMLElement>('[data-panel-close]')?.focus();
  };

  const toggle = (id: string): void => setOpen(openIdFromUrl() === id ? undefined : id);

  document.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!(t instanceof HTMLElement)) return;
    if (t.closest('[data-panel-close]')) {
      setOpen(undefined);
      return;
    }
    const opener = t.closest<HTMLElement>('[data-open]');
    if (opener !== null && t.closest('a') === null) {
      toggle(opener.dataset.open ?? '');
      return;
    }
    const remove = t.closest<HTMLButtonElement>('button[data-remove]');
    if (remove !== null && !remove.disabled) {
      const id = remove.dataset.remove ?? '';
      const out = panel.querySelector<HTMLElement>('[data-panel-status]');
      remove.disabled = true;
      if (out) out.textContent = 'Asking the Evergreen API…';
      void removeFromWatchlist(networkOf(id), id)
        .catch(() => ({ kind: 'unavailable', reason: 'network' }) as const)
        .then((o) => {
          const text = removeOutcomeText(o);
          if (text === undefined) {
            setOpen(undefined);
            host.removed(id);
            return;
          }
          remove.disabled = false;
          if (out) out.textContent = text;
        });
      return;
    }
    const rename = t.closest<HTMLButtonElement>('button[data-rename]');
    if (rename !== null) {
      const row = host.rows().find((r) => r.item.contractId === rename.dataset.rename);
      const line = panel.querySelector<HTMLElement>('[data-name-line]');
      if (row === undefined || line === null) return;
      line.outerHTML = renameFormHtml(row.item);
      const input = panel.querySelector<HTMLInputElement>('#rename-input');
      input?.focus();
      input?.select();
      return;
    }
    if (t.closest('[data-rename-cancel]')) {
      const form = panel.querySelector<HTMLFormElement>('form[data-rename-form]');
      const row = host.rows().find((r) => r.item.contractId === form?.dataset.renameForm);
      if (form !== null && row !== undefined) form.outerHTML = panelNameHtml(row.item);
      return;
    }
    const off = t.closest<HTMLButtonElement>('button[data-autopilot-off]');
    if (off !== null && !off.disabled) {
      const id = off.dataset.autopilotOff ?? '';
      const out = panel.querySelector<HTMLElement>('[data-panel-status]');
      off.disabled = true;
      if (out) out.textContent = 'Asking the Evergreen API…';
      void turnAutopilotOff(networkOf(id), id)
        .catch(() => ({ kind: 'unavailable', reason: 'network' }) as const)
        .then((o) => {
          const text = autopilotOffOutcomeText(o);
          if (text === undefined) {
            host.autopilotOff(id);
            return;
          }
          off.disabled = false;
          if (out) out.textContent = text;
        });
    }
  });

  panel.addEventListener('submit', (ev) => {
    const form = (ev.target as HTMLElement).closest<HTMLFormElement>('form[data-rename-form]');
    if (form === null) return;
    ev.preventDefault();
    const id = form.dataset.renameForm ?? '';
    const input = form.querySelector<HTMLInputElement>('#rename-input');
    const out = form.querySelector<HTMLElement>('[data-rename-status]');
    const save = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const text = input?.value ?? '';
    const problem = labelProblem(text);
    if (problem !== undefined) {
      if (out) out.textContent = problem;
      return;
    }
    if (save) save.disabled = true;
    if (out) out.textContent = 'Saving…';
    void renameWatchItem(networkOf(id), id, text)
      .catch(() => ({ kind: 'unavailable', reason: 'network' }) as const)
      .then((o) => {
        const why = renameOutcomeText(o);
        if (why === undefined && o.kind === 'renamed') {
          host.renamed(id, o.label);
          return;
        }
        if (save) save.disabled = false;
        if (out) out.textContent = why ?? '';
      });
  });

  document.addEventListener('keydown', (ev) => {
    const inRename =
      ev.target instanceof HTMLElement && ev.target.closest('form[data-rename-form]');
    if (ev.key === 'Escape' && inRename) {
      panel.querySelector<HTMLElement>('[data-rename-cancel]')?.click();
      return;
    }
    if (ev.key === 'Escape' && asPanel && openIdFromUrl() !== undefined) {
      setOpen(undefined);
      return;
    }
    const t = ev.target;
    if (
      (ev.key === 'Enter' || ev.key === ' ') &&
      t instanceof HTMLTableRowElement &&
      t.dataset.open
    ) {
      ev.preventDefault();
      toggle(t.dataset.open);
    }
  });

  return { render, setOpen };
}
