import {
  ExtensionBuildError,
  NetworkConfigError,
  NetworkMismatchError,
  RPC_PROVIDERS_URL,
  isValidContractId,
  isValidPayerAccount,
} from '@evergreen-stellar/core';
import type {
  ExtensionExecutionResult,
  ExtensionPlan,
  PreparedExtension,
  UnsignedExtension,
} from '@evergreen-stellar/core';
import type { CliOutput } from './command.js';

export interface ExtendRequest {
  readonly contractId: string;
  readonly additionalLedgers: number;
  readonly sourceAccount: string;
  readonly dataKeys: readonly string[];
  readonly includeCode: boolean;
  readonly submit: boolean;
  readonly secretEnv?: string;
  readonly maxFeeStroops?: string;
}
export interface ExtendReport {
  readonly plan: ExtensionPlan;
  readonly result: ExtensionExecutionResult;
  readonly previews: readonly PreparedExtension[];
}
/** `--build-only` (`PH2-E6-02`): what was built, unsigned. Nothing was signed or sent. */
export interface BuildOnlyRequest {
  readonly contractId: string;
  readonly additionalLedgers: number;
  readonly sourceAccount: string;
  readonly dataKeys: readonly string[];
  readonly includeCode: boolean;
}
export interface BuildOnlyReport {
  readonly mode: 'build-only';
  readonly network: string;
  readonly plan: ExtensionPlan;
  readonly transactions: readonly UnsignedExtension[];
  /** Entries whose target is already met: no envelope is built for them. */
  readonly skipped: readonly string[];
}
export interface ExtendCliDependencies {
  readonly sourceAccount?: string;
  readKeysFile(path: string): Promise<string>;
  run(request: ExtendRequest, preview: (text: string) => void): Promise<ExtendReport>;
  /** bin.ts prints this to stderr BEFORE any signature; JSON stdout stays valid. */
  preview?(text: string): void;
  /**
   * The chosen network's NAME (`--network`, then `EVERGREEN_NETWORK`, then
   * testnet). A name only: refusing mainnet must not need a mainnet RPC.
   */
  network?(): string;
  /** Unsigned build on the chosen network. Absent: `--build-only` is refused. */
  buildOnly?(request: BuildOnlyRequest): Promise<BuildOnlyReport>;
}

/** Where a human can sign a pasted XDR without Evergreen ever seeing a key. */
export const SIGN_ELSEWHERE_URL = 'https://lab.stellar.org/transaction/sign';

export const EXTEND_HELP = `usage: evergreen extend <contract-id> --ledgers N
  [--source-account G...] [--keys-file path] [--include-code] [--json]
  [--submit --secret-env NAME --max-fee-stroops N | --build-only]
--dry-run              simulate only and say so. This is already the default; the flag
                       exists so a script can state its own safety rather than rely on
                       an absence. Mutually exclusive with --submit.
--build-only           build the extend as UNSIGNED transaction XDR and stop. Sign it in
                       your own wallet or Stellar Lab, then submit it yourself. Valid for
                       30 minutes. Works on testnet and mainnet (mainnet needs
                       SOROBAN_RPC_URL). Takes no secret: refused with --submit,
                       --secret-env, --max-fee-stroops or --dry-run.

Testnet only for simulation and --submit: refused on mainnet (--network mainnet or
EVERGREEN_NETWORK=mainnet), where --build-only is the one extend mode allowed.
Default: simulate, never sign or submit. Supply a public payer
with --source-account or EVERGREEN_SOURCE_ACCOUNT; there is no fallback payer.
--ledgers N adds N ledgers to each selected entry's current remaining TTL.
The operation target is capped at max_entry_ttl - 1; capping is reported.
Selects instance by default. A keys file adds explicit data keys:
{ "dataKeys": ["base64 XDR LedgerKey", ...] }. Storage is not enumerated.
--include-code explicitly includes Wasm shared with potentially unseen consumers.
--submit requires an exported secret variable NAME and an aggregate fee cap in
integer stroops. Never put the secret itself in arguments. No .env auto-loading.
No automatic restore or funding. No replacement send after uncertain results.
Exit 0: complete simulation, no-op, or verified live result; 2: error or partial/
unconfirmed result. Simulation success does not mean TTL changed.`;

