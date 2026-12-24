/**
 * The agent kit on the site (fatih, 2026-12-24): the hero's "Install the CLI"
 * opens For agents / For humans, the navbar's "Use Evergreen" has a For AI
 * agents option, the landing has an agent section, and /agents/ explains the
 * kit. Reads the built output, which is what a visitor gets.
 */
import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../../dashboard/public/', import.meta.url));
const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const read = (path: string) => readFileSync(`${OUT}${path}`, 'utf8');

describe('agent kit on the site', () => {
  const landing = read('index.html');
  const agents = read('agents/index.html');

  test('the hero install button offers For agents and For humans as plain links', () => {
    const menu = /<div class="im" id="inst-menu">([\s\S]*?)<\/div><\/div>/.exec(landing)?.[1] ?? '';
    expect(menu).toContain('href="/agents/"');
    expect(menu).toContain('For agents');
    expect(menu).toContain('href="/docs/quickstart/"');
    expect(menu).toContain('For humans');
    expect(landing).toContain('aria-controls="inst-menu"');
  });

  test('phones get two separate buttons to the same places', () => {
    expect(landing).toMatch(/<a class="btn s i2" href="\/agents\/">Install for agents/);
    expect(landing).toMatch(/<a class="btn s i2" href="\/docs\/quickstart\/">Install for humans/);
  });

  test('every site page offers For AI agents in the navbar menu and the phone sheet', () => {
    for (const html of [landing, agents, read('about/index.html')]) {
      const menu = /<div class="usemenu"[\s\S]*?<\/div>/.exec(html)?.[0] ?? '';
      expect(menu).toContain('href="/agents/"');
      const sheet = /<nav class="sheet"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
      expect(sheet).toContain('href="/agents/"');
    }
  });

  test('the landing has the agent section linking to the page', () => {
    expect(landing).toContain('id="agents"');
    expect(landing).toContain('Set up your agent');
  });

  test('/agents/ gives the real commands and never says an agent signs', () => {
    expect(agents).toContain('claude mcp add evergreen -- npx -y @evergreen-stellar/mcp');
    expect(agents).toContain('--network mainnet');
    expect(agents).toContain('--build-only');
    expect(agents).toContain('stellar evergreen scan');
    expect(agents).toContain('https://useevergreen.dev/agents/SKILL.md');
    const text = agents.replace(/<[^>]+>/g, ' ');
    expect(text).not.toMatch(/agents? (can )?(sign|submit|send)s?\b/i);
    expect(text).toMatch(/a person signs/i);
  });

  test('/agents/SKILL.md is the repository file, byte for byte', () => {
    expect(read('agents/SKILL.md')).toBe(readFileSync(`${REPO}skills/evergreen/SKILL.md`, 'utf8'));
  });
});
