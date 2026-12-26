/**
 * A10 — Finance Steering notifications & escalation (domain model).
 * Builds on A9 alert rule ids; does not re-evaluate KPI or currency semantics.
 */

import type { FinanceSteeringAlertSeverity, FinanceSteeringProactiveSignal } from "./finance-steering-alert-rules";

/** Notification kinds (fachlich); mapped to in-app category + copy. */
export type FinanceSteeringNotificationKind = "info" | "reminder" | "escalation" | "action_required";

/** Where the delivery was triggered (routing context only). */
export type FinanceSteeringNotificationContext = "overview" | "steering";

export const FINANCE_STEERING_NOTIFICATION_SOURCE_TYPE = "FINANCE_STEERING_A10" as const;

export type FinanceSteeringNotificationPayloadV1 = {
  readonly v: 1;
  readonly ruleId: string;
  readonly contextKey: string;
  readonly context: FinanceSteeringNotificationContext;
  readonly kind: FinanceSteeringNotificationKind;
  readonly titleKey: string;
  readonly bodyKey: string;
  readonly bodyParams?: Record<string, string>;
};

export function financeSteeringNotificationKindForSignal(
  severity: FinanceSteeringAlertSeverity,
  recipientIsFinanceManager: boolean
): FinanceSteeringNotificationKind {
  if (severity === "critical") {
    return recipientIsFinanceManager ? "escalation" : "action_required";
  }
  if (severity === "attention") return "reminder";
  return "info";
}

export function financeSteeringInAppCategoryForKind(
  kind: FinanceSteeringNotificationKind
): "INFO" | "WARNING" | "ACTION" {
  if (kind === "info") return "INFO";
  if (kind === "reminder" || kind === "escalation") return "WARNING";
  return "ACTION";
}

export function financeSteeringNotificationContextKey(
  context: FinanceSteeringNotificationContext,
  signal: FinanceSteeringProactiveSignal
): string {
  const params = signal.bodyParams ? JSON.stringify(signal.bodyParams) : "";
  return `${context}:${signal.ruleId}:${params}`;
}

export function financeSteeringCooldownHoursForSeverity(severity: FinanceSteeringAlertSeverity): number {
  if (severity === "critical") return 4;
  if (severity === "attention") return 24;
  return 168;
}
