import { Address, xdr } from '@stellar/stellar-sdk';
import type {
  BumpRecord,
  LedgerEntryTTL,
  ScanResult,
  Signer,
} from '@evergreen-stellar/shared-types';
import type { ExtensionConfirmation, PreparedExtension } from './extend-rpc.js';
import { instanceKey, isValidContractId } from './rpc.js';
import { resolveExtendTarget } from './network-config.js';
import { hasExpired, needsAction } from './ttl.js';
import { isCanonicalBase64 } from './encoding.js';
import { NETWORKS } from './networks.js';

export interface ExtensionOptions {
  readonly contractId: string;
  readonly additionalLedgers: number;
  readonly maxEntryTtl: number;
  readonly dataKeys?: readonly string[];
  readonly includeCode?: boolean;
}
export interface PlannedExtension {
  readonly entryKey: string;
  readonly kind: LedgerEntryTTL['kind'];
  readonly contracts: readonly string[];
  readonly before: { readonly observedAtLedger: number; readonly endsAtLedger: number };
  readonly extendToLedgers: number;
  readonly wasCapped: boolean;
  readonly skip: boolean;
}
export interface ExtensionPlan {
  readonly contractId: string;
  readonly additionalLedgers: number;
  readonly entries: readonly PlannedExtension[];
  readonly warnings: readonly string[];
}

/**
 * Which step an unsigned build stopped at. The message is always ours, never the
 * provider's: an RPC error can carry the endpoint URL and the key in it.
 */
export type ExtensionBuildStep = 'rpc' | 'selection' | 'payer' | 'simulation';
export class ExtensionBuildError extends Error {
  constructor(
    readonly step: ExtensionBuildStep,
    message: string,
  ) {
    super(message);
    this.name = 'ExtensionBuildError';
  }
}

/** Strict base64 round trip, with no Node global (#311): a lenient decode repairs invalid input. */
export function extensionKey(text: string): xdr.LedgerKey {
  if (!text || !isCanonicalBase64(text)) throw new Error('Invalid extension ledger key');
  const key = xdr.LedgerKey.fromXDR(text, 'base64');
  if (key.toXDR('base64') !== text) throw new Error('Invalid extension ledger key');
  return key;
}

export function planExtension(scan: ScanResult, options: ExtensionOptions): ExtensionPlan {
  if (scan.network !== 'testnet') throw new Error('Extension requires a valid Testnet contract');
  return planAny(scan, options);
}

/**
 * The same plan on either network, for `extend --build-only` (`PH2-E6-02`) only:
 * its output is an UNSIGNED envelope a human signs in their own wallet. Nothing
 * in core signs or submits a non-testnet transaction (the signer,
 * `submitExtension` and `confirmExtension` keep their testnet checks), so this
 * widens what can be described, never what Evergreen can send.
 */
export function planUnsignedExtension(scan: ScanResult, options: ExtensionOptions): ExtensionPlan {
  if (scan.network !== 'testnet' && scan.network !== 'mainnet')
    throw new Error('Extension requires a known network');
  try {
    return planAny(scan, options);
  } catch (error) {
    // The scan reports an unanswered read as an issue, and planAny then finds the
    // entry missing. Say which of the two happened.
    if (scan.issues.some((i) => i.kind === 'rpc-error' || i.kind === 'invalid-response'))
      throw new ExtensionBuildError('rpc', 'The RPC did not answer the read of this contract');
    // planAny reads nothing, so its message is ours and safe to show.
    throw new ExtensionBuildError(
      'selection',
      error instanceof Error ? error.message : 'This extend cannot be planned',
    );
  }
}