export function extensionPreview(p: PreparedExtension): string {
  return (
    `Selected ${p.entry.kind} ${p.entry.entryKey}\nKnown consumers: ${p.entry.contracts.join(', ')}\n` +
    `Payer: ${p.sourceAccount}\nPrepared hash (not yet sent): ${p.transactionHash}\nBefore: ledger ${p.entry.before.observedAtLedger}, live until ${p.entry.before.endsAtLedger}\n` +
    `Target remaining: ${p.entry.extendToLedgers}${p.entry.wasCapped ? ' (CAPPED)' : ''}; prepared fee cap: ${p.feeStroops} stroops\n` +
    'Selected scope only. Code may have consumers outside this scan.'
  );
}

export async function runExtendCli(
  args: readonly string[],
  deps: ExtendCliDependencies,
): Promise<CliOutput> {
  const fail = (message: string): CliOutput => ({ stdout: '', stderr: message, exitCode: 2 });
  if (args.length === 2 && args[1] === '--help')
    return { stdout: EXTEND_HELP, stderr: '', exitCode: 0 };
  // PH2-E1-04: CLI writes are testnet-only. AGENTS.md hard rule 1 kept them there until
  // DoD-2 (PH2-E5-02, met 2026-12-08); opening `extend` to mainnet is a separate decision,
  // so the refusal no longer names DoD-2 as the thing it waits for. The RPC passphrase check in bin.ts would also stop a mainnet run,
  // but only after preparation, and as a generic failure. Refusing here, before
  // `run`, names the real reason. Anything that is not testnet is refused, so a
  // future network in core's table cannot become writable by omission.
  const network = deps.network?.() ?? 'testnet';
  // PH2-E6-02: `--build-only` signs and sends nothing, so it is the one mode
  // allowed off testnet. Checked by presence here, before parsing, so the
  // refusal below still comes first for every other mode.
  const buildOnly = args.includes('--build-only');
  if (network !== 'testnet' && !(buildOnly && network === 'mainnet'))
    return fail(
      `Refusing: extend is testnet-only in the CLI, and the chosen network is ${network} (--network or EVERGREEN_NETWORK).\n` +
        '  `evergreen scan --network mainnet` reads mainnet and never writes. To extend, choose testnet,\n' +
        '  or add --build-only on mainnet to get an unsigned transaction you sign in your own wallet.',
    );
  const contractId = args[1];
  if (args[0] !== 'extend' || !contractId || !isValidContractId(contractId))
    return fail('Expected a valid contract ID.\n' + EXTEND_HELP);
  const values = new Map<string, string>();
  const flags = new Set<string>();
  const valueOptions = new Set([
    '--ledgers',
    '--source-account',
    '--keys-file',
    '--secret-env',
    '--max-fee-stroops',
  ]);
  // A leading "-" is the next flag (`--ledgers --json`), except a negative
  // number on a numeric option (`--ledgers -1`, `--max-fee-stroops -5`).
  // That number has to reach the check below, which is what names the rule.
  const numericOptions = new Set(['--ledgers', '--max-fee-stroops']);
  for (let i = 2; i < args.length; i++) {
    const arg = args[i]!;
    if (values.has(arg) || flags.has(arg)) return fail('Repeated extend option.');
    if (valueOptions.has(arg)) {
      const value = args[++i];
      const nextFlag =
        value !== undefined &&
        value.startsWith('-') &&
        !(numericOptions.has(arg) && /^-\d/.test(value));
      if (value === undefined || value === '' || nextFlag)
        return fail('Missing extend option value.');
      values.set(arg, value);
    } else if (arg.includes('=')) {
      // `--ledgers=-1` is the same option as `--ledgers -1`. A flag glued to
      // a value (`--submit=true`) is not an option this parser knows.
      const eq = arg.indexOf('=');
      const name = arg.slice(0, eq);
      const value = arg.slice(eq + 1);
      if (!valueOptions.has(name))
        return fail('Unknown or conflicting extend option.\n' + EXTEND_HELP);
      if (values.has(name)) return fail('Repeated extend option.');
      if (value === '') return fail('Missing extend option value.');
      values.set(name, value);
    } else if (['--submit', '--dry-run', '--json', '--include-code', '--build-only'].includes(arg))
      flags.add(arg);
    else return fail('Unknown or conflicting extend option.\n' + EXTEND_HELP);
  }
  const rawLedgers = values.get('--ledgers') ?? '';
  const additionalLedgers = Number(rawLedgers);
  const sourceAccount = values.get('--source-account') ?? deps.sourceAccount;
  // `--dry-run` is the DEFAULT made speakable (`W2-D11-04`). It adds no new
  // behaviour — it names the behaviour you already get — which is the point:
  // someone scripting a safe run should be able to SAY so, and someone reading
  // that script should see the safety rather than infer it from an absence.
  //
  // Requesting both is refused rather than resolved. Any precedence rule here
  // is a coin-flip on a live transaction: if `--submit` wins, a script that
  // added `--dry-run` for safety submits anyway; if `--dry-run` wins, an
  // operator who typed `--submit` believes they sent something and did not.
  if (flags.has('--submit') && flags.has('--dry-run'))
    return fail(
      '--submit and --dry-run are mutually exclusive.\n' +
        '  Dry-run is already the default; drop --dry-run to submit, or drop --submit to simulate.',
    );
  // `--build-only` takes no secret and no budget: anything that only means
  // something for a signature here is refused, not ignored.
  if (
    buildOnly &&
    (flags.has('--submit') ||
      flags.has('--dry-run') ||
      values.has('--secret-env') ||
      values.has('--max-fee-stroops'))
  )
    return fail(
      '--build-only cannot be combined with --submit, --dry-run, --secret-env or --max-fee-stroops.\n' +
        '  It never signs: it prints an unsigned transaction for you to sign in your own wallet.',
    );
  const submit = flags.has('--submit');
  const secretEnv = values.get('--secret-env');
  const maxFeeStroops = values.get('--max-fee-stroops');
  if (!/^[1-9]\d*$/.test(rawLedgers) || !Number.isSafeInteger(additionalLedgers))
    return fail('--ledgers needs a positive safe integer.');
  if (!sourceAccount || !isValidPayerAccount(sourceAccount))
    return fail('A valid public payer is required (--source-account or EVERGREEN_SOURCE_ACCOUNT).');
  if (
    (maxFeeStroops !== undefined && !/^[1-9]\d*$/.test(maxFeeStroops)) ||
    (submit && (!secretEnv || !maxFeeStroops)) ||
    (!submit && secretEnv !== undefined) ||
    (secretEnv !== undefined && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(secretEnv))
  )
    return fail(
      '--submit requires --secret-env NAME and --max-fee-stroops N; secret selection is live-only.',
    );
  let dataKeys: string[] = [];
  const keysPath = values.get('--keys-file');
  if (keysPath !== undefined) {
    try {
      const parsed: unknown = JSON.parse(await deps.readKeysFile(keysPath));
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        Array.isArray(parsed) ||
        !('dataKeys' in parsed) ||
        !Array.isArray(parsed.dataKeys) ||
        parsed.dataKeys.some((k) => typeof k !== 'string')
      )
        return fail('Invalid keys file: expected dataKeys string array.');
      dataKeys = parsed.dataKeys;
    } catch {
      return fail('Unable to read a valid keys file.');
    }
  }
  if (buildOnly) {
    if (deps.buildOnly === undefined) return fail('--build-only is not available here.');
    try {
      const report = await deps.buildOnly({
        contractId,
        additionalLedgers,
        sourceAccount,
        dataKeys,
        includeCode: flags.has('--include-code'),
      });
      return {
        stdout: flags.has('--json') ? JSON.stringify(report, null, 2) : formatBuildOnly(report),
        stderr: '',
        exitCode: 0,
      };
    } catch (error) {
      return fail(
        `Unsigned build failed. ${buildOnlyFailure(error, { network, contractId, sourceAccount })}\n` +
          'Nothing was signed or sent.',
      );
    }
  }
  try {
    const report = await deps.run(
      {
        contractId,
        additionalLedgers,
        sourceAccount,
        dataKeys,
        includeCode: flags.has('--include-code'),
        submit,
        ...(secretEnv === undefined ? {} : { secretEnv }),
        ...(maxFeeStroops === undefined ? {} : { maxFeeStroops }),
      },
      (text) => deps.preview?.(text),
    );
    const stdout = flags.has('--json')
      ? JSON.stringify(report, null, 2)
      : [
          `Mode: ${report.result.mode}. ${report.result.ok ? 'Complete' : 'Incomplete'}.`,
          ...report.plan.warnings,
          ...report.previews.map(extensionPreview),
          ...report.result.records.map(
            (r) =>
              `${r.entryKey}: ${r.outcome}${'transactionHash' in r && r.transactionHash ? ` (${r.transactionHash})` : ''}`,
          ),
          ...report.result.skipped.map((k) => `${k}: no-op (target already satisfied)`),
          ...report.result.unattempted.map((k) => `${k}: not attempted`),
          'A submitted/unconfirmed hash must be reconciled before retrying; no automatic replacement was sent.',
        ].join('\n');
    return {
      stdout,
      stderr: report.result.ok
        ? ''
        : 'Extension incomplete. Inspect per-entry outcomes and reconcile any submitted hash before retrying.',
      exitCode: report.result.ok ? 0 : 2,
    };
  } catch {
    return fail(
      'Extension preparation failed. Check Testnet RPC, selected live keys, public payer and network configuration. No raw provider details are printed.',
    );
  }
}

