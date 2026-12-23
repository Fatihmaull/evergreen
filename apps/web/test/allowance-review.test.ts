/** PH2-E3-05 § C and D: standing line, review panel, read-back, step D. Pure, no network. */
import { describe, expect, test } from 'vitest';
import type { ReadResult } from '../src/lib/allowance';
import { estimateAllowanceCap } from '../src/lib/allowance-cap';
import type { CapRow } from '../src/lib/allowance-candidates';
import {
  BUDGET_RULE_TEXT,
  MARGIN_UNSET_TEXT,
  approveOffReasons,
  THRESHOLD_UNPUBLISHED_TEXT,
  autopilotOnOutcomeHtml,
  autopilotRowsHtml,
  budgetFigure,
  budgetFloorStroops,
  budgetLowHtml,
  budgetProblem,
  coverageSentence,
  defaultBudget,
  floorFrom,
  liveCovers,
  parseBudgetXlm,
  parseStroops,
  per30CoverageText,
  readBack,
  readBackHtml,
  reviewPanelHtml,
  standingLineHtml,
} from '../src/lib/allowance-review';
import type { AllowanceHistory, AllowanceState } from '../src/lib/allowance-status';
import { SPENDER_UNSET_TEXT } from '../src/lib/allowance-view';
import { autopilotOnBody, turnAutopilotOn } from '../src/lib/autopilot-on';
import type { WatchItem } from '../src/lib/watchlist-view';
import { A, item } from './fixtures/watchlist-example';

const NOW = new Date('2026-11-23T00:00:00Z');
const SPENDER = 'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H';
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

const read = (amountStroops: string, liveUntilLedger: number | null): ReadResult => ({
  kind: 'read',
  spender: SPENDER,
  raw: { amountStroops, liveUntilLedger, observedAtLedger: 5_400_000 },
});

const history = (status: AllowanceState['status']): AllowanceHistory => ({
  kind: 'state',
  state: {
    network: 'testnet',
    account: SPENDER,
    spender: SPENDER,
    amountStroops: '0',
    liveUntilLedger: null,
    status,
    lastKnown:
      status === 'expired'
        ? { amountStroops: '100', liveUntilLedger: 5_300_000, observedAtLedger: 5_000_000 }
        : null,
    balanceStroops: '0',
    observedAtLedger: 5_400_000,
    observedAt: '2026-11-23T00:00:00Z',
    expiresAtEstimate: null,
  },
});

const row = (over: Partial<CapRow> = {}): CapRow => ({
  item: { ...item(A), autopilot: { enabled: false } } as WatchItem,
  checked: true,
  rent: { kind: 'ok', stroops: 103_849n, atLedger: 5_400_000 },
  thresholdLedgers: 17_280,
  extendToLedgers: 518_400,
  ...over,
});

describe('standing line', () => {
  test('every read has one sentence, and none is healthy', () => {
    const cases = [
      standingLineHtml({ kind: 'not-connected' }),
      standingLineHtml({ kind: 'reading' }),
      standingLineHtml({ kind: 'read', read: { kind: 'spender-unset' } }),
      standingLineHtml({ kind: 'read', read: { kind: 'read-failed', detail: 'rpc down' } }),
      standingLineHtml({ kind: 'read', read: read('1080822', 8_510_399) }, NOW),
      standingLineHtml({ kind: 'read', read: read('0', null), history: history('expired') }),
      standingLineHtml({ kind: 'read', read: read('0', null), history: history('revoked') }),
      standingLineHtml({ kind: 'read', read: read('0', null) }),
    ].map(text);
    expect(cases[0]).toBe('Connect a wallet to read its allowance.');
    expect(cases[1]).toContain('reading…');
    expect(cases[2]).toContain(SPENDER_UNSET_TEXT);
    expect(cases[3]).toContain('The allowance could not be read. (rpc down)');
    expect(cases[4]).toContain('0.1080822 XLM');
    expect(cases[4]).toContain('1,080,822 stroops');
    expect(cases[4]).toContain('ledger 8,510,399');
    expect(cases[5]).toContain('Stopped. The allowance expired at ledger 5,300,000.');
    expect(cases[6]).toContain('Stopped. The allowance was revoked.');
    expect(cases[7]).toContain('undetermined');
    expect(cases.join(' ')).not.toMatch(/healthy/);
  });

  test('a live amount has no chip: an allowance is a permission, not health', () => {
    expect(standingLineHtml({ kind: 'read', read: read('5', 8_510_399) }, NOW)).not.toContain(
      'chip',
    );
  });
});

