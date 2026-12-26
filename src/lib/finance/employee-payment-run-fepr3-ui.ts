/**
 * Shared UI helpers for FEPR3 employee payment-run operations (errors from server actions).
 */

import type { EmployeePaymentRunStatus } from "@/lib/finance/employee-payment-run-read-model";

const FEPR3_KNOWN_ACTION_ERROR_CODES = new Set([
  "missing_fields",
  "invalid_currency",
  "invalid_period",
  "duplicate_run_number",
  "transition_not_allowed",
  "items_locked",
  "invalid_status",
  "amount_required",
  "amount_invalid",
  "not_found",
  "create_failed",
  "invalid_project",
  "item_not_editable",
]);

/** FEPR5 transition block reasons (URL ?error=…); must match employee-payment-run-fepr5-readiness.ts */
const FEPR5_TRANSITION_ERROR_CODES = new Set([
  "posted_requires_payment_date",
  "posted_requires_included_line",
  "posted_requires_positive_included_total",
  "completed_requires_included_line",
  "completed_requires_positive_included_total",
]);

export function resolveFepr3ActionErrorMessage(
  t: (key: string, values?: Record<string, string>) => string,
  err: string | undefined
): string | null {
  if (!err) return null;
  if (FEPR5_TRANSITION_ERROR_CODES.has(err)) {
    return t(`finance.fepr5.error_${err}`);
  }
  if (FEPR3_KNOWN_ACTION_ERROR_CODES.has(err)) {
    return t(`finance.fepr3.error_${err}`);
  }
  return t("finance.fepr3.error_generic", { message: decodeURIComponent(err) });
}

export function transitionTargetLabelKey(to: EmployeePaymentRunStatus): string {
  if (to === "prepared") return "finance.fepr3.transition_prepare";
  if (to === "posted_exported") return "finance.fepr3.transition_post";
  if (to === "completed") return "finance.fepr3.transition_complete";
  if (to === "voided") return "finance.fepr3.transition_void";
  return "finance.fepr3.transition_generic";
}