function planAny(scan: ScanResult, options: ExtensionOptions): ExtensionPlan {
  const { contractId, additionalLedgers, maxEntryTtl } = options;
  if (!isValidContractId(contractId)) throw new Error('Extension requires a valid contract');
  if (
    !Number.isSafeInteger(additionalLedgers) ||
    additionalLedgers <= 0 ||
    !Number.isSafeInteger(maxEntryTtl) ||
    maxEntryTtl <= 0 ||
    maxEntryTtl > 0xffff_ffff
  )
    throw new Error('Invalid extension increment or network ceiling');
  const keys = new Map<string, LedgerEntryTTL['kind']>([[instanceKey(contractId), 'instance']]);
  for (const supplied of options.dataKeys ?? []) {
    const text = supplied.trim();
    const key = extensionKey(text);
    if (
      key.type !== 'contractData' ||
      Address.fromScAddress(key.contractData.contract).toString() !== contractId ||
      key.contractData.key.type === 'scvLedgerKeyContractInstance'
    )
      throw new Error('Expected a data key belonging to this contract');
    keys.set(text, key.contractData.durability.name === 'temporary' ? 'temporary' : 'persistent');
  }
  if (options.includeCode) {
    const code = Object.entries(scan.entries).filter(
      ([, e]) => e.kind === 'code' && e.contracts.includes(contractId),
    );
    if (code.length !== 1) throw new Error('Cannot identify the selected code entry');
    const key = code[0]![0];
    if (extensionKey(key).type !== 'contractCode') throw new Error('Invalid code entry');
    keys.set(key, 'code');
  }
  const entries = [...keys].map(([entryKey, kind]): PlannedExtension => {
    const entry = scan.entries[entryKey];
    if (
      !entry ||
      entry.kind !== kind ||
      !entry.contracts.includes(contractId) ||
      entry.ttl.status !== 'known' ||
      scan.issues.some(
        (i) =>
          i.kind !== 'coverage-limited' &&
          i.kind !== 'sharing-undetermined' &&
          (i.entryKey === entryKey || (!i.entryKey && i.contracts.includes(contractId))),
      )
    )
      throw new Error('A selected entry is missing or unreadable');
    const { endsAtLedger, remainingLedgers } = entry.ttl;
    if (
      !Number.isSafeInteger(entry.observedAtLedger) ||
      entry.observedAtLedger < 0 ||
      !Number.isSafeInteger(endsAtLedger) ||
      endsAtLedger > 0xffff_ffff ||
      remainingLedgers !== endsAtLedger - entry.observedAtLedger ||
      hasExpired(remainingLedgers) ||
      !Number.isSafeInteger(remainingLedgers + additionalLedgers)
    )
      throw new Error('A selected entry is expired or has invalid TTL metadata');
    const target = resolveExtendTarget({
      currentRemainingLedgers: remainingLedgers,
      additionalLedgers,
      maxEntryTtl,
    });
    return {
      entryKey,
      kind,
      contracts: [...new Set(entry.contracts)],
      before: { observedAtLedger: entry.observedAtLedger, endsAtLedger },
      extendToLedgers: target.extendToLedgers,
      wasCapped: target.wasCapped,
      skip: !needsAction(remainingLedgers, target.extendToLedgers - 1),
    };
  });
  return {
    contractId,
    additionalLedgers,
    entries,
    warnings: [
      'Only selected keys are extended; storage is not enumerated and whole-contract protection is not established.',
      ...(options.includeCode
        ? ['Code can serve other contracts outside this scan; extending it affects all consumers.']
        : []),
      ...(entries.some((e) => e.wasCapped)
        ? ['The network ceiling limits the requested additional lifetime.']
        : []),
    ],
  };
}

