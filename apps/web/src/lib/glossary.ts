/**
 * One definition each. The words are the ones the audit listed (Rakha, #697).
 * `/docs/glossary/` prints every entry; `term()` is the inline tap-to-define
 * button for body text. There is no glossary block in the dashboard chrome
 * (DES, 2026-11-29: "Words used here" moved to the docs).
 */
export const GLOSSARY = {
  TTL: 'How many ledgers a Soroban entry stays live before it is archived or deleted. A ledger is about five seconds. The count is the truth; a date is an estimate.',
  rent: 'The XLM the network charges to extend that lifetime. It is separate from Evergreen’s fee.',
  allowance:
    'A capped permission for the engine to pull XLM from your wallet. It is not access to the contract. Email sign-in cannot grant it.',
  cap: 'The most the engine may pull before you approve again. A new approve replaces the cap. It does not add to it.',
  spender: 'The engine account your allowance names. Only that account can pull.',
  autopilot:
    'Evergreen extending a watched contract on a schedule, paid from your allowance, once the ledgers left fall below the threshold you set.',
  'blast radius':
    'Other contracts that share this code. If that shared entry is archived, they stop together.',
  'data keys':
    'Contract storage beyond the instance and the code. A scan without them does not cover those entries.',
} as const;

export type GlossaryWord = keyof typeof GLOSSARY;

function esc(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
}

export function term(word: GlossaryWord): string {
  return `<button type="button" class="term" aria-expanded="false">${esc(word)}<span class="term-pop" role="tooltip">${esc(GLOSSARY[word])}</span></button>`;
}

/** Every term with its definition, in the order above. */
export function glossaryEntries(): readonly {
  readonly word: GlossaryWord;
  readonly definition: string;
}[] {
  return (Object.keys(GLOSSARY) as GlossaryWord[]).map((word) => ({
    word,
    definition: GLOSSARY[word],
  }));
}

/** The `/docs/glossary/` body: one heading per term, the definition under it. */
export function glossaryPageHtml(): string {
  return glossaryEntries()
    .map(
      ({ word, definition }) =>
        `<h2 id="${esc(word.replace(/\s+/g, '-').toLowerCase())}">${esc(word)}</h2>\n    <p>${esc(definition)}</p>`,
    )
    .join('\n    ');
}
