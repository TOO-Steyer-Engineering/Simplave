/**
 * A11c — Cross-scope consistency helpers (A9 signal → A10 payload keys). Pure checks for tests and audits.
 */

import type { FinanceSteeringProactiveSignal } from "./finance-steering-alert-rules";
import type { FinanceSteeringNotificationContext, FinanceSteeringNotificationPayloadV1 } from "./finance-steering-notification-model";
import { financeSteeringNotificationContextKey } from "./finance-steering-notification-model";

export function financeSteeringExpectedContextKeyForSignal(
  context: FinanceSteeringNotificationContext,
  signal: FinanceSteeringProactiveSignal
): string {
  return financeSteeringNotificationContextKey(context, signal);
}

export function financeSteeringPayloadMatchesSignalContext(
  payload: FinanceSteeringNotificationPayloadV1,
  context: FinanceSteeringNotificationContext,
  signal: FinanceSteeringProactiveSignal
): boolean {
  const expectedKey = financeSteeringExpectedContextKeyForSignal(context, signal);
  return (
    payload.v === 1 &&
    payload.ruleId === signal.ruleId &&
    payload.contextKey === expectedKey &&
    payload.context === context
  );
}
