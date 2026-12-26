/**
 * VPEL-02: Execution lifecycle helpers and rules.
 * Strict guards, no free-text. Keeps execution separate from business status.
 */

import type {
  VendorPaymentRun,
  VendorPaymentRunItem,
  VendorPaymentRunExecutionStatus,
  VendorPaymentRunItemExecutionStatus,
} from "./vendor-payment-run-types";

/** VPEL-02: Execution-statuses that lock item composition (immutable). */
const EXECUTION_LOCKED_STATUSES: readonly VendorPaymentRunExecutionStatus[] = [
  "submitted",
  "partially_executed",
  "executed",
  "failed",
  "reversed",
];

/** VPEL-02: Run is execution-locked when status is one of the locked set. */
export function isVendorPaymentRunExecutionLocked(
  run: { executionStatus: VendorPaymentRunExecutionStatus }
): boolean {
  return (EXECUTION_LOCKED_STATUSES as readonly string[]).includes(run.executionStatus);
}

/**
 * VPG1-01: Wenn ein SEPA-pain.001-Export existiert, blockiert Execution-Submit bis approved + released.
 * Kein zweites Statusmodell — nur Ableitung aus Export-Zeile.
 */
export type SepaGovernanceForExecutionSubmit = {
  approvalStatus: string;
  isReleased: boolean;
};

export function isSepaGovernanceSatisfiedForExecutionSubmit(
  sepa: SepaGovernanceForExecutionSubmit | null | undefined
): boolean {
  if (sepa == null) return true;
  if (sepa.approvalStatus === "rejected") return false;
  return sepa.approvalStatus === "approved" && sepa.isReleased === true;
}

/** VPEL-02: Can submit when run is validated or exported, and at least one export artifact exists. */
export function canSubmitVendorPaymentRun(
  run: { status: string; executionStatus: VendorPaymentRunExecutionStatus },
  hasExportArtifact: boolean,
  sepaExportGovernance?: SepaGovernanceForExecutionSubmit | null
): boolean {
  if (run.executionStatus !== "not_submitted") return false;
  if (run.status !== "validated" && run.status !== "exported") return false;
  if (!hasExportArtifact) return false;
  return isSepaGovernanceSatisfiedForExecutionSubmit(sepaExportGovernance);
}

/** VPEL-02: Can mark run executed when all included items are executed. */
export function canMarkVendorPaymentRunExecuted(
  run: { executionStatus: VendorPaymentRunExecutionStatus },
  items: Array<{ itemStatus: string; executionStatus: VendorPaymentRunItemExecutionStatus }>
): boolean {
  if (run.executionStatus !== "submitted" && run.executionStatus !== "partially_executed") return false;
  const included = items.filter(
    (i) => i.itemStatus === "included" || i.itemStatus === "exported"
  );
  if (included.length === 0) return false;
  return included.every((i) => i.executionStatus === "executed");
}

/** VPEL-02: Can mark run failed when at least one item failed and none pending. */
export function canMarkVendorPaymentRunFailed(
  run: { executionStatus: VendorPaymentRunExecutionStatus },
  items: Array<{ itemStatus: string; executionStatus: VendorPaymentRunItemExecutionStatus }>
): boolean {
  if (run.executionStatus !== "submitted" && run.executionStatus !== "partially_executed") return false;
  const included = items.filter(
    (i) => i.itemStatus === "included" || i.itemStatus === "exported"
  );
  const hasFailed = included.some((i) => i.executionStatus === "failed");
  const allDone = included.every(
    (i) =>
      i.executionStatus === "executed" ||
      i.executionStatus === "failed" ||
      i.executionStatus === "reversed"
  );
  return hasFailed && allDone;
}

/** VPEL-02: Can reverse when run is in a reversible state. */
export function canReverseVendorPaymentRun(
  run: { executionStatus: VendorPaymentRunExecutionStatus }
): boolean {
  return [
    "submitted",
    "partially_executed",
    "executed",
    "failed",
  ].includes(run.executionStatus);
}

/** VPEL-02: Derive run execution_status from item execution_statuses. */
export function deriveVendorPaymentRunExecutionSummary(
  items: Array<{ itemStatus: string; executionStatus: VendorPaymentRunItemExecutionStatus }>
): {
  executionStatus: VendorPaymentRunExecutionStatus;
  pending: number;
  submitted: number;
  executed: number;
  failed: number;
  reversed: number;
} {
  const included = items.filter(
    (i) => i.itemStatus === "included" || i.itemStatus === "exported"
  );
  const counts = {
    pending: 0,
    submitted: 0,
    executed: 0,
    failed: 0,
    reversed: 0,
  };
  for (const i of included) {
    if (i.executionStatus in counts) {
      (counts as Record<string, number>)[i.executionStatus]++;
    }
  }
  let executionStatus: VendorPaymentRunExecutionStatus = "not_submitted";
  const total = included.length;
  if (total === 0) {
    executionStatus = "not_submitted";
  } else if (counts.executed === total) {
    executionStatus = "executed";
  } else if (counts.failed === total) {
    executionStatus = "failed";
  } else if (counts.reversed === total) {
    executionStatus = "reversed";
  } else if (counts.executed > 0 || counts.failed > 0 || counts.reversed > 0) {
    executionStatus = "partially_executed";
  }
  return {
    executionStatus,
    ...counts,
  };
}

/** VPEL-02: Error keys for execution lifecycle. */
export const VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS = {
  runNotValidatedOrExported: "runNotValidatedOrExported",
  noExportArtifact: "noExportArtifact",
  alreadySubmitted: "alreadySubmitted",
  itemCompositionLocked: "itemCompositionLocked",
  itemNotFound: "itemNotFound",
  runNotSubmitted: "runNotSubmitted",
  notAllItemsExecuted: "notAllItemsExecuted",
  reversalReasonRequired: "reversalReasonRequired",
  failureReasonRequired: "failureReasonRequired",
  runNotReversible: "runNotReversible",
  /** VPG1-01: SEPA vorhanden, aber Freigabe/Release für Execution-Submit nicht erfüllt */
  executionSubmitGovernanceBlocked: "executionSubmitGovernanceBlocked",
} as const;