describe('coverage sentence', () => {
  test('ledgers first, days as the estimate, the end ledger only when known', () => {
    const s = coverageSentence(row(), 2n, 8_510_399)!;
    expect(s).toContain('One extend adds about 501,120 ledgers');
    expect(s).toContain('~29 days');
    expect(s).toContain('so 2 extends cover about 1,002,240 ledgers.');
    expect(s).toContain('The allowance itself ends at ledger 8,510,399.');
    expect(coverageSentence(row(), 2n)).not.toContain('ends at ledger');
  });

  test('absent, not guessed, without usable settings or a number of extends', () => {
    expect(coverageSentence(row(), undefined)).toBeUndefined();
    expect(coverageSentence(row({ thresholdLedgers: undefined }), 2n)).toBeUndefined();
    expect(coverageSentence(row({ extendToLedgers: 100 }), 2n)).toBeUndefined();
  });
});

describe('review panel', () => {
  const cap = estimateAllowanceCap(
    [{ simulatedRentStroops: 103_849n, hostedActions: 2n }],
    100_000n,
  );

  test('the cap is the one serif figure; rent, fee and margin are three lines', () => {
    expect(cap.amountStroops).toBe(457_698n);
    const html = reviewPanelHtml(
      {
        cap,
        currentAmountStroops: '0',
        liveUntilLedger: 8_510_399,
        observedAtLedger: 5_400_000,
        spender: SPENDER,
      },
      NOW,
    );
    expect(html.match(/cap-figure/g)).toHaveLength(1);
    const t = text(html);
    expect(t).toContain('0.0457698 XLM');
    expect(t).toContain('Rent 207,698 stroops');
    expect(t).toContain('Evergreen fee 50,000 stroops');
    expect(t).toContain('Retry margin 200,000 stroops');
    expect(t).toContain('is replaced by this cap. It is not added to it.');
    expect(t).toContain('ledger 8,510,399');
    expect(t).toContain('The ledger is the rule. The date is an estimate.');
    // The spender is the full address, never shortened.
    expect(t).toContain(SPENDER);
    expect(t).toContain('never access to a contract');
  });

  test('before the margin, the spender and the read: every line says why, no figure', () => {
    const margin = estimateAllowanceCap(
      [{ simulatedRentStroops: 1n, hostedActions: 2n }],
      undefined,
    );
    const html = reviewPanelHtml({
      cap: margin,
      currentAmountStroops: undefined,
      liveUntilLedger: undefined,
      observedAtLedger: undefined,
      spender: undefined,
    });
    expect(html).not.toContain('cap-figure');
    const t = text(html);
    expect(t).toContain('The retry margin is not set');
    expect(t).toContain('Retry margin: not set');
    expect(t).toContain('Not known until the allowance is read.');
    // The full reason is printed once, with the sign button's other reasons.
    expect(t).toContain('Not published yet.');
    expect(t).not.toContain(SPENDER_UNSET_TEXT);
    expect(t).toContain('Whatever it is, this cap replaces it.');
  });
});

describe('read-back', () => {
  const signed = { amountStroops: 457_698n, liveUntilLedger: 8_510_399 };

  test('only the same amount and the same ledger match', () => {
    expect(readBack(read('457698', 8_510_399), signed)).toEqual({ kind: 'matches' });
    expect(readBack(read('457697', 8_510_399), signed).kind).toBe('differs');
    expect(readBack(read('457698', 8_510_398), signed).kind).toBe('differs');
    expect(readBack({ kind: 'read-failed', detail: 'x' }, signed).kind).toBe('unread');
  });

  test('a read taken before the approve was included is unread, not a difference', () => {
    const behind = read('0', null);
    // read() helper's observedAtLedger is below the inclusion ledger used here.
    const at = behind.kind === 'read' ? behind.raw.observedAtLedger : 0;
    expect(readBack(behind, signed, at + 1).kind).toBe('unread');
    expect(readBack(read('457698', 8_510_399), signed, at)).toEqual({ kind: 'matches' });
    expect(readBack(read('457697', 8_510_399), signed, at).kind).toBe('differs');
  });

  test('a difference says not to turn autopilot on, with both values', () => {
    const t = text(readBackHtml(readBack(read('1', 9), signed), signed));
    expect(t).toContain('Do not turn on autopilot.');
    expect(t).toContain('457,698 stroops');
    expect(t).toContain('ledger 9');
  });

  test('a live allowance covers the cap only when it is at least the cap', () => {
    const cap = estimateAllowanceCap([{ simulatedRentStroops: 1n, hostedActions: 1n }], 0n);
    expect(cap.amountStroops).toBe(25_001n);
    expect(liveCovers(read('25001', 8_510_399), cap)).toBe(true);
    expect(liveCovers(read('25000', 8_510_399), cap)).toBe(false);
    expect(liveCovers(read('25001', 5_400_000), cap)).toBe(false);
    expect(liveCovers({ kind: 'spender-unset' }, cap)).toBe(false);
  });
});

