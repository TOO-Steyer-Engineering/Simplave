/**
 * Kanonische Outflow-/Domänen-Klassifikation (nicht mit einem KPI vermischen).
 * Siehe docs/finance/AP_OUTFLOW_DEFINITION.md
 */

import type { ApSourceDomain } from "./ap-kpi-definitions";

export const OUTFLOW_CONCEPT_CLASSES = [
  "ap_stock",
  "planned_payment",
  "executed_payment",
  "expense_evidence",
  "non_ap_payment_confirmation",
  "excluded_or_unclassified",
] as const;

export type OutflowConceptClass = (typeof OUTFLOW_CONCEPT_CLASSES)[number];

/** Status von public.vendor_payment_run_items (Migration VPEL-01). */
export type VendorPaymentRunItemExecutionStatus =
  | "pending"
  | "submitted"
  | "executed"
  | "failed"
  | "reversed";

/** Status von public.vendor_payment_runs.execution_status */
export type VendorPaymentRunExecutionStatus =
  | "not_submitted"
  | "submitted"
  | "partially_executed"
  | "executed"
  | "failed"
  | "reversed";

/**
 * Tabelle → primäres Konzept (ohne Zeilenkontext).
 * Für vendor_payment_* siehe stattdessen die Item-/Run-Helfer.
 */
export function primaryConceptForSourceDomain(domain: ApSourceDomain): OutflowConceptClass {
  switch (domain) {
    case "finance_accounts_payable":
      return "ap_stock";
    case "vendor_payment_runs":
    case "vendor_payment_run_items":
      return "planned_payment";
    case "expense_receipts":
      return "expense_evidence";
    case "payment_confirmations":
      return "non_ap_payment_confirmation";
    case "finance_payments":
      return "excluded_or_unclassified";
    default: {
      const _x: never = domain;
      return _x;
    }
  }
}

export function classifyVendorPaymentRunItemOutflow(
  executionStatus: VendorPaymentRunItemExecutionStatus
): OutflowConceptClass {
  switch (executionStatus) {
    case "executed":
      return "executed_payment";
    case "pending":
    case "submitted":
      return "planned_payment";
    case "failed":
    case "reversed":
      return "excluded_or_unclassified";
    default: {
      const _e: never = executionStatus;
      return _e;
    }
  }
}

/**
 * Run-Ebene: aggregierter Prozess (kein Ersatz für AP-Bestand).
 * partially_executed / submitted → noch Bewegung/Planung; executed → ausgeführt.
 */
export function classifyVendorPaymentRunOutflow(
  executionStatus: VendorPaymentRunExecutionStatus
): OutflowConceptClass {
  switch (executionStatus) {
    case "executed":
      return "executed_payment";
    case "not_submitted":
    case "submitted":
    case "partially_executed":
      return "planned_payment";
    case "failed":
    case "reversed":
      return "excluded_or_unclassified";
    default: {
      const _e: never = executionStatus;
      return _e;
    }
  }
}

export function isExecutedOutflowConcept(c: OutflowConceptClass): boolean {
  return c === "executed_payment";
}

export function isPlannedOutflowConcept(c: OutflowConceptClass): boolean {
  return c === "planned_payment";
}
