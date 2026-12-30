import {
  Account,
  Operation,
  SorobanDataBuilder,
  StrKey,
  Transaction,
  TransactionBuilder,
  rpc,
  xdr,
} from '@stellar/stellar-sdk';
import type { PlannedExtension } from './extend.js';
import { ExtensionBuildError, extensionKey } from './extend.js';
import { validateExtensionEnvelope } from './ed25519-signer.js';
import { bytesToHex } from './encoding.js';
import { NETWORKS } from './networks.js';
import type { NetworkName } from '@evergreen-stellar/shared-types';

export interface ExtensionRpc {
  getNetwork(): Promise<{ passphrase: string }>;
  getAccount(address: string): Promise<Account>;
  simulateTransaction(tx: Transaction): Promise<rpc.Api.SimulateTransactionResponse>;
  sendTransaction(tx: Transaction): Promise<{ status: string; hash: string }>;
  getTransaction(hash: string): Promise<{
    status: string;
    txHash?: string;
    ledger?: number;
    envelopeXdr?: xdr.TransactionEnvelope;
  }>;
}
export interface PreparedExtension {
  readonly entry: PlannedExtension;
  readonly sourceAccount: string;
  readonly transactionXdr: string;
  readonly transactionHash: string;
  readonly feeStroops: string;
  readonly simulatedAtLedger: number;
}

/** Test seam: how to wait before a simulation is asked for again. */
export interface SimulationOptions {
  readonly wait?: (ms: number) => Promise<void>;
}

export async function prepareExtension(
  server: ExtensionRpc,
  entry: PlannedExtension,
  sourceAccount: string,
  options: SimulationOptions = {},
): Promise<PreparedExtension> {
  if (!StrKey.isValidEd25519PublicKey(sourceAccount) || entry.skip)
    throw new Error('Invalid extension payer or no-op');
  if ((await server.getNetwork()).passphrase !== NETWORKS.testnet.passphrase)
    throw new Error('RPC is not Stellar Testnet');
  const account = await server.getAccount(sourceAccount);
  if (account.accountId() !== sourceAccount) throw new Error('RPC returned another payer');
  return assembleExtension(
    server,
    entry,
    new Account(sourceAccount, account.sequenceNumber()),
    NETWORKS.testnet.passphrase,
    SIGNABLE_VALIDITY_SECONDS,
    options,
  );
}

/** What `prepareExtension` builds for Evergreen's own testnet signer. */
const SIGNABLE_VALIDITY_SECONDS = 60;
/**
 * `extend --build-only` (`PH2-E6-02`): long enough for a person to open a wallet
 * or Stellar Lab and sign, short enough that a stale simulation does not linger.
 */
export const UNSIGNED_VALIDITY_SECONDS = 1_800;

/** The waits before a simulation is asked for again, so three tries in all. */
const SIMULATION_WAITS_MS = [1_000, 2_000] as const;

/**
 * One public RPC URL is several nodes, and two of their answers mean "ask
 * again", not "this extend is wrong":
 *
 * - a node one ledger behind the node that served the scan. 7 of 90 scan and
 *   simulate pairs on rpc.lightsail.network did this on 2026-12-25, and the
 *   ledger check in `assembleExtension` rightly refuses each one;
 * - a node shedding load: "preflight queue full; retry later", seen on the same
 *   endpoint on 2026-12-23.
 *
 * Simulating only reads, so asking again is safe; nothing is signed or sent
 * here. Every other answer, and the last try, goes back to the caller's checks.
 */
async function simulateExtend(
  server: Pick<ExtensionRpc, 'simulateTransaction'>,
  tx: Transaction,
  observedAtLedger: number,
  wait: (ms: number) => Promise<void>,
): Promise<rpc.Api.SimulateTransactionResponse> {
  for (let tries = 0; ; tries++) {
    const simulation = await server.simulateTransaction(tx);
    const behind = simulation.latestLedger < observedAtLedger;
    const busy =
      rpc.Api.isSimulationError(simulation) && /queue full|retry later/i.test(simulation.error);
    const pause = SIMULATION_WAITS_MS[tries];
    if ((!behind && !busy) || pause === undefined) return simulation;
    await wait(pause);
  }
}

