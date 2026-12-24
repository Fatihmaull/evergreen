/**
 * Freeze one real mainnet read of the Watchtower contracts, for the landing
 * section and for the Watchtower page to show while its own live read runs.
 *
 * Read-only: `getNetwork` and `getLedgerEntries`, nothing signed or submitted.
 * The file records when and at which ledger it was read, and both surfaces say
 * so rather than presenting it as current. The landing section shows end
 * dates, which only move when someone extends, never a countdown that ages.
 *
 *   node apps/web/scripts/make-watchtower-snapshot.mjs
 *
 * Reads `EVERGREEN_WATCHTOWER_RPC_URL` when set, otherwise the web's mainnet RPC.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import console from 'node:console';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '..');
const repo = join(web, '../..');
const esbuild = createRequire(join(repo, 'packages/cli/package.json'))('esbuild');

const entry = `
import { WATCHTOWER_CONTRACTS, connectNetwork, resolveNetwork, scanContracts } from ${JSON.stringify(join(repo, 'packages/core/src/index'))};
import { MAINNET_WEB_RPC_URL } from ${JSON.stringify(join(web, 'src/lib/network'))};
import { boardFromScan } from ${JSON.stringify(join(web, 'src/lib/watchtower-view'))};
const rpcUrl = process.env.EVERGREEN_WATCHTOWER_RPC_URL || MAINNET_WEB_RPC_URL;
const reader = await connectNetwork(resolveNetwork({ env: 'mainnet', rpcUrl }));
const result = await scanContracts(reader, WATCHTOWER_CONTRACTS.map((c) => ({ contract: { id: c.id }, noDataKeys: true })));
const capturedAt = new Date();
console.log(JSON.stringify({ capturedAt: capturedAt.toISOString(), result, board: boardFromScan(result, capturedAt) }));
`;

const bundle = join(web, '.watchtower-entry.mjs');
await esbuild.build({
  stdin: { contents: entry, resolveDir: web, loader: 'ts' },
  outfile: bundle,
  bundle: true,
  platform: 'node',
  format: 'esm',
  nodePaths: [join(repo, 'node_modules')],
  define: {
    __EVERGREEN_NETWORK__: JSON.stringify('testnet'),
    __EVERGREEN_WEB_RPC_URL__: 'undefined',
  },
  logLevel: 'error',
});

try {
  const json = execFileSync('node', [bundle], { encoding: 'utf8', timeout: 120_000 });
  const parsed = JSON.parse(json);
  if (parsed.result.network !== 'mainnet')
    throw new Error('refusing a snapshot that is not mainnet');
  if (parsed.board.length === 0) throw new Error('refusing to write an empty Watchtower snapshot');
  mkdirSync(join(web, 'data'), { recursive: true });
  writeFileSync(join(web, 'data/watchtower.json'), `${JSON.stringify(parsed, null, 2)}\n`);
  console.log(
    `watchtower snapshot written: ${parsed.board.length} contracts, captured ${parsed.capturedAt}`,
  );
} finally {
  rmSync(bundle, { force: true });
}
