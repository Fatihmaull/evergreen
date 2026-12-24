/**
 * /agents/ — Evergreen for AI agents (fatih, 2026-12-24): how to give an agent
 * the TTL check. Reached from the hero's "Install the CLI → For agents", the
 * navbar's "Use Evergreen → For AI agents" and the landing's agent section.
 *
 * Every command here is the one in `packages/mcp/README.md`, the CLI README
 * and `skills/evergreen/SKILL.md` (`PH2-E6-01`..`04`). The Skill itself is
 * served at `/agents/SKILL.md`, copied from the repository by the build, so the
 * file an agent downloads is the file in git.
 *
 * The rule the page leads with is the kit's: agents read and prepare, a person
 * signs. Nothing here may say an agent signs or sends.
 */
import { esc } from './_shared.mjs';
import { GITHUB, eyebrow } from '../site.mjs';

export const SKILL_PATH = '/agents/SKILL.md';
export const MAINNET_RPC = 'https://rpc.lightsail.network';

export const meta = {
  title: 'Evergreen for AI agents — MCP server, Skill and Stellar CLI plugin',
  description:
    'Give Claude Code, Cursor or any MCP agent the Soroban TTL check: an MCP server, an agent Skill and a Stellar CLI plugin. Agents read and prepare; a person signs.',
  active: '/agents/',
  layout: 'site',
  eyebrow: 'For AI agents',
  heading: 'Give your agent the TTL check',
  lead: 'Evergreen ships an MCP server, an agent Skill and a Stellar CLI plugin, so an AI agent can tell when a Soroban contract will be archived, what keeping it alive costs, and prepare the extend. The agent never holds a key: it reads and prepares, and a person signs.',
  script: null,
};

/** One copyable command or file. The copy button is shown only where the clipboard exists. */
function block(text, label) {
  return `<div class="agb"><pre tabindex="0" aria-label="${esc(label)}">${esc(text)}</pre><button type="button" data-copy="${esc(text)}" hidden>Copy</button></div>`;
}

const CLAUDE_TESTNET = 'claude mcp add evergreen -- npx -y @evergreen-stellar/mcp';
const CLAUDE_MAINNET = `claude mcp add evergreen-mainnet -e SOROBAN_RPC_URL=${MAINNET_RPC} -- npx -y @evergreen-stellar/mcp --network mainnet`;
const CURSOR = JSON.stringify(
  {
    mcpServers: {
      evergreen: {
        command: 'npx',
        args: ['-y', '@evergreen-stellar/mcp', '--network', 'mainnet'],
        env: { SOROBAN_RPC_URL: MAINNET_RPC },
      },
    },
  },
  null,
  2,
);
const SKILL_INSTALL = `mkdir -p ~/.claude/skills/evergreen && curl -fsSL https://useevergreen.dev${SKILL_PATH} -o ~/.claude/skills/evergreen/SKILL.md`;
const PLUGIN =
  'npm i -g @evergreen-stellar/cli\nstellar plugin ls\nstellar evergreen scan <contract-id>';
const BUILD_ONLY = `SOROBAN_RPC_URL=${MAINNET_RPC} npx @evergreen-stellar/cli --network mainnet \\\n  extend <contract-id> --ledgers 120960 --source-account <G-public-account> --build-only`;

const TOOLS = [
  [
    'scan',
    'How long a contract has: remaining ledgers, end ledger and health of its instance, code and any data keys you give. Up to 10 contracts in one call.',
  ],
  ['cost', 'What extending would cost, by simulation. An estimate to budget against, not a quote.'],
  [
    'watchtower',
    'The largest Stellar DeFi contracts on mainnet, ranked by which expires first. The same list and rule as the Watchtower page.',
  ],
];

