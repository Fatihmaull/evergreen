/**
 * PH2-E2-06 send decision (docs/PH2-E2-06-ALERTS-DESIGN.md §2, §6). Sends go
 * through an injected transport shaped like the engine's
 * `EmailChannel.deliver(notification, eventId)`; apps/api does not import
 * packages/engine. No outbox here: that is `AlertOutboxStore` (migration 0011).
 */
import {
  alertsMode,
  isAllowlisted,
  parseAllowlist,
  rateDecision,
  wantsAlert,
  type AlertKind,
} from './policy.js';

/**
 * Same subject, body and severity as `Notification` in packages/core.
 * `headers`, when present, are the RFC 8058 one-click pair for an optional
 * alert. A sender copies them onto the message and does not log them: the
 * URL contains the unsubscribe token. No sender in this package sends a
 * user alert yet; the headers travel on the rendered message until one does.
 */
export interface AlertNotification {
  readonly subject: string;
  readonly body: string;
  readonly severity: 'info' | 'warn' | 'critical';
  readonly headers?: Readonly<Record<string, string>>;
}

/** Structural match for `EmailChannel` built with mode 'send' for `recipient`. */
export interface AlertTransport {
  deliver(notification: AlertNotification, eventId: string): Promise<unknown>;
}

export interface AlertEnv {
  readonly ALERTS_SEND?: string;
  readonly ALERTS_ALLOWLIST?: string;
  /**
   * Stage C (docs/PH2-E2-06-ALERTS-DESIGN.md §6): exactly `all` lets per-user
   * alerts reach every user, not only `ALERTS_ALLOWLIST`. Byte for byte, like
   * `ALERTS_SEND`; any other value keeps the allowlist. Sending still needs
   * `ALERTS_SEND=send`. Operator alerts never read this: they go to the allowlist.
   */
  readonly ALERTS_USER_RECIPIENTS?: string;
}

export interface AlertRequest {
  readonly kind: AlertKind;
  readonly eventId: string;
  readonly recipient: string;
  readonly notification: AlertNotification;
  readonly prefs: Readonly<Partial<Record<AlertKind, boolean>>>;
  readonly sentInWindow: number;
  readonly deactivated: boolean;
}

export type AlertOutcome =
  | { readonly action: 'skip'; readonly reason: 'deactivated' | 'opted_out' | 'rate_limited' }
  | { readonly action: 'dry-run'; readonly reason: 'alerts_send_off' | 'not_allowlisted' }
  | { readonly action: 'sent'; readonly result: unknown };

export function decideAlert(
  env: AlertEnv,
  req: AlertRequest,
): Exclude<AlertOutcome, { action: 'sent' }> | { readonly action: 'send' } {
  if (req.deactivated) return { action: 'skip', reason: 'deactivated' };
  if (!wantsAlert(req.kind, req.prefs)) return { action: 'skip', reason: 'opted_out' };
  if (!rateDecision(req.kind, req.sentInWindow).allow)
    return { action: 'skip', reason: 'rate_limited' };
  if (alertsMode(env.ALERTS_SEND) !== 'send')
    return { action: 'dry-run', reason: 'alerts_send_off' };
  if (
    env.ALERTS_USER_RECIPIENTS !== 'all' &&
    !isAllowlisted(parseAllowlist(env.ALERTS_ALLOWLIST), req.recipient)
  ) {
    return { action: 'dry-run', reason: 'not_allowlisted' };
  }
  return { action: 'send' };
}

/** The only write path: calls `transport.deliver` only on a `send` decision. */
export async function sendAlert(
  env: AlertEnv,
  req: AlertRequest,
  transport: AlertTransport,
): Promise<AlertOutcome> {
  const decision = decideAlert(env, req);
  if (decision.action !== 'send') return decision;
  const result = await transport.deliver(req.notification, req.eventId);
  return { action: 'sent', result };
}
