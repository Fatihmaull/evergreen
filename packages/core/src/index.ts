/**
 * Evergreen core — TTL math, the RPC seam, and scan assembly.
 *
 * The unit of work is the ledger key, not the contract. `core` never imports
 * from `cli`, `engine`, or `dashboard`.
 */
export {
  MEASURED_TESTNET_CADENCE,
  SECONDS_PER_LEDGER,
  estimateEndsAt,
  hasExpired,
  isLive,
  isValidBumpWindow,
  isValidThreshold,
  measureCadence,
  needsAction,
  expiredEntryIssues,
  isExpiredObservation,
  observeTTL,
  projectEnd,
  uniqueEntryCount,
} from './ttl.js';
export type { EndProjection, LedgerCadence, LedgerCloseSample } from './ttl.js';
export {
  NotTestnetError,
  codeKey,
  connectTestnet,
  createRpcReader,
  instanceKey,
  isValidContractId,
} from './rpc.js';
export type { LedgerEntryReader, RawLedgerEntry } from './rpc.js';
export { scanInstances } from './scan.js';
export {
  ConfigError,
  TESTNET_PASSPHRASE,
  loadConfig,
  WORST_OBSERVED_SCHEDULER_GAP_MINUTES,
  SCHEDULER_GAP_FLOOR_MINUTES,
} from './config.js';
export { SHARED_CODE_ENTRY_KEY } from './shared-code.js';
export { ARCHIVED_ENTRY_ADVICE } from './archived-advice.js';
export {
  lowestPassingActionWindowLedgers,
  marginLedgers,
  schedulerGapCheck,
  tickGapsLedgers,
  worstGapLedgers,
} from './scheduler-gap.js';
export {
  PROVISIONAL_HOSTED_FEE,
  PROVISIONAL_ROUTER_FEE,
  hostedFeeStroops,
  routerFeeStroops,
} from './fee.js';
export type { HostedFeeConfig } from './fee.js';
export { assessFloat, planSweep, runSweep, TESTNET_TREASURY_ADDRESS } from './float-sweep.js';
export type {
  FloatAssessment,
  FloatAssessmentInput,
  SweepInput,
  SweepPlan,
  SweepReason,
  SweepRun,
  SweepSend,
} from './float-sweep.js';
export { pullAmountStroops } from './pull-amount.js';
export type { PullAmountBreakdown, PullAmountInput } from './pull-amount.js';
export {
  EXTEND_NOW_DAILY_LIMIT,
  HOSTED_EXTEND_TRANSIENT_RETRIES,
  ledgerUnexplained,
  preflightHostedJob,
  settleHostedJob,
} from './hosted-job.js';
export type {
  BudgetAnswer,
  HostedKind,
  LedgerKind,
  NetworkFeeEvidence,
  PreflightHosted,
  PreflightHostedInput,
  PreflightReason,
  SettleHosted,
  SettleHostedInput,
  SettleLedgerRow,
} from './hosted-job.js';
export {
  ALLOWANCE_EXPIRING_BANDS,
  TEMPORARY_APPROACHING_LEDGERS,
  allowanceExpiringDue,
  allowanceExpiringEventId,
  approachingCriticalDue,
  approachingCriticalEventId,
  approachingCriticalThresholdLedgers,
} from './alert-ledger.js';
export type {
  AlertEntryKind,
  AllowanceExpiringBand,
  AllowanceExpiringEventId,
  AllowanceSeverity,
  ApproachingCriticalEventId,
} from './alert-ledger.js';
export type { ConfigLoadResult } from './config.js';
export {
  DEFAULT_CRITICAL_LEDGERS,
  DEFAULT_THRESHOLDS,
  DEFAULT_WARN_LEDGERS,
  assessEntry,
  assessEntryWithThresholds,
  resolveHealthThresholds,
  coverageIssues,
  worstHealth,
} from './health.js';
export { estimateRent, stroopsToXlm } from './rent.js';
export { createSimulatingQuoter } from './rent-quoter.js';
export {
  STATE_ARCHIVAL_CONFIG_KEY,
  parseStateArchivalSettings,
  readStateArchivalSettings,
  resolveExtendTarget,
} from './network-config.js';
export type { ResolvedTarget, StateArchivalSettings } from './network-config.js';
export type { QuoteBreakdown, SimulatingQuoterOptions } from './rent-quoter.js';
export type { RentEstimateResult, RentQuote, RentQuoter } from './rent.js';
export type { EntryAssessment, EntryHealth, HealthThresholds, SharingStatus } from './health.js';
export { assertLiveness } from './liveness.js';
export type {
  LivenessFinding,
  LivenessReason,
  LivenessRemediation,
  LivenessSeverity,
  LivenessVerdict,
} from './liveness.js';
export type { ContractScanRequest } from './scan-contract.js';
export { scanContract, scanContracts } from './scan-contract.js';
export { decideBumps, runEngine } from './engine.js';
export { approachingCritical, bumpFailed, bumpSucceeded } from './notification-templates.js';
export type { Notification } from './notification-templates.js';
export type { EngineRun, EngineHealthReport } from './engine.js';
export {
  ExtensionBuildError,
  extensionKey,
  planExtension,
  planUnsignedExtension,
  executeExtensions,
  executeExtensionEntries,
} from './extend.js';
export type {
  ExtensionBuildStep,
  ExtensionPlan,
  ExtensionOptions,
  PlannedExtension,
  ExtensionExecutionDependencies,
  ExtensionExecutionResult,
  ExtensionExecutionOptions,
} from './extend.js';
export {
  prepareExtension,
  submitExtension,
  confirmExtension,
  buildUnsignedExtensions,
  UNSIGNED_VALIDITY_SECONDS,
} from './extend-rpc.js';
export type {
  PreparedExtension,
  ExtensionRpc,
  ExtensionConfirmation,
  UnsignedExtension,
} from './extend-rpc.js';
export { createEd25519Signer, isValidPayerAccount } from './ed25519-signer.js';
export { analyzeStorage } from './optimizer.js';
export type {
  StorageSettings,
  StorageAdviceContext,
  StorageAdvice,
  StorageAdviceReport,
} from './optimizer.js';

export { planEngineExecution } from './engine-execution-plan.js';
export type { EngineExecutionEntry, EngineExecutionSelection } from './engine-execution-plan.js';
export { validateExtensionEnvelope } from './ed25519-signer.js';
export { formatCount, EVIDENCE_LOCALE } from './format.js';

export { temporaryConsent } from './temporary-policy.js';
export {
  NETWORKS,
  RPC_PROVIDERS_URL,
  NetworkConfigError,
  NetworkMismatchError,
  connectNetwork,
  resolveNetwork,
} from './network.js';
export type { NetworkChoice } from './network.js';
export { priceExtend } from './price-extend.js';
export type { ExtendPrice } from './price-extend.js';
export { MIN_ACTION_RUNS_IN_WINDOW } from './config.js';
export { gapMarginLedgers, gapMarginHolds, belowGapMargin } from './gap-margin.js';
export { WATCHTOWER_CONTRACTS, WATCHTOWER_NETWORK } from './watchtower-contracts.js';
export type { WatchtowerContract, WatchtowerProtocol } from './watchtower-contracts.js';
