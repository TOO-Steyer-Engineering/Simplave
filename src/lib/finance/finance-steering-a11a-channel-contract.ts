/**
 * A11a — External delivery channel contract (Finance steering notifications).
 * Maps A10 notification kinds to allowed external email modes. No new alert semantics.
 */

import type { FinanceSteeringNotificationKind } from "./finance-steering-notification-model";

export type FinanceSteeringExternalDeliveryChannel = "in_app" | "email" | "push";

export type FinanceSteeringExternalEmailFrequency =
  | "off"
  | "immediate"
  | "digest_daily"
  | "digest_weekly";

/** A12c: push mirror supports immediate only (no digest). */
export type FinanceSteeringExternalPushFrequency = "off" | "immediate";

/** Per-channel: which kinds may use this channel at all (governance ceiling). */
export function financeSteeringExternalChannelSupportsKind(
  channel: FinanceSteeringExternalDeliveryChannel,
  kind: FinanceSteeringNotificationKind
): boolean {
  if (channel === "in_app") return true;
  if (channel === "push") {
    return kind === "escalation" || kind === "action_required";
  }
  if (channel === "email") {
    return kind === "info" || kind === "reminder" || kind === "escalation" || kind === "action_required";
  }
  return false;
}

/**
 * Whether an email may be sent for this kind given user frequency preference.
 * - immediate: never for pure info (digest-only to avoid noise).
 * - digest_*: all kinds that the channel supports (including info).
 */
export function financeSteeringExternalEmailEligibleForFrequency(
  kind: FinanceSteeringNotificationKind,
  frequency: FinanceSteeringExternalEmailFrequency
): boolean {
  if (frequency === "off") return false;
  if (!financeSteeringExternalChannelSupportsKind("email", kind)) return false;
  if (frequency === "immediate" && kind === "info") return false;
  return true;
}

export function financeSteeringExternalPushEligibleForFrequency(
  kind: FinanceSteeringNotificationKind,
  frequency: FinanceSteeringExternalPushFrequency
): boolean {
  if (frequency === "off") return false;
  if (frequency !== "immediate") return false;
  return financeSteeringExternalChannelSupportsKind("push", kind);
}
