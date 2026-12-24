#!/usr/bin/env node
/**
 * Guard the publishing decision so it cannot be undone by someone tired.
 *
 * Three defects in two days all came from workspace packages reaching a
 * published artifact:
 *
 *   Sep 9   `shared-types` declared at runtime, never published  -> E404
 *   Sep 10  `npm pack` left `workspace:*` literal                -> EUNSUPPORTEDPROTOCOL
 *   Sep 10  the rehearsal itself supplied `core` from a sibling  -> a false pass
 *
 * The decision that removes the class: **bundle, and publish exactly one
 * package.** `core` and `shared-types` are inlined into the CLI, stay
 * `private: true` permanently, and are build dependencies rather than runtime
 * ones. This asserts all of that, because a decision in a document is a
 * decision someone can undo without noticing.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import process from 'node:process';
import console from 'node:console';

const read = (p) =>
  JSON.parse(readFileSync(fileURLToPath(new globalThis.URL(`../${p}`, import.meta.url)), 'utf8'));
const problems = [];

for (const name of ['core', 'shared-types']) {
  const pkg = read(`packages/${name}/package.json`);
  if (pkg.private !== true) {
    problems.push(
      `packages/${name} has private:${pkg.private}. It must stay private — it is bundled into ` +
        'the CLI, not published. A stray `pnpm publish -r` would otherwise ship it.',
    );
  }
  if (pkg.publishConfig !== undefined) {
    problems.push(
      `packages/${name} declares publishConfig, which only matters for a package that publishes.`,
    );
  }
}

const cli = read('packages/cli/package.json');
if (cli.private !== false) {
  problems.push(
    'packages/cli must be publishable (private:false) — it is the one package that ships.',
  );
}
if (cli.main !== undefined || cli.types !== undefined || cli.exports !== undefined) {
  problems.push(
    'packages/cli exposes a library entry point, but only its evergreen binary is bundled. ' +
      'Publishing tsc library output would import the private core/shared-types packages at runtime.',
  );
}
// Two NAMES, one bundle: `stellar-evergreen` is the Stellar CLI plugin name
// (`stellar evergreen …` runs any `stellar-<name>` on PATH; PH2-E6-03). Pointing
// both at the same file is what makes the plugin's answers the CLI's answers.
const expectedBin = './dist/evergreen.mjs';
const binNames = Object.keys(cli.bin ?? {}).sort();
if (
  binNames.length !== 2 ||
  binNames[0] !== 'evergreen' ||
  binNames[1] !== 'stellar-evergreen' ||
  cli.bin.evergreen !== expectedBin ||
  cli.bin['stellar-evergreen'] !== expectedBin
) {
  problems.push(
    `packages/cli must expose exactly two binary names, evergreen and stellar-evergreen, both -> ${expectedBin}.`,
  );
}
const expectedFiles = ['dist/evergreen.mjs', 'dist/evergreen.mjs.map'];
if (
  !Array.isArray(cli.files) ||
  cli.files.length !== expectedFiles.length ||
  expectedFiles.some((file, index) => cli.files[index] !== file)
) {
  problems.push(
    `packages/cli files must be exactly ${JSON.stringify(expectedFiles)} so unbundled tsc output ` +
      'cannot become an accidental public runtime surface.',
  );
}
for (const dep of Object.keys(cli.dependencies ?? {})) {
  if (dep.startsWith('@evergreen-stellar/')) {
    problems.push(
      `packages/cli declares ${dep} as a RUNTIME dependency. It is bundled, so this must live in ` +
        'devDependencies — a runtime declaration is what produced E404 and EUNSUPPORTEDPROTOCOL.',
    );
  }
}
for (const [dep, range] of Object.entries(cli.dependencies ?? {})) {
  if (/^[\^~]/.test(range)) {
    problems.push(
      `packages/cli pins ${dep} loosely ("${range}"). It is now the only thing between the CLI and ` +
        "the outside world; a loose range lets someone else's release break installs of a version " +
        'of ours that worked yesterday.',
    );
  }
}

// PH2-E6-01: the MCP server is the second published package (approved with the
// agent kit, 2026-12-24). Same class of rules as the CLI: binary-only, the
// bundle is the only file, workspace packages bundled, runtime deps pinned.
// Still never `pnpm publish -r`: publish.yml publishes exactly one package per tag.
const mcp = read('packages/mcp/package.json');
if (mcp.private !== false) {
  problems.push(
    'packages/mcp must be publishable (private:false) — it ships as @evergreen-stellar/mcp.',
  );
}
if (mcp.main !== undefined || mcp.types !== undefined || mcp.exports !== undefined) {
  problems.push(
    'packages/mcp exposes a library entry point, but only its evergreen-mcp binary is bundled.',
  );
}
const mcpBin = './dist/evergreen-mcp.mjs';
if (mcp.bin?.['evergreen-mcp'] !== mcpBin || Object.keys(mcp.bin ?? {}).length !== 1) {
  problems.push(`packages/mcp must expose exactly one binary: evergreen-mcp -> ${mcpBin}.`);
}
const mcpFiles = ['dist/evergreen-mcp.mjs', 'dist/evergreen-mcp.mjs.map'];
if (
  !Array.isArray(mcp.files) ||
  mcp.files.length !== mcpFiles.length ||
  mcpFiles.some((file, index) => mcp.files[index] !== file)
) {
  problems.push(`packages/mcp files must be exactly ${JSON.stringify(mcpFiles)}.`);
}
for (const [dep, range] of Object.entries(mcp.dependencies ?? {})) {
  if (dep.startsWith('@evergreen-stellar/')) {
    problems.push(`packages/mcp declares ${dep} as a RUNTIME dependency; it is bundled.`);
  }
  if (/^[\^~]/.test(range)) {
    problems.push(`packages/mcp pins ${dep} loosely ("${range}").`);
  }
}

if (problems.length > 0) {
  console.error('✖ publishing safety:\n');
  for (const p of problems) console.error(`  ${p}\n`);
  console.error('  See docs/CONVENTIONS.md § publish binary-only bundles.');
  process.exit(1);
}

console.log(
  '✓ publishing safety: two binary-only packages (cli, mcp), workspace deps bundled, runtime deps pinned',
);