/**
 * Simulate, assemble and self-check one extend. `account` is the caller's, and
 * TransactionBuilder advances its sequence on build, so a caller that reuses one
 * Account gets consecutive sequence numbers.
 */
async function assembleExtension(
  server: Pick<ExtensionRpc, 'simulateTransaction'>,
  entry: PlannedExtension,
  account: Account,
  networkPassphrase: string,
  validitySeconds: number,
  options: SimulationOptions,
): Promise<PreparedExtension> {
  const sourceAccount = account.accountId();
  const tx = new TransactionBuilder(account, {
    fee: '100',
    networkPassphrase,
  })
    .addOperation(Operation.extendFootprintTtl({ extendTo: entry.extendToLedgers }))
    .setSorobanData(new SorobanDataBuilder().setReadOnly([extensionKey(entry.entryKey)]).build())
    .setTimeout(validitySeconds)
    .build();
  const simulation = await simulateExtend(
    server,
    tx,
    entry.before.observedAtLedger,
    options.wait ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
  );
  if (
    !rpc.Api.isSimulationSuccess(simulation) ||
    'restorePreamble' in simulation ||
    typeof simulation.minResourceFee !== 'string' ||
    !/^\d+$/.test(simulation.minResourceFee) ||
    !Number.isSafeInteger(simulation.latestLedger) ||
    simulation.latestLedger < entry.before.observedAtLedger ||
    simulation.latestLedger > entry.before.endsAtLedger ||
    simulation.transactionData.build().resourceFee !== BigInt(simulation.minResourceFee)
  )
    throw new ExtensionBuildError(
      'simulation',
      'Extension simulation failed or returned invalid resources',
    );
  const prepared = rpc.assembleTransaction(tx, simulation).build();
  const transactionXdr = prepared.toXDR();
  const transactionHash = bytesToHex(prepared.hash());
  validateExtensionEnvelope(
    transactionXdr,
    {
      sourceAccount,
      entryKey: entry.entryKey,
      extendToLedgers: entry.extendToLedgers,
      expectedHash: transactionHash,
      maxFeeStroops: prepared.fee,
    },
    { networkPassphrase, maxValiditySeconds: validitySeconds },
  );
  return {
    entry,
    sourceAccount,
    transactionXdr,
    transactionHash,
    feeStroops: prepared.fee,
    simulatedAtLedger: simulation.latestLedger,
  };
}

/** One unsigned extend envelope, for a human to sign in their own wallet. */
export interface UnsignedExtension extends PreparedExtension {
  readonly network: NetworkName;
  readonly networkPassphrase: string;
  readonly sequence: string;
  /** The envelope's maxTime as ISO 8601 UTC: after it, the network rejects it. */
  readonly validUntil: string;
}

/**
 * `evergreen extend --build-only` (`PH2-E6-02`): build, simulate and self-check
 * the extend for each entry, and return the envelopes UNSIGNED. There is no
 * signer and no send here, on any network; the human signs and submits. The
 * RPC's passphrase must match the chosen network, so a mislabelled endpoint
 * cannot produce an envelope for the wrong chain. Entries get consecutive
 * sequence numbers and must be submitted in order.
 */