export interface ExtensionExecutionDependencies {
  prepare(entry: PlannedExtension): Promise<PreparedExtension>;
  /** Optional for manual compatibility; the engine supplies a scope-preserving refresh. */
  refresh?(entry: PlannedExtension): Promise<PlannedExtension>;
  /** Engine live runs require a real recorder; this hook must finish before send. */
  beforeSubmit?(prepared: PreparedExtension, signer: Signer['identity']): Promise<void>;
  signer(prepared: PreparedExtension, remainingFeeStroops: string): Signer;
  submit(prepared: PreparedExtension, signedXdr: string): Promise<{ status: string; hash: string }>;
  confirm(hash: string): Promise<ExtensionConfirmation>;
  readAfter(entryKey: string): Promise<{ observedAtLedger: number; endsAtLedger: number }>;
  preview(prepared: PreparedExtension): Promise<void>;
  now(): Date;
}
export interface ExtensionExecutionResult {
  readonly ok: boolean;
  readonly mode: 'dry-run' | 'live';
  readonly records: readonly BumpRecord[];
  readonly skipped: readonly string[];
  readonly unattempted: readonly string[];
  /** Reserved envelope fee upper bound; not a claim about actual fees charged. */
  readonly committedFeeStroops: string;
  /** Sum of accepted prepared fee upper bounds, including in simulation. */
  readonly estimatedFeeStroops: string;
}

export interface ExtensionExecutionOptions {
  readonly payer: string;
  readonly submit?: boolean;
  readonly maxFeeStroops?: string;
  readonly reason?: string;
}

/** Preserve the manual plan API while sharing its execution state machine. */
export function executeExtensions(
  plan: ExtensionPlan,
  options: ExtensionExecutionOptions,
  deps: ExtensionExecutionDependencies,
): Promise<ExtensionExecutionResult> {
  return executeExtensionEntries(plan.entries, options, deps);
}