describe('step D', () => {
  test('🔴 per job is max(2 × pull, pull + 500,000), rounded up to 0.01 XLM; per 30 days follows', () => {
    // CEF, 2 Dec: 103,849 + 25,000 fee + 100,000 margin = 228,849; + 500,000 = 728,849, up to 800,000.
    expect(defaultBudget(103_849n, 2n, 100_000n, 457_698n)).toEqual({
      perJobMaxStroops: 800_000n,
      per30DaysMaxStroops: 800_000n,
    });
    // 30 days at rent + 25%: 300,000 × 4 = 1,200,000, capped at the cap.
    expect(defaultBudget(103_849n, 4n, 100_000n, 1_000_000n)?.per30DaysMaxStroops).toBe(1_000_000n);
    // Capped at the cap, but never under per job (the API's rule).
    expect(defaultBudget(103_849n, 2n, 100_000n, 200_000n)?.per30DaysMaxStroops).toBe(800_000n);
    expect(defaultBudget(103_849n, 2n, undefined, 457_698n)).toBeUndefined();
  });

  test('the API budget rule is said before the request', () => {
    expect(parseStroops('1,000')).toBe(1000n);
    expect(parseStroops('0')).toBeUndefined();
    expect(budgetProblem(2n, 1n)).toBe(BUDGET_RULE_TEXT);
    expect(budgetProblem(undefined, 1n)).toBe(BUDGET_RULE_TEXT);
    expect(budgetProblem(1n, 1n)).toBeUndefined();
    expect(autopilotRowsHtml([])).toContain(BUDGET_RULE_TEXT);
  });

  test('🔴 fatih, 28 Nov: the default covers the real pull that the old one did not', () => {
    // Simulated 274,921; the old default 399,921; the 05:00 job pulled 410,752.
    // Since 2 Dec (CEF): 399,921 + 500,000, up to 900,000.
    const perJob = defaultBudget(274_921n, 2n, 100_000n, 10_000_000n)!.perJobMaxStroops;
    expect(perJob).toBe(900_000n);
    expect(perJob).toBeGreaterThan(410_752n);
  });

  test('🔴 a per-job budget below rent + fee is a prompt with the suggested amount', () => {
    expect(budgetFloorStroops(274_921n)).toBe(299_921n);
    const low = budgetLowHtml(200_000n, 299_921n, 0);
    expect(low).toContain('class="prompt"');
    expect(low).toContain('299,921 stroops');
    expect(low).toContain('data-auto-use-suggested="0"');
    expect(budgetLowHtml(299_921n, 299_921n, 0)).toBe('');
    expect(parseBudgetXlm('0.5')).toBe(5_000_000n);
    expect(parseBudgetXlm('abc')).toBeUndefined();
  });

  test("🔴 per 30 days says how long it lasts at the row's cadence (CEF, 28 Nov)", () => {
    // fatih: extend every 10,000 ledgers ≈ 52 extends in 30 days; 1.2M at 400k per job is 3.
    const short = per30CoverageText(1_200_000n, 400_000n, 10_000, 20_000);
    expect(short).toContain('3 of about 52 extends');
    expect(short).toContain('about 1.7 days');
    expect(per30CoverageText(30_000_000n, 500_000n, 10_000, 20_000)).toContain('Covers 30 days');
    expect(per30CoverageText(undefined, 1n, 1, 2)).toBe('');
  });

  test('each budget field leads with XLM, stroops under it', () => {
    expect(budgetFigure(8_749_852n)).toBe('= 8,749,852 stroops');
    expect(budgetFigure(undefined)).toBe('');
    const html = autopilotRowsHtml([
      {
        contractId: A,
        label: undefined,
        thresholdLedgers: 4320,
        extendToLedgers: 120_000,
        perJobMaxStroops: 8_749_852n,
        per30DaysMaxStroops: 17_499_704n,
        floorStroops: 1n,
      },
    ]);
    expect(html).toContain('value="0.8749852"');
    expect(html).toContain('= 17,499,704 stroops');
    expect(html).toContain('Per-job budget, XLM');
    expect(html).toContain('25% headroom');
    // Every cell carries its column name, for the stacked phone layout.
    expect(html.match(/<td [^>]*data-label="/g)?.length).toBe(5);
  });

  test('the floor is quoted from the API and offered, never applied', () => {
    const refusal = {
      kind: 'error',
      status: 422,
      code: 'THRESHOLD_BELOW_FLOOR',
      details: { floorLedgers: 4329 },
    } as const;
    expect(floorFrom(refusal)).toBe(4329);
    const t = text(autopilotOnOutcomeHtml(refusal));
    expect(t).toContain('The engine acts no earlier than 4,329 ledgers left. Use 4,329?');
    expect(autopilotOnOutcomeHtml(refusal)).toContain('data-auto-use-floor="4329"');
    expect(
      floorFrom({ kind: 'error', status: 422, code: 'THRESHOLD_BELOW_FLOOR' }),
    ).toBeUndefined();
  });

  test('503 says the threshold is unpublished and the allowance stays', () => {
    expect(
      text(autopilotOnOutcomeHtml({ kind: 'error', status: 503, code: 'UPSTREAM_UNAVAILABLE' })),
    ).toBe(THRESHOLD_UNPUBLISHED_TEXT);
    expect(text(autopilotOnOutcomeHtml({ kind: 'on' }))).toBe('On.');
  });

  test('one PATCH per contract with exactly the settings shown', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetchImpl = async (url: string, init?: RequestInit) => {
      calls.push({ url, ...(init ? { init } : {}) });
      const body = url.endsWith('/me') ? { csrfToken: 'tok' } : { ok: true };
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };
    const settings = {
      payerWallet: SPENDER,
      thresholdLedgers: 17_280,
      extendToLedgers: 518_400,
      perJobMaxStroops: 228_849n,
      per30DaysMaxStroops: 457_698n,
    };
    expect(await turnAutopilotOn('testnet', A, settings, fetchImpl)).toEqual({ kind: 'on' });
    expect(calls).toHaveLength(2);
    expect(calls[1]!.url).toBe(`/api/v1/watchlist/testnet/${A}`);
    expect(calls[1]!.init?.method).toBe('PATCH');
    expect((calls[1]!.init?.headers as Record<string, string>)['X-Evergreen-CSRF']).toBe('tok');
    expect(JSON.parse(calls[1]!.init?.body as string)).toEqual({
      autopilot: {
        enabled: true,
        payerWallet: SPENDER,
        thresholdLedgers: 17_280,
        extendToLedgers: 518_400,
        budget: { perJobMaxStroops: '228849', per30DaysMaxStroops: '457698' },
      },
    });
    expect(autopilotOnBody(settings)).toBe(calls[1]!.init?.body);
  });

  test('the floor reaches the page through the API envelope', async () => {
    const fetchImpl = async (url: string) =>
      new Response(
        JSON.stringify(
          url.endsWith('/me')
            ? { csrfToken: 'tok' }
            : {
                error: {
                  code: 'THRESHOLD_BELOW_FLOOR',
                  message: 'm',
                  retryable: false,
                  details: { floorLedgers: 4329 },
                },
              },
        ),
        {
          status: url.endsWith('/me') ? 200 : 422,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    const outcome = await turnAutopilotOn(
      'testnet',
      A,
      {
        payerWallet: SPENDER,
        thresholdLedgers: 100,
        extendToLedgers: 518_400,
        perJobMaxStroops: 1n,
        per30DaysMaxStroops: 1n,
      },
      fetchImpl,
    );
    expect(floorFrom(outcome)).toBe(4329);
  });
});

describe('why the sign button is off', () => {
  const ready = {
    spenderSet: true,
    marginSet: true,
    connected: true,
    read: true,
    linked: true,
    capNamed: true,
  };

  test('a fresh reload asks for the wallet, and never says the margin is unset when it is set', () => {
    const r = approveOffReasons({ ...ready, connected: false, read: false, capNamed: false });
    expect(r).toEqual(['Connect your wallet in step 1.']);
    expect(r.join(' ')).not.toContain(MARGIN_UNSET_TEXT);
  });

  test('each missing piece names itself, and a ready page has no reason', () => {
    expect(approveOffReasons(ready)).toEqual([]);
    expect(approveOffReasons({ ...ready, capNamed: false })[0]).toMatch(
      /Choose at least one contract/,
    );
    expect(approveOffReasons({ ...ready, marginSet: false })).toContain(MARGIN_UNSET_TEXT);
    expect(approveOffReasons({ ...ready, linked: false })[0]).toMatch(/not linked/);
    expect(approveOffReasons({ ...ready, spenderSet: false })).toContain(SPENDER_UNSET_TEXT);
  });
});

describe('submitted', () => {
  test('the hash links to the explorer, and no reload is asked for', async () => {
    const { submittedHtml } = await import('../src/lib/allowance-review');
    const html = submittedHtml({ hash: 'abc123', ledger: 5_883_380 });
    expect(html).toContain('href="https://stellar.expert/explorer/testnet/tx/abc123"');
    expect(text(html)).toContain('Submitted in ledger 5,883,380.');
    expect(html).not.toMatch(/reload/i);
  });
});