export function render() {
  const tools = TOOLS.map(
    ([name, what]) => `<tr><td class="mono">${name}</td><td>${what}</td></tr>`,
  ).join('');
  return `<div class="rails">
      <section class="pad ag" style="border-top:0"><div class="c">
        ${eyebrow('The rule')}<h2>Agents read and prepare. A person signs.</h2>
        <ul class="agr">
          <li><b>No secret, anywhere.</b> No tool takes a secret key, an RPC URL or a network; the server refuses those arguments rather than ignoring them.</li>
          <li><b>Read-only tools.</b> <span class="mono">scan</span>, <span class="mono">cost</span> and <span class="mono">watchtower</span> read the chain and nothing else.</li>
          <li><b>Unsigned extends.</b> <span class="mono">evergreen extend --build-only</span> prints an unsigned transaction. The payer signs it in their own wallet and submits it.</li>
        </ul>
      </div></section>

      <section class="pad ag" id="mcp"><div class="c">
        ${eyebrow('1 · MCP server')}<h2>@evergreen-stellar/mcp</h2>
        <p class="lede">Runs locally through <span class="mono">npx</span>; needs Node 24. Testnet by default, on the public SDF RPC. Mainnet needs a mainnet RPC (<a href="https://developers.stellar.org/docs/data/apis/rpc/providers">providers</a>).</p>
        <h3>Claude Code</h3>
        ${block(CLAUDE_TESTNET, 'Add the Evergreen MCP server to Claude Code, testnet')}
        ${block(CLAUDE_MAINNET, 'Add the Evergreen MCP server to Claude Code, mainnet')}
        <h3>Cursor, or any client with an <span class="mono">mcpServers</span> file</h3>
        <p>In <span class="mono">.cursor/mcp.json</span> (or <span class="mono">~/.cursor/mcp.json</span>). Drop <span class="mono">--network mainnet</span> and the env for testnet.</p>
        ${block(CURSOR, 'Cursor mcp.json')}
        <h3>Tools</h3>
        <div class="table-wrap"><table><thead><tr><th scope="col">Tool</th><th scope="col">What it answers</th></tr></thead><tbody>${tools}</tbody></table></div>
      </div></section>

      <section class="pad ag" id="skill"><div class="c">
        ${eyebrow('2 · Agent Skill')}<h2>Teach the agent when to act</h2>
        <p class="lede">One file: what TTL and archival are, how to read a scan honestly, when an extend is worth suggesting, and the rule that the agent shows ledgers and cost first and never asks for a key. For Claude Code:</p>
        ${block(SKILL_INSTALL, 'Install the Evergreen Skill for Claude Code')}
        <p>Other agents: give them <a href="${SKILL_PATH}">${SKILL_PATH}</a> as instructions. The same file is <a href="${GITHUB}/blob/main/skills/evergreen/SKILL.md">in the repository</a>.</p>
      </div></section>

      <section class="pad ag" id="plugin"><div class="c">
        ${eyebrow('3 · Stellar CLI plugin')}<h2>stellar evergreen</h2>
        <p class="lede">For agents that already drive the <a href="https://developers.stellar.org/docs/tools/cli">Stellar CLI</a>. The Evergreen CLI installs a <span class="mono">stellar-evergreen</span> command, which the Stellar CLI runs as <span class="mono">stellar evergreen</span>: same commands, flags and output as <span class="mono">evergreen</span>.</p>
        ${block(PLUGIN, 'Install the Stellar CLI plugin')}
      </div></section>

      <section class="pad ag" id="extend"><div class="c">
        ${eyebrow('4 · Prepare an extend')}<h2>Unsigned, for the payer’s own wallet</h2>
        <p class="lede">Plans and simulates the extend, then prints the transaction unsigned: XDR, hash, payer, sequence, fee and when it stops being valid (30 minutes). Sign it in Freighter or <a href="https://lab.stellar.org/transaction/sign">Stellar Lab</a>, then submit it. Works on testnet and mainnet; <span class="mono">--submit</span>, <span class="mono">--secret-env</span> and <span class="mono">--max-fee-stroops</span> are refused next to it.</p>
        ${block(BUILD_ONLY, 'Build an unsigned extend on mainnet')}
        <p>By default the instance entry only. <a href="/docs/cli/extend/#build-only">Every flag and guard</a>.</p>
      </div></section>

      <section class="ctab"><h2>Not an agent?</h2>
        <p class="lede">The same checks in your terminal or in the dashboard.</p>
        <div class="row"><a class="btn p" href="/docs/quickstart/">Install the CLI <span aria-hidden="true">→</span></a><a class="btn s" href="/dashboard/watchtower/">Open the Watchtower</a></div>
      </section>
    </div>`;
}