/**
 * Why an unsigned build stopped and what to do next. It names the step and never
 * prints the provider's own text: an RPC error can carry the endpoint and its key.
 */
function buildOnlyFailure(
  error: unknown,
  at: { readonly network: string; readonly contractId: string; readonly sourceAccount: string },
): string {
  // These two are written for a person and name an exact fix (PH2-E1-03).
  if (error instanceof NetworkConfigError || error instanceof NetworkMismatchError)
    return error.message;
  const tryAgain =
    'A public RPC sheds load at times: run the same command again.\n' +
    `If it keeps failing, set SOROBAN_RPC_URL to another ${at.network} RPC (${RPC_PROVIDERS_URL}).`;
  if (error instanceof ExtensionBuildError) {
    switch (error.step) {
      case 'rpc':
        return `The ${at.network} RPC did not answer a read. ${tryAgain}`;
      case 'simulation':
        return `The ${at.network} RPC gave no usable simulation, asked up to three times. ${tryAgain}`;
      case 'payer':
        return `The payer account could not be loaded. Check that ${at.sourceAccount}\nexists on ${at.network} and holds XLM.`;
      case 'selection':
        return `This extend cannot be planned: ${error.message}.\nTo see each entry: evergreen scan ${at.contractId} --network ${at.network}`;
    }
  }
  return `Check the ${at.network} RPC (SOROBAN_RPC_URL), that the payer account exists on ${at.network}, and the selected keys.`;
}