export async function buildUnsignedExtensions(
  server: Pick<ExtensionRpc, 'getNetwork' | 'getAccount' | 'simulateTransaction'>,
  network: NetworkName,
  entries: readonly PlannedExtension[],
  sourceAccount: string,
  options: SimulationOptions = {},
): Promise<UnsignedExtension[]> {
  if (!StrKey.isValidEd25519PublicKey(sourceAccount)) throw new Error('Invalid extension payer');
  if (entries.some((entry) => entry.skip)) throw new Error('A no-op entry cannot be built');
  const networkPassphrase = NETWORKS[network].passphrase;
  if ((await server.getNetwork()).passphrase !== networkPassphrase)
    throw new Error('RPC serves another network');
  const loaded = await server.getAccount(sourceAccount).catch(() => {
    throw new ExtensionBuildError('payer', 'The payer account could not be loaded');
  });
  if (loaded.accountId() !== sourceAccount) throw new Error('RPC returned another payer');
  const account = new Account(sourceAccount, loaded.sequenceNumber());
  const simulator: Pick<ExtensionRpc, 'simulateTransaction'> = {
    simulateTransaction: (tx) =>
      server.simulateTransaction(tx).catch(() => {
        throw new ExtensionBuildError('simulation', 'The RPC did not answer the simulation');
      }),
  };
  const built: UnsignedExtension[] = [];
  for (const entry of entries) {
    const prepared = await assembleExtension(
      simulator,
      entry,
      account,
      networkPassphrase,
      UNSIGNED_VALIDITY_SECONDS,
      options,
    );
    const tx = TransactionBuilder.fromXDR(prepared.transactionXdr, networkPassphrase);
    if (!(tx instanceof Transaction) || !tx.timeBounds) throw new Error('Missing validity bound');
    built.push({
      ...prepared,
      network,
      networkPassphrase,
      sequence: tx.sequence,
      validUntil: new Date(Number(tx.timeBounds.maxTime) * 1000).toISOString(),
    });
  }
  return built;
}

export type ExtensionConfirmation =
  | { readonly status: 'unconfirmed' }
  | { readonly status: 'failed' }
  | { readonly status: 'confirmed'; readonly ledger: number };

export async function confirmExtension(
  server: Pick<ExtensionRpc, 'getTransaction'>,
  hash: string,
  options: {
    readonly attempts?: number;
    readonly sleep?: () => Promise<void>;
  } = {},
): Promise<ExtensionConfirmation> {
  const attempts = options.attempts ?? 12;
  if (!Number.isSafeInteger(attempts) || attempts < 1 || attempts > 60)
    throw new Error('Invalid confirmation bound');
  for (let i = 0; i < attempts; i++) {
    const response = await server.getTransaction(hash);
    if (response.txHash !== hash) throw new Error('Transaction confirmation hash mismatch');
    if (response.status === 'SUCCESS' || response.status === 'FAILED') {
      // SDK 17 getTransaction() fills txHash from the request, not the response.
      // Bind the result to the returned envelope rather than accepting that echo.
      if (!response.envelopeXdr) throw new Error('Missing transaction confirmation envelope');
      const transaction = TransactionBuilder.fromXDR(
        response.envelopeXdr.toXDR('base64'),
        NETWORKS.testnet.passphrase,
      );
      if (bytesToHex(transaction.hash()) !== hash)
        throw new Error('Transaction confirmation envelope hash mismatch');
    }
    if (response.status === 'FAILED') return { status: 'failed' };
    if (response.status === 'SUCCESS') {
      if (!Number.isSafeInteger(response.ledger) || response.ledger! <= 0)
        throw new Error('Invalid inclusion ledger');
      return { status: 'confirmed', ledger: response.ledger! };
    }
    if (response.status !== 'NOT_FOUND') throw new Error('Unknown transaction status');
    if (i + 1 < attempts)
      await (options.sleep ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 1000))))();
  }
  return { status: 'unconfirmed' };
}

export async function submitExtension(
  server: ExtensionRpc,
  prepared: PreparedExtension,
  signedXdr: string,
): Promise<{ status: string; hash: string }> {
  const signed = TransactionBuilder.fromXDR(signedXdr, NETWORKS.testnet.passphrase);
  if (
    !(signed instanceof Transaction) ||
    signed.source !== prepared.sourceAccount ||
    bytesToHex(signed.hash()) !== prepared.transactionHash ||
    signed.signatures.length !== 1
  )
    throw new Error('Signed envelope differs from the prepared transaction');
  if ((await server.getNetwork()).passphrase !== NETWORKS.testnet.passphrase)
    throw new Error('RPC is not Stellar Testnet');
  const response = await server.sendTransaction(signed);
  if (response.hash !== prepared.transactionHash) throw new Error('Submission hash mismatch');
  return response;
}
