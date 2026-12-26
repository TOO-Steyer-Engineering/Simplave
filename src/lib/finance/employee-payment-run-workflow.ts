/**
 * FEPR3/FEPR5 — Operational workflow on canonical FEPR2 employee payment runs.
 * FEPR5 adds readiness guards for posted_exported/completed (see employee-payment-run-fepr5-readiness.ts).
 *
 * @see docs/finance/FEPR3_FINANCE_EMPLOYEE_PAYMENT_RUN_OPERATIONS_MINIMAL_WORKFLOW.md
 * @see docs/finance/FEPR5_FINANCE_EMPLOYEE_PAYMENT_RUN_POSTING_EXPORT_COMPLETION_POLISH.md
 */

import type { EmployeePaymentRunStatus } from "@/lib/finance/employee-payment-run-read-model";

export const EMPLOYEE_PAYMENT_RUN_WORKFLOW_VERSION = "fepr5_posting_polish_v1" as const;

/**
 * Allowed next statuses from the current state (FEPR2 semantics).
 * Linear: draft → prepared → posted_exported → completed; void from draft/prepared only.
 */
export function allowedNextEmployeePaymentRunStatuses(
  current: EmployeePaymentRunStatus
): readonly EmployeePaymentRunStatus[] {
  switch (current) {
    case "draft":
      return ["prepared", "voided"];
    case "prepared":
      return ["posted_exported", "voided"];
    case "posted_exported":
      return ["completed"];
    case "completed":
    case "voided":
      return [];
  }
}

export function isEmployeePaymentRunTransitionAllowed(
  from: EmployeePaymentRunStatus,
  to: EmployeePaymentRunStatus
): boolean {
  return allowedNextEmployeePaymentRunStatuses(from).includes(to);
}

/** Run lines may be added or voided only while the header is still editable (not posted/exported/completed). */
export function canEditEmployeePaymentRunItems(status: EmployeePaymentRunStatus): boolean {
  return status === "draft" || status === "prepared";
}

/** Major currency amount string → minor units (two decimals). Minimal; not a payroll calculator. */
export function parseMajorAmountToMinorUnits(
  majorStr: string
): { ok: true; minor: bigint } | { ok: false; code: "amount_required" | "amount_invalid" } {
  const t = majorStr.trim();
  if (t === "") return { ok: false, code: "amount_required" };
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return { ok: false, code: "amount_invalid" };
  const minor = BigInt(Math.round(n * 100));
  return { ok: true, minor };
}
