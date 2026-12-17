/**
 * The CLI's "Support Evergreen" tip (`PH2-E1-08`, plan §3.3).
 *
 * Rules, each enforced here and tested:
 * - at most once per calendar month (UTC), and only after that month was recorded;
 * - a failed command (non-zero exit) shows nothing and does not consume the month;
 * - a config directory that cannot be written shows nothing, so the tip cannot
 *   repeat on every run, and dismiss reports that failure instead of crashing;
 * - dismissible for the month (`evergreen tip --dismiss`), or for good with
 *   `EVERGREEN_NO_SUPPORT_TIP=1`;
 * - only to a human at a terminal: stderr must be a TTY;
 * - never with `--json`, never in CI;
 * - the address comes from configuration (`EVERGREEN_SUPPORT_ADDRESS`). No
 *   address is compiled in; with none configured, or with control characters
 *   (an ANSI-wrapped address), there is no tip. The final treasury address
 *   waits on `PH2-E4-03`.
 *
 * `tip` is not a product command. `runCli` still answers the word `tip` as
 * unknown, and `--help` names only `scan` and `extend`. Reserving it there
 * would put a donation hatch on the 20-line help screen. The binary intercepts
 * only the exact argv the tip text names (`tip --dismiss`), and any other
 * `tip …` argv gets a one-line usage. `tips` and every other word are untouched.
 *
 * The decision is pure. Recording the month is the caller's write, attempted
 * before the text is returned.
 */
import { StrKey } from '@stellar/stellar-sdk';

export interface SupportTipState {
  /** `YYYY-MM` of the last month the tip was shown or dismissed. */
  readonly lastMonth?: string;
}

export interface SupportTipInput {
  readonly args: readonly string[];
  readonly stderrIsTTY: boolean;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly now: Date;
  readonly state: SupportTipState;
}

export interface SupportTipDecision {
  /** Text for stderr, or undefined for no tip. */
  readonly text?: string;
  /** State to persist when `text` is shown; undefined means leave it. */
  readonly nextState?: SupportTipState;
}

const CI_VARS = [
  'CI',
  'GITHUB_ACTIONS',
  'GITLAB_CI',
  'BUILDKITE',
  'CIRCLECI',
  'TF_BUILD',
  'JENKINS_URL',
];

export function monthKey(now: Date): string {
  return now.toISOString().slice(0, 7);
}

function isSet(value: string | undefined): boolean {
  return value !== undefined && value !== '' && value !== '0' && value.toLowerCase() !== 'false';
}

export function inCi(env: Readonly<Record<string, string | undefined>>): boolean {
  return CI_VARS.some((name) => isSet(env[name]));
}

/** Rejects an address wrapped in ANSI or any other control character. */
function isSupportAddress(address: string): boolean {
  for (let i = 0; i < address.length; i++) {
    const code = address.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return false;
  }
  return StrKey.isValidEd25519PublicKey(address);
}

export function supportTip(input: SupportTipInput): SupportTipDecision {
  if (!input.stderrIsTTY) return {};
  if (input.args.includes('--json')) return {};
  if (inCi(input.env)) return {};
  if (isSet(input.env['EVERGREEN_NO_SUPPORT_TIP'])) return {};
  const address = input.env['EVERGREEN_SUPPORT_ADDRESS']?.trim();
  if (address === undefined || !isSupportAddress(address)) return {};
  const month = monthKey(input.now);
  if (input.state.lastMonth === month) return {};
  return {
    text:
      `\nEvergreen is free and open source. If it saved you a restore, you can support it: ${address}\n` +
      `Hide this until next month: evergreen tip --dismiss  (or set EVERGREEN_NO_SUPPORT_TIP=1)`,
    nextState: { lastMonth: month },
  };
}

/** `evergreen tip --dismiss`: hide the tip for the current month. */
export function dismissSupportTip(now: Date): SupportTipState {
  return { lastMonth: monthKey(now) };
}

export function parseSupportTipState(raw: string | undefined): SupportTipState {
  if (raw === undefined) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null) {
      const month = (parsed as Record<string, unknown>)['lastMonth'];
      if (typeof month === 'string' && /^\d{4}-\d{2}$/.test(month)) return { lastMonth: month };
    }
  } catch {
    // A corrupt state file means "never shown", not a crash.
  }
  return {};
}

/** Same code as `EXIT_ERROR` in scan.ts. This module does not import the parser. */
const TIP_EXIT_ERROR = 2;

export const TIP_DISMISS_USAGE = 'usage: evergreen tip --dismiss';
export const TIP_DISMISSED_TEXT = 'The Support Evergreen tip is hidden until next month.';

export function tipDismissFailed(path: string): string {
  return `Could not hide the Support Evergreen tip: ${path} is not writable.`;
}

/**
 * Exact dismiss hatch, or a usage line for any other `tip` argv.
 * Undefined means this is not the tip command and the product parser should run.
 */
export function tipHatch(args: readonly string[]): 'dismiss' | 'usage' | undefined {
  if (args[0] !== 'tip') return undefined;
  if (args.length === 2 && args[1] === '--dismiss') return 'dismiss';
  return 'usage';
}

export interface TipIo {
  readState(): Promise<string | undefined>;
  writeState(state: SupportTipState): Promise<void>;
}

/**
 * Stderr text for a finished command, or undefined for no tip.
 *
 * The month is written before the text is returned. A failed write returns
 * undefined and does not throw, so a read-only config cannot show the tip on
 * every run. A non-zero exit returns undefined without writing, so a failed
 * run neither shows the tip nor uses up the month. Never changes an exit code:
 * the caller prints this on stderr and returns the command's own code.
 */
export async function supportTipText(
  input: Omit<SupportTipInput, 'state'> & { readonly exitCode: number },
  io: TipIo,
): Promise<string | undefined> {
  if (input.exitCode !== 0) return undefined;
  try {
    const raw = await io.readState().catch(() => undefined);
    const decision = supportTip({ ...input, state: parseSupportTipState(raw) });
    if (decision.text === undefined || decision.nextState === undefined) return undefined;
    await io.writeState(decision.nextState);
    return decision.text;
  } catch {
    return undefined;
  }
}

/** Persist a dismissal. A failed write is a handled error, never a thrown crash. */
export async function dismissTip(
  now: Date,
  writeState: (state: SupportTipState) => Promise<void>,
  path: string,
): Promise<{ readonly stderr: string; readonly exitCode: number }> {
  try {
    await writeState(dismissSupportTip(now));
    return { stderr: TIP_DISMISSED_TEXT, exitCode: 0 };
  } catch {
    return { stderr: tipDismissFailed(path), exitCode: TIP_EXIT_ERROR };
  }
}
