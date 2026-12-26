/**
 * VPFO-01: Finalization State Model für Vendor Payment Runs.
 * Ableitung ausschließlich aus Lifecycle-/Execution-/Reconciliation-/Closure-Daten.
 * Keine redundante Schattenlogik in UI-Komponenten.
 */

import type { ReconciliationClosureStatus } from "./vendor-payment-run-reconciliation-closure";
import type { VendorPaymentRunExecutionStatus, VendorPaymentRunItemExecutionStatus } from "./vendor-payment-run-types";

/** VPFO-01: Erlaubte Finalization-Status. */
export const VENDOR_PAYMENT_RUN_FINALIZATION_STATUSES = [
  "not_ready",
  "ready_to_finalize",
  "finalized",
  "blocked",
] as const;
export type VendorPaymentRunFinalizationStatus =
  (typeof VENDOR_PAYMENT_RUN_FINALIZATION_STATUSES)[number];

/** VPFO-01: Feste Reason-Codes. */
export const VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES = {
  open_execution_items: "open_execution_items",
  unreconciled_exceptions: "unreconciled_exceptions",
  closure_not_resolved: "closure_not_resolved",
  missing_submission_reference: "missing_submission_reference",
  run_cancelled_not_finalizable: "run_cancelled_not_finalizable",
  run_reversed_not_finalizable: "run_reversed_not_finalizable",
} as const;
export type VendorPaymentRunFinalizationReasonCode =
  (typeof VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES)[keyof typeof VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES];

export type VendorPaymentRunFinalizationInput = {
  run: {
    status: string;
    executionStatus: VendorPaymentRunExecutionStatus;
    /** Wenn gesetzt: Run wurde finalisiert. */
    finalizedAt?: string | null;
    submissionReference?: string | null;
  };
  items: Array<{
    itemStatus: string;
    executionStatus: VendorPaymentRunItemExecutionStatus;
  }>;
  /** Closure-Status aus computeVendorPaymentRunReconciliationClosure. */
  closureStatus: ReconciliationClosureStatus;
  /** True wenn Blocker-Ausnahmen vorhanden. */
  hasBlockerExceptions: boolean;
  /** Anzahl unreconciled Items (aus ReconciliationSummary). */
  unreconciledCount?: number;
};

export type VendorPaymentRunFinalizationResult = {
  status: VendorPaymentRunFinalizationStatus;
  reasons: VendorPaymentRunFinalizationReasonCode[];
  counts: {
    blockerExceptions: number;
    unreconciledItems: number;
    openExecutionItems: number;
  };
  canFinalize: boolean;
  canReopenOperationally: boolean;
};

/**
 * VPFO-01: Zentrale Funktion – berechnet Finalization-Status aus Input.
 * Kein finalisiert (im Sinne von canFinalize), solange blocker exceptions oder
 * unreconciled/aktive Themen bestehen.
 */
export function computeVendorPaymentRunFinalization(
  input: VendorPaymentRunFinalizationInput
): VendorPaymentRunFinalizationResult {
  const { run, items, closureStatus, hasBlockerExceptions, unreconciledCount = 0 } = input;
  const reasons: VendorPaymentRunFinalizationReasonCode[] = [];
  const includedItems = items.filter(
    (i) => i.itemStatus === "included" || i.itemStatus === "exported"
  );

  const openExecutionItems = includedItems.filter(
    (i) =>
      i.executionStatus === "pending" || i.executionStatus === "submitted"
  ).length;

  const counts = {
    blockerExceptions: hasBlockerExceptions ? 1 : 0,
    unreconciledItems: unreconciledCount,
    openExecutionItems,
  };

  // finalized: explizit finalisiert (finalized_at gesetzt)
  if (run.finalizedAt) {
    return {
      status: "finalized",
      reasons: [],
      counts,
      canFinalize: false,
      canReopenOperationally: true,
    };
  }

  // blocked: cancelled oder reversed sind nicht finalisierbar
  if (run.status === "cancelled") {
    reasons.push(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.run_cancelled_not_finalizable);
    return {
      status: "blocked",
      reasons,
      counts,
      canFinalize: false,
      canReopenOperationally: false,
    };
  }
  if (run.executionStatus === "reversed") {
    reasons.push(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.run_reversed_not_finalizable);
    return {
      status: "blocked",
      reasons,
      counts,
      canFinalize: false,
      canReopenOperationally: false,
    };
  }

  // not_ready: Run noch im Draft – vor Closure-Checks, da Draft per se nicht finalisierbar
  if (run.status === "draft") {
    return {
      status: "not_ready",
      reasons: [],
      counts,
      canFinalize: false,
      canReopenOperationally: false,
    };
  }

  // blocked: Blocker-Ausnahmen oder unreconciled
  if (hasBlockerExceptions) {
    reasons.push(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.unreconciled_exceptions);
    return {
      status: "blocked",
      reasons,
      counts,
      canFinalize: false,
      canReopenOperationally: false,
    };
  }
  if (closureStatus === "exception" || closureStatus === "open" || closureStatus === "partially_reconciled") {
    reasons.push(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.closure_not_resolved);
    return {
      status: "blocked",
      reasons,
      counts,
      canFinalize: false,
      canReopenOperationally: false,
    };
  }

  // submitted/executed ohne submission_reference
  const executionSubmitted =
    run.executionStatus === "submitted" ||
    run.executionStatus === "partially_executed" ||
    run.executionStatus === "executed";
  if (executionSubmitted && !run.submissionReference?.trim()) {
    reasons.push(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.missing_submission_reference);
    return {
      status: "blocked",
      reasons,
      counts,
      canFinalize: false,
      canReopenOperationally: false,
    };
  }

  // offene Execution-Items (pending/submitted)
  if (openExecutionItems > 0) {
    reasons.push(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.open_execution_items);
    return {
      status: "blocked",
      reasons,
      counts,
      canFinalize: false,
      canReopenOperationally: false,
    };
  }

  // not_ready: Run nicht validiert/exportiert
  if (run.status !== "validated" && run.status !== "exported") {
    return {
      status: "not_ready",
      reasons: [],
      counts,
      canFinalize: false,
      canReopenOperationally: false,
    };
  }

  // ready_to_finalize: reconciled oder closed_manual, keine Blocker
  if (closureStatus === "reconciled" || closureStatus === "closed_manual") {
    return {
      status: "ready_to_finalize",
      reasons: [],
      counts,
      canFinalize: true,
      canReopenOperationally: false,
    };
  }

  return {
    status: "not_ready",
    reasons: [],
    counts,
    canFinalize: false,
    canReopenOperationally: false,
  };
}