/** Execute exact entries sequentially; a possibly-sent transaction stops the selection. */
export async function executeExtensionEntries(
  entries: readonly PlannedExtension[],
  options: ExtensionExecutionOptions,
  deps: ExtensionExecutionDependencies,
): Promise<ExtensionExecutionResult> {
  const live = options.submit === true;
  if (
    !options.payer ||
    (options.maxFeeStroops !== undefined && !/^[1-9]\d*$/.test(options.maxFeeStroops)) ||
    (live && options.maxFeeStroops === undefined)
  ) {
    throw new Error('Live extension needs an explicit payer and fee budget');
  }
  if (new Set(entries.map((e) => e.entryKey)).size !== entries.length) {
    throw new Error('Duplicate execution entry keys');
  }
  const budget = options.maxFeeStroops === undefined ? undefined : BigInt(options.maxFeeStroops);
  let committed = 0n;
  const records: BumpRecord[] = [];
  const skipped: string[] = [];
  const visited = new Set<string>();
  let ok = true;
  for (const original of entries) {
    visited.add(original.entryKey);
    if (original.skip) {
      skipped.push(original.entryKey);
      continue;
    }
    let entry = original;
    const recordedAt = deps.now().toISOString();
    const base = () => ({
      entryKey: entry.entryKey,
      contracts: entry.contracts,
      payer: options.payer,
      before: entry.before,
      extendToLedgers: entry.extendToLedgers,
      recordedAt,
      reason: options.reason ?? 'Explicit manual extension',
    });
    let sent: { hash: string; signer: Signer['identity'] } | undefined;
    let knownSigner: Signer['identity'] | undefined;
    let confirmed = false;
    try {
      if (deps.refresh) {
        const fresh = await deps.refresh(original);
        if (
          fresh.entryKey !== original.entryKey ||
          fresh.kind !== original.kind ||
          fresh.contracts.join('\0') !== original.contracts.join('\0')
        ) {
          throw new Error('Refresh changed execution scope');
        }
        entry = fresh;
        if (entry.skip) {
          skipped.push(entry.entryKey);
          continue;
        }
      }
      const prepared = await deps.prepare(entry);
      if (
        prepared.entry.entryKey !== entry.entryKey ||
        prepared.entry.extendToLedgers !== entry.extendToLedgers ||
        !/^\d+$/.test(prepared.feeStroops) ||
        (budget !== undefined && committed + BigInt(prepared.feeStroops) > budget)
      ) {
        throw new Error('Prepared selection or fee budget mismatch');
      }
      await deps.preview(prepared);
      if (!live) {
        records.push({ ...base(), mode: 'dry-run', outcome: 'simulated' });
        committed += BigInt(prepared.feeStroops);
        continue;
      }
      const signer = deps.signer(prepared, (budget! - committed).toString());
      if (signer.payer !== options.payer || signer.identity.account !== prepared.sourceAccount) {
        throw new Error('Signer identity mismatch');
      }
      knownSigner = signer.identity;
      const signed = await signer.signExtendTTL({
        networkPassphrase: NETWORKS.testnet.passphrase,
        transactionXdr: prepared.transactionXdr,
      });
      await deps.beforeSubmit?.(prepared, signer.identity);
      sent = { hash: prepared.transactionHash, signer: signer.identity };
      committed += BigInt(prepared.feeStroops);
      const response = await deps.submit(prepared, signed);
      if (response.hash !== sent.hash) throw new Error('Submission hash mismatch');
      if (response.status === 'ERROR') {
        confirmed = true;
        throw new Error('Submission rejected');
      }
      if (!['PENDING', 'DUPLICATE'].includes(response.status))
        throw new Error('Submission uncertain');
      const confirmation = await deps.confirm(sent.hash);
      if (confirmation.status === 'unconfirmed') throw new Error('Confirmation pending');
      confirmed = true;
      if (confirmation.status !== 'confirmed') throw new Error('Transaction failed');
      const after = await deps.readAfter(entry.entryKey);
      if (
        !Number.isSafeInteger(after.observedAtLedger) ||
        after.observedAtLedger < confirmation.ledger ||
        !Number.isSafeInteger(after.endsAtLedger) ||
        after.endsAtLedger <= entry.before.endsAtLedger ||
        after.endsAtLedger < confirmation.ledger + entry.extendToLedgers
      ) {
        throw new Error('TTL increase could not be verified');
      }
      records.push({
        ...base(),
        mode: 'live',
        outcome: 'succeeded',
        transactionHash: sent.hash,
        signer: sent.signer,
        after,
      });
    } catch (error) {
      ok = false;
      if (sent && !confirmed) {
        records.push({
          ...base(),
          mode: 'live',
          outcome: 'submitted',
          transactionHash: sent.hash,
          signer: sent.signer,
        });
      } else if (error instanceof ReferenceError && !sent) {
        // #311: a missing runtime global (here `Buffer` on Workers) was
        // recorded as SIMULATION_FAILED, sending the operator to check fees and
        // RPC while the real cause was the runtime. A ReferenceError names an
        // identifier, never a credential or a provider response, so its
        // message is safe to keep. Only when nothing was sent: a sent
        // transaction keeps its hash in the live record below.
        const runtimeError = {
          code: 'RUNTIME_ERROR',
          message: `This runtime cannot run the extension path (${error.message}). Nothing was submitted.`,
        };
        records.push(
          live
            ? {
                ...base(),
                outcome: 'failed',
                mode: 'live',
                ...(knownSigner ? { signer: knownSigner } : {}),
                error: runtimeError,
              }
            : { ...base(), outcome: 'failed', mode: 'dry-run', error: runtimeError },
        );
      } else if (live) {
        records.push({
          ...base(),
          outcome: 'failed',
          mode: 'live',
          ...(sent ? { transactionHash: sent.hash } : {}),
          ...(knownSigner ? { signer: knownSigner } : {}),
          error: {
            code: 'EXTENSION_FAILED',
            message: 'Extension rejected or post-state unverified. No replacement was submitted.',
          },
        });
      } else {
        records.push({
          ...base(),
          outcome: 'failed',
          mode: 'dry-run',
          error: {
            code: 'SIMULATION_FAILED',
            message: 'Extension preparation or fee validation failed. Nothing was submitted.',
          },
        });
      }
      break;
    }
  }
  return {
    ok,
    mode: live ? 'live' : 'dry-run',
    records,
    skipped,
    unattempted: entries.filter((e) => !visited.has(e.entryKey)).map((e) => e.entryKey),
    committedFeeStroops: live ? committed.toString() : '0',
    estimatedFeeStroops: committed.toString(),
  };
}