/** Human output for `--build-only`: what to sign, in which order, and until when. */
export function formatBuildOnly(report: BuildOnlyReport): string {
  const lines = [
    `Mode: build-only on ${report.network}. Nothing was signed or sent.`,
    ...report.plan.warnings,
  ];
  report.transactions.forEach((t, i) => {
    lines.push(
      '',
      `Transaction ${i + 1} of ${report.transactions.length}: extend ${t.entry.kind} ${t.entry.entryKey}`,
      `  Payer (signs): ${t.sourceAccount}, sequence ${t.sequence}`,
      `  TTL now: live until ledger ${t.entry.before.endsAtLedger}; target remaining ${t.entry.extendToLedgers} ledgers${t.entry.wasCapped ? ' (CAPPED)' : ''}`,
      `  Fee: ${t.feeStroops} stroops (simulated at ledger ${t.simulatedAtLedger})`,
      `  Valid until: ${t.validUntil}`,
      `  Hash: ${t.transactionHash}`,
      `  Unsigned XDR:`,
      t.transactionXdr,
    );
  });
  for (const key of report.skipped) lines.push('', `${key}: no-op (target already satisfied)`);
  if (report.transactions.length > 0)
    lines.push(
      '',
      `Sign with the payer's own wallet (Freighter, or paste the XDR at ${SIGN_ELSEWHERE_URL}), on ${report.network},`,
      report.transactions.length > 1
        ? 'and submit the transactions in the order above, before they expire.'
        : 'and submit it before it expires.',
      ...(report.network === 'mainnet'
        ? ['On mainnet, Stellar Lab first needs an RPC URL in its network menu (top right).']
        : []),
    );
  return lines.join('\n');
}
