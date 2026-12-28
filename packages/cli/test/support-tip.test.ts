import { describe, expect, it } from 'vitest';
import {
  dismissSupportTip,
  dismissTip,
  inCi,
  monthKey,
  parseSupportTipState,
  supportTip,
  supportTipText,
  tipHatch,
  type SupportTipInput,
  type SupportTipState,
  type TipIo,
} from '../src/support-tip.js';

// A syntactically valid G-address generated for tests; not Evergreen's treasury.
const ADDRESS = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';
const NOW = new Date('2026-10-22T12:00:00Z');

const base: SupportTipInput = {
  args: ['scan', 'CABC'],
  stderrIsTTY: true,
  env: { EVERGREEN_SUPPORT_ADDRESS: ADDRESS },
  now: NOW,
  state: {},
};

describe('support tip', () => {
  it('shows once to a human at a terminal, with the configured address, on stderr text', () => {
    const d = supportTip(base);
    expect(d.text).toContain(ADDRESS);
    expect(d.text).toContain('evergreen tip --dismiss');
    expect(d.nextState).toEqual({ lastMonth: '2026-10' });
  });

  it('shows at most once a month', () => {
    expect(supportTip({ ...base, state: { lastMonth: '2026-10' } }).text).toBeUndefined();
    expect(
      supportTip({
        ...base,
        state: { lastMonth: '2026-10' },
        now: new Date('2026-11-01T00:00:00Z'),
      }).text,
    ).toBeDefined();
  });

  it('is dismissible for the month', () => {
    const state = dismissSupportTip(NOW);
    expect(supportTip({ ...base, state }).text).toBeUndefined();
    expect(
      supportTip({ ...base, state, now: new Date('2026-11-02T00:00:00Z') }).text,
    ).toBeDefined();
  });

  it('never shows when stderr is not a TTY', () => {
    expect(supportTip({ ...base, stderrIsTTY: false })).toEqual({});
  });

  it('never shows with --json', () => {
    expect(supportTip({ ...base, args: ['scan', 'CABC', '--json'] })).toEqual({});
  });

  it.each([
    'CI',
    'GITHUB_ACTIONS',
    'GITLAB_CI',
    'BUILDKITE',
    'CIRCLECI',
    'TF_BUILD',
    'JENKINS_URL',
  ])('never shows in CI (%s)', (name) => {
    expect(supportTip({ ...base, env: { ...base.env, [name]: 'true' } })).toEqual({});
  });

  it('treats CI=false and CI=0 as not CI', () => {
    expect(inCi({ CI: 'false' })).toBe(false);
    expect(inCi({ CI: '0' })).toBe(false);
  });

  it('can be turned off for good', () => {
    expect(supportTip({ ...base, env: { ...base.env, EVERGREEN_NO_SUPPORT_TIP: '1' } })).toEqual(
      {},
    );
  });

  it('has no address compiled in: none configured, or an invalid one, means no tip', () => {
    expect(supportTip({ ...base, env: {} })).toEqual({});
    expect(supportTip({ ...base, env: { EVERGREEN_SUPPORT_ADDRESS: 'GNOPE' } })).toEqual({});
  });

  it('rejects an ANSI-wrapped address', () => {
    const wrapped = `\u001b[31m${ADDRESS}\u001b[0m`;
    expect(supportTip({ ...base, env: { EVERGREEN_SUPPORT_ADDRESS: wrapped } })).toEqual({});
    expect(
      supportTip({ ...base, env: { EVERGREEN_SUPPORT_ADDRESS: `${ADDRESS}\u001b[0m` } }),
    ).toEqual({});
  });

  it('reads a corrupt or foreign state file as never shown', () => {
    expect(parseSupportTipState(undefined)).toEqual({});
    expect(parseSupportTipState('{oops')).toEqual({});
    expect(parseSupportTipState('{"lastMonth":"soon"}')).toEqual({});
    expect(parseSupportTipState('{"lastMonth":"2026-09"}')).toEqual({ lastMonth: '2026-09' });
  });

  it('keys months in UTC', () => {
    expect(monthKey(new Date('2026-10-31T23:30:00-02:00'))).toBe('2026-11');
  });
});

describe('tip hatch', () => {
  it('is only the exact dismiss argv, not a listed command', () => {
    expect(tipHatch(['tip', '--dismiss'])).toBe('dismiss');
    expect(tipHatch(['tip'])).toBe('usage');
    expect(tipHatch(['tip', '--dismiss', 'extra'])).toBe('usage');
    expect(tipHatch(['tip', '--json'])).toBe('usage');
    expect(tipHatch(['tips'])).toBeUndefined();
    expect(tipHatch(['scan', 'CABC'])).toBeUndefined();
  });
});

function memoryIo(
  throwsOnWrite = false,
): TipIo & { raw: () => string | undefined; writes: () => number } {
  let stored: string | undefined;
  let writes = 0;
  return {
    raw: () => stored,
    writes: () => writes,
    readState: async () => stored,
    writeState: async (state: SupportTipState) => {
      writes += 1;
      if (throwsOnWrite) throw Object.assign(new Error('EROFS'), { code: 'EROFS' });
      stored = `${JSON.stringify(state)}\n`;
    },
  };
}

describe('recording the tip', () => {
  const shown = { ...base, exitCode: 0 };

  it('shows once a month only after the month is written', async () => {
    const io = memoryIo();
    const first = await supportTipText(shown, io);
    expect(first).toContain(ADDRESS);
    expect(io.raw()).toContain('"lastMonth":"2026-10"');
    expect(await supportTipText(shown, io)).toBeUndefined();
  });

  it('does not show on a read-only config, including the next run', async () => {
    const io = memoryIo(true);
    expect(await supportTipText(shown, io)).toBeUndefined();
    expect(await supportTipText(shown, io)).toBeUndefined();
    expect(io.writes()).toBe(2);
    expect(io.raw()).toBeUndefined();
  });

  it('does not show or record the month when the command failed', async () => {
    const io = memoryIo();
    expect(await supportTipText({ ...base, exitCode: 2 }, io)).toBeUndefined();
    expect(io.writes()).toBe(0);
    const later = await supportTipText(shown, io);
    expect(later).toContain(ADDRESS);
  });

  it('dismiss on a read-only config is a handled error, not a crash', async () => {
    const result = await dismissTip(
      NOW,
      async () => {
        throw Object.assign(new Error('EACCES'), { code: 'EACCES' });
      },
      '/tmp/ro/evergreen/support-tip.json',
    );
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toBe(
      'Could not hide the Support Evergreen tip: /tmp/ro/evergreen/support-tip.json is not writable.',
    );
    expect(result.stderr).not.toContain('Unexpected command failure.');
  });

  it('dismiss writes the month and says so', async () => {
    let saved: SupportTipState | undefined;
    const result = await dismissTip(
      NOW,
      async (state) => {
        saved = state;
      },
      '/tmp/evergreen/support-tip.json',
    );
    expect(result).toEqual({
      stderr: 'The Support Evergreen tip is hidden until next month.',
      exitCode: 0,
    });
    expect(saved).toEqual({ lastMonth: '2026-10' });
    expect(supportTip({ ...base, state: saved ?? {} }).text).toBeUndefined();
  });
});
