/**
 * Cash-Flow-Foundation — Zeitanker und Domänengrenzen für spätere Cash-In-vs-Cash-Out-Module.
 * Kein Dashboard; nur Konstanten, Typen und rein prüfbare Hilfen.
 * Siehe docs/finance/CASH_FLOW_FOUNDATION.md
 */

import {
  type OutflowConceptClass,
  classifyVendorPaymentRunItemOutflow,
  primaryConceptForSourceDomain,
} from "./ap-outflow-rules";

/** Zahlungseingang (Steering): public.finance_payments.paid_at */
export const CASH_IN_STEERING_TIME_FIELD = "paid_at" as const;

/** Ausgeführter Lieferanten-Lauf: public.vendor_payment_run_items.executed_at */
export const CASH_OUT_EXECUTED_TIME_FIELD = "executed_at" as const;

/**
 * Geplanter Lauf (pending/submitted): Fenster bezieht sich auf
 * `vendor_payment_run_items.created_at` (Erstellung der Zeile), nicht auf Ausführung.
 */
export const CASH_OUT_PLANNED_PROCESS_WINDOW_TIME_FIELD = "created_at" as const;

/** Erfasste Ausgaben: finance.expense_receipts.expense_date */
export const EXPENSE_RECORDED_TIME_FIELD = "expense_date" as const;

export type CashFlowFoundationTimeField =
  | typeof CASH_IN_STEERING_TIME_FIELD
  | typeof CASH_OUT_EXECUTED_TIME_FIELD
  | typeof CASH_OUT_PLANNED_PROCESS_WINDOW_TIME_FIELD
  | typeof EXPENSE_RECORDED_TIME_FIELD;

/** expense_receipts ist niemals dasselbe Konzept wie ausgeführter Vendor-Cash-Out. */
export function expenseEvidenceIsNotExecutedVendorCashOut(): boolean {
  const expense = primaryConceptForSourceDomain("expense_receipts");
  const executed = classifyVendorPaymentRunItemOutflow("executed");
  return expense !== executed;
}

/** expense_evidence und executed_payment dürfen nicht als dasselbe KPI-Konzept behandelt werden. */
export function isForbiddenConceptPairing(a: OutflowConceptClass, b: OutflowConceptClass): boolean {
  return (
    (a === "expense_evidence" && b === "executed_payment") ||
    (b === "expense_evidence" && a === "executed_payment")
  );
}

/** payment_confirmations vs expense_receipts — unterschiedliche primäre Konzepte. */
export function paymentConfirmationIsNotExpenseEvidenceDomain(): boolean {
  return (
    primaryConceptForSourceDomain("payment_confirmations") !==
    primaryConceptForSourceDomain("expense_receipts")
  );
}

/**
 * Outflow-Zeitreihe (Foundation, kein Loader): `finance-outflow-time-series-foundation.ts`
 * — Metrik-Tiers (`classifyOutflowTimeSeriesMetric`), Achsen/Granularität (`evaluateOutflowSeriesAxisGranularityPolicy`),
 * Scope-Claim (`evaluateOutflowSeriesScopeCompletenessClaim`), MC-Guards, Verdichtungsverbote.
 */
/**
 * Expected/Forecast-Nuance (kein UI): `finance-expected-forecast-foundation.ts`
 * — Foundation-Tiers, Zeitachsen pro Kontrakt (`expectationTimeAxisForContract`), Terminology-Guards, MC/Scope.
 */
