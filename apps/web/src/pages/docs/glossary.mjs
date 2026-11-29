/**
 * /docs/glossary/ — the words the dashboard uses, one heading per term.
 *
 * The definitions live in `src/lib/glossary.ts`, the same source as the
 * inline tap-to-define buttons, so the two cannot drift. This page replaced
 * the "Words used here" block in the dashboard (DES, 2026-11-29).
 */
import { glossaryPageHtml } from '../../lib/glossary.ts';

export const meta = {
  title: 'Glossary',
  description:
    'The words the Evergreen dashboard uses: TTL, rent, allowance, cap, spender, autopilot, blast radius and data keys.',
  heading: 'Glossary',
  lead: 'The words the dashboard uses, one definition each.',
};

export function render() {
  return `
    ${glossaryPageHtml()}
  `;
}
