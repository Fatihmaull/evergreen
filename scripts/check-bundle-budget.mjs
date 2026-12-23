#!/usr/bin/env node
/**
 * Budget for the dashboard's browser bundles.
 *
 * Measured after code-splitting (raw bytes, apps/dashboard/public/assets):
 * the shared SDK chunk is about 670 KB and the overview entry is about 3 KB.
 * Before the split, overview.js alone was about 790 KB and the six live pages
 * copied the SDK. CI builds the site before `pnpm check`, which runs this.
 *
 * A regression that inlines the SDK into overview.js again fails the entry
 * cap. A chunk that grows without a decision fails the single-file cap.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import console from 'node:console';

const DIR = 'apps/dashboard/public/assets';

/** Entry files that must stay free of the SDK. */
const ENTRY_CAP = {
  'overview.js': 20_000,
  // 10 KB since the Testnet/Mainnet switch (#790); the SDK alone is ~670 KB.
  'scanner.js': 10_000,
  'watchlist.js': 20_000,
  'blast-radius.js': 20_000,
  'archival.js': 12_000,
  'chrome.js': 6_000,
  'login.js': 50_000,
};

/** One shared chunk. Headroom over the measured 671 KB. */
const FILE_CAP = 780_000;
/** All browser JS together. Headroom over the measured ~900 KB. */
const TOTAL_CAP = 1_100_000;

let names;
try {
  names = readdirSync(DIR).filter((name) => name.endsWith('.js'));
} catch {
  console.error(`${DIR} is missing. Run \`pnpm build && node apps/web/build.mjs\` first.`);
  process.exit(1);
}

const problems = [];
let total = 0;
for (const name of names) {
  const bytes = statSync(join(DIR, name)).size;
  total += bytes;
  const entryCap = ENTRY_CAP[name];
  if (entryCap !== undefined && bytes > entryCap) {
    problems.push(`${name} is ${bytes} bytes, over its ${entryCap} byte entry cap`);
  }
  if (bytes > FILE_CAP) {
    problems.push(`${name} is ${bytes} bytes, over the ${FILE_CAP} byte file cap`);
  }
}
if (total > TOTAL_CAP) {
  problems.push(`browser JS totals ${total} bytes, over the ${TOTAL_CAP} byte cap`);
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`bundle budget: ${names.length} files, ${total} bytes, largest under ${FILE_CAP}`);
