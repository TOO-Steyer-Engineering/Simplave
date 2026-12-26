/**
 * VPCR-01: Reconciliation Closure State Model.
 * Zentrale Ableitungslogik für den Abschlussstatus von Vendor Payment Runs.
 * Read-time computed; keine neue DB-Spalte erforderlich, solange UI/Queries es sauber nutzen können.
 *
 * Priorität (explizit dokumentiert):
 * exception > partially_reconciled > reconciled > closed_manual > open
 *
 * closed_manual greift nur per explizitem Flag; darf exception nicht verstecken.
 */

import type { ReconciliationRunSummary } from "./vendor-payment-run-reconciliation-types";
import type {
  VendorPaymentRunExecutionStatus,
  VendorPaymentRunItemExecutionStatus,
} from "./vendor-payment-run-types";

/** VPCR-01: Erlaubte reconciliation_closure_status Werte. */
export const RECONCILIATION_CLOSURE_STATUSES = [
  "open",
  "partially_reconciled",
  "reconciled",
  "exception",
  "closed_manual",
] as const;
export type ReconciliationClosureStatus = (typeof RECONCILIATION_CLOSURE_STATUSES)[number];

/** VPCR-01: Standardisierte reason codes – keine freien Strings als Kernlogik. */
export const RECONCILIATION_CLOSURE_REASON_CODES = {
  unreconciled_items: "unreconciled_items",
  returned_items_present: "returned_items_present",
  failed_items_present: "failed_items_present",
  unmatched_feedback_present: "unmatched_feedback_present",
  missing_submission_confirmation: "missing_submission_confirmation",
  partial_execution_mismatch: "partial_execution_mismatch",
  manually_closed: "manually_closed",
} as const;
export type ReconciliationClosureReasonCode =
  (typeof RECONCILIATION_CLOSURE_REASON_CODES)[keyof typeof RECONCILIATION_CLOSURE_REASON_CODES];

export type VendorPaymentRunReconciliationClosureInput = {
  run: {
    status: string;
    executionStatus: VendorPaymentRunExecutionStatus;
    /** Wenn gesetzt: Run wurde manuell abgeschlossen (closed_manual). */
    manualClosedAt?: string | null;
    manualClosedBy?: string | null;
    manualCloseResolutionNote?: string | null;
  };
  items: Array<{
    itemStatus: string;
    executionStatus: VendorPaymentRunItemExecutionStatus;
  }>;
  reconciliationSummary: ReconciliationRunSummary;
  /** VPCR-02: Offene Ausnahmen (blocker) blockieren closed_manual. */
  hasBlockerExceptions?: boolean;
  /** VPCR-02: Unmatched feedback (z. B. aus VPBI-Preview). */
  hasUnmatchedFeedback?: boolean;
};

export type VendorPaymentRunReconciliationClosureResult = {
  status: ReconciliationClosureStatus;
  reasonCodes: ReconciliationClosureReasonCode[];
};

/**
 * VPCR-01: Pure function – determines closure status from run, items, reconciliation and exceptions.
 * Priorität: exception > partially_reconciled > reconciled > closed_manual > open.
 */
export function computeVendorPaymentRunReconciliationClosure(
  input: VendorPaymentRunReconciliationClosureInput
): VendorPaymentRunReconciliationClosureResult {
  const { run, items, reconciliationSummary, hasBlockerExceptions, hasUnmatchedFeedback } = input;
  const reasonCodes: ReconciliationClosureReasonCode[] = [];

  // closed_manual: explizit gesetzt (manualClosedAt); darf exception nicht verstecken
  if (run.manualClosedAt) {
    if (hasBlockerExceptions) {
      // exception hat Priorität – closed_manual greift nicht bei blockern
      // Wir leiten weiter ab (exception übergeht closed_manual)
    } else {
      return {
        status: "closed_manual",
        reasonCodes: [RECONCILIATION_CLOSURE_REASON_CODES.manually_closed],
      };
    }
  }

  const s = reconciliationSummary;
  const includedItems = items.filter(
    (i) => i.itemStatus === "included" || i.itemStatus === "exported"
  );

  // exception: returned, failed, unmatched feedback, missing confirmation, partial mismatch
  if (s.returnedCount > 0) {
    reasonCodes.push(RECONCILIATION_CLOSURE_REASON_CODES.returned_items_present);
  }
  if (s.failedCount > 0) {
    reasonCodes.push(RECONCILIATION_CLOSURE_REASON_CODES.failed_items_present);
  }
  if (hasUnmatchedFeedback) {
    reasonCodes.push(RECONCILIATION_CLOSURE_REASON_CODES.unmatched_feedback_present);
  }
  if (
    (run.executionStatus === "submitted" || run.executionStatus === "partially_executed" || run.executionStatus === "executed") &&
    !s.hasSubmissionConfirmation
  ) {
    reasonCodes.push(RECONCILIATION_CLOSURE_REASON_CODES.missing_submission_confirmation);
  }
  const hasPartiallyExecuted = run.executionStatus === "partially_executed";
  if (hasPartiallyExecuted && s.unreconciledCount > 0) {
    reasonCodes.push(RECONCILIATION_CLOSURE_REASON_CODES.partial_execution_mismatch);
  }

  const hasAnyExceptionIndicator =
    s.returnedCount > 0 ||
    s.failedCount > 0 ||
    hasUnmatchedFeedback === true ||
    (hasBlockerExceptions === true) ||
    reasonCodes.includes(RECONCILIATION_CLOSURE_REASON_CODES.missing_submission_confirmation) ||
    reasonCodes.includes(RECONCILIATION_CLOSURE_REASON_CODES.partial_execution_mismatch);

  if (hasAnyExceptionIndicator) {
    return {
      status: "exception",
      reasonCodes: reasonCodes.length > 0 ? reasonCodes : [RECONCILIATION_CLOSURE_REASON_CODES.unreconciled_items],
    };
  }

  // partially_reconciled: einige reconciled, einige unreconciled
  const hasReconciledItems = s.items.some(
    (it) => it.lastOutcome !== "unreconciled" && it.lastOutcome !== undefined
  );
  if (s.unreconciledCount > 0 && hasReconciledItems) {
    reasonCodes.push(RECONCILIATION_CLOSURE_REASON_CODES.unreconciled_items);
    return {
      status: "partially_reconciled",
      reasonCodes,
    };
  }

  // reconciled: alle included items reconciled, keine exceptions
  if (includedItems.length === 0) {
    return { status: "open", reasonCodes: [] };
  }
  if (s.unreconciledCount === 0 && includedItems.length > 0) {
    return { status: "reconciled", reasonCodes: [] };
  }

  // open: unreconciled, keine anderen Ausnahmen
  if (s.unreconciledCount > 0) {
    reasonCodes.push(RECONCILIATION_CLOSURE_REASON_CODES.unreconciled_items);
  }
  return {
    status: "open",
    reasonCodes,
  };
}
