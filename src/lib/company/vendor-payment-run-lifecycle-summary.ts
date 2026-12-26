/**
 * VPCO-01: Zentrales Lifecycle-Summary-Modul für Vendor Payment Runs.
 *
 * Prioritätsreihenfolge (fachlich dokumentiert):
 * 1. Cancelled/Reversed: Run ist terminal nicht nutzbar für operative Schritte.
 * 2. Finalized: Run ist abgeschlossen; nur Reopen möglich, keine weiteren Änderungen.
 * 3. Draft: Run ist bearbeitbar (Items, Konfig); noch nicht exportfähig.
 * 4. Validated/Exported: Je nach Export-Artefakt und Execution-Status folgen Submission, Execution, Reconciliation, Finalization.
 * 5. Execution-Lock: submitted|partially_executed|executed|failed|reversed blockiert Item-Komposition.
 * 6. Closure/Exceptions blockieren Finalization bis resolved.
 *
 * Keine DB-Zugriffe in diesem Modul. Alles rein aus Run + Kontext ableitbar.
 */

import type { VendorPaymentRun } from "./vendor-payment-run-types";
import type { ReconciliationClosureStatus } from "./vendor-payment-run-reconciliation-closure";
import type { VendorPaymentRunFinalizationStatus } from "./vendor-payment-run-finalization";
import {
  isVendorPaymentRunExecutionLocked,
  canSubmitVendorPaymentRun,
  type SepaGovernanceForExecutionSubmit,
  canMarkVendorPaymentRunExecuted,
  canReverseVendorPaymentRun,
} from "./vendor-payment-run-execution-lifecycle";
import type { VendorPaymentRunExecutionStatus, VendorPaymentRunItemExecutionStatus } from "./vendor-payment-run-types";

export type VendorPaymentRunLifecycleContext = {
  /** Mindestens ein Export-Artefakt (internal_json oder pain.001) vorhanden */
  hasExportArtifact: boolean;
  /** SEPA pain.001 approved (für manuelle Submission relevant) */
  hasApprovedSepaExport?: boolean;
  /** Items des Runs (für Execution-/Reconciliation-Checks) */
  items: Array<{ itemStatus: string; executionStatus: VendorPaymentRunItemExecutionStatus }>;
  /** Closure-Status aus computeVendorPaymentRunReconciliationClosure */
  closureStatus: ReconciliationClosureStatus;
  /** Finalization-Status aus computeVendorPaymentRunFinalization */
  finalizationStatus: VendorPaymentRunFinalizationStatus;
  /** canFinalize aus Finalization-Result */
  canFinalize: boolean;
  /** Anzahl offener Exceptions (blocker) */
  exceptionCount?: number;
  /** Hat Blocker-Exceptions (blockiert Finalization/Manual-Close) */
  hasBlockerExceptions?: boolean;
  /** VPG1-01: Letzter SEPA-Export — für Execution-Submit-Gate (null = kein SEPA-Artefakt) */
  sepaGovernanceForExecution?: SepaGovernanceForExecutionSubmit | null;
};

export type VendorPaymentRunLifecycleSummary = {
  /** Zusammenfassender Lifecycle-Bucket für Reporting */
  lifecycleBucket: LifecycleBucket;
  /** Run ist noch bearbeitbar (Items/Konfig änderbar) */
  isMutable: boolean;
  /** Kann submitted werden */
  canBeSubmitted: boolean;
  /** Kann als executed markiert werden */
  canBeExecuted: boolean;
  /** Kann reconcilied werden (Feedback erfassen) */
  canBeReconciled: boolean;
  /** Kann finalisiert werden */
  canBeFinalized: boolean;
  /** Run ist finalisiert */
  isFinalized: boolean;
  /** Run ist execution-locked */
  isExecutionLocked: boolean;
  /** Kann reversed werden */
  canBeReversed: boolean;
};

/** VPCO-01: Lebenszyklus-Buckets – Priorität von oben nach unten */
export const LIFECYCLE_BUCKETS = [
  "draft",
  "validated",
  "exported",
  "submitted",
  "executed",
  "reconciled",
  "finalized",
  "cancelled",
  "reversed",
] as const;
export type LifecycleBucket = (typeof LIFECYCLE_BUCKETS)[number];

/**
 * VPCO-01: Berechnet den Gesamt-Lifecycle-Status eines Runs.
 * Nutzt bestehende Closure-/Finalization-/Execution-Logik.
 */
export function getVendorPaymentRunLifecycleSummary(
  run: Pick<
    VendorPaymentRun,
    | "status"
    | "executionStatus"
    | "finalizedAt"
    | "exportedAt"
    | "submittedAt"
    | "bankSubmissionStatus"
    | "submissionReference"
  >,
  context: VendorPaymentRunLifecycleContext
): VendorPaymentRunLifecycleSummary {
  const isFinalized = Boolean(run.finalizedAt);
  const isExecutionLocked = isVendorPaymentRunExecutionLocked(run);
  const canBeSubmitted = canSubmitVendorPaymentRun(
    run,
    context.hasExportArtifact,
    context.sepaGovernanceForExecution
  );
  const canBeExecuted = canMarkVendorPaymentRunExecuted(run, context.items);
  const canBeReversed = canReverseVendorPaymentRun(run);

  const lifecycleBucket = deriveLifecycleBucket(run, context);

  const isMutable =
    run.status === "draft" || (run.status === "validated" && !isExecutionLocked);

  const canBeReconciled =
    (run.executionStatus === "submitted" ||
      run.executionStatus === "partially_executed" ||
      run.executionStatus === "executed") &&
    !isFinalized;

  return {
    lifecycleBucket,
    isMutable,
    canBeSubmitted,
    canBeExecuted,
    canBeReconciled,
    canBeFinalized: context.canFinalize,
    isFinalized,
    isExecutionLocked,
    canBeReversed,
  };
}

function deriveLifecycleBucket(
  run: Pick<
    VendorPaymentRun,
    "status" | "executionStatus" | "finalizedAt" | "exportedAt" | "submittedAt"
  >,
  context: VendorPaymentRunLifecycleContext
): LifecycleBucket {
  if (run.status === "cancelled") return "cancelled";
  if (run.executionStatus === "reversed") return "reversed";
  if (run.finalizedAt) return "finalized";
  if (run.status === "draft") return "draft";
  if (run.status === "validated" && !run.exportedAt) return "validated";
  if (run.status === "exported" && run.executionStatus === "not_submitted")
    return "exported";
  if (
    run.executionStatus === "submitted" ||
    run.executionStatus === "partially_executed"
  ) {
    const closureReady =
      context.closureStatus === "reconciled" ||
      context.closureStatus === "closed_manual";
    return closureReady ? "reconciled" : "submitted";
  }
  if (run.executionStatus === "executed") {
    const closureReady =
      context.closureStatus === "reconciled" ||
      context.closureStatus === "closed_manual";
    return closureReady ? "reconciled" : "executed";
  }
  if (run.status === "exported") return "exported";
  return "validated";
}

/**
 * VPCO-01: Run ist noch änderbar (Items, Konfig).
 */
export function isVendorPaymentRunMutable(
  run: Pick<VendorPaymentRun, "status">,
  isExecutionLocked: boolean
): boolean {
  if (run.status === "cancelled") return false;
  if (run.status === "draft") return true;
  if (run.status === "validated" && !isExecutionLocked) return true;
  return false;
}

/**
 * VPCO-01: Kann submitted werden (validated/exported, Export-Artefakt, not_submitted).
 */
export function canVendorPaymentRunBeSubmitted(
  run: Pick<VendorPaymentRun, "status" | "executionStatus">,
  hasExportArtifact: boolean,
  sepaGovernanceForExecution?: SepaGovernanceForExecutionSubmit | null
): boolean {
  return canSubmitVendorPaymentRun(run, hasExportArtifact, sepaGovernanceForExecution);
}

/**
 * VPCO-01: Kann als executed markiert werden.
 */
export function canVendorPaymentRunBeExecuted(
  run: Pick<VendorPaymentRun, "executionStatus">,
  items: Array<{ itemStatus: string; executionStatus: VendorPaymentRunItemExecutionStatus }>
): boolean {
  return canMarkVendorPaymentRunExecuted(run, items);
}

/**
 * VPCO-01: Kann reconcilied werden (Submission/Execution vorhanden, nicht finalisiert).
 */
export function canVendorPaymentRunBeReconciled(
  run: Pick<VendorPaymentRun, "executionStatus" | "finalizedAt">
): boolean {
  if (run.finalizedAt) return false;
  return (
    run.executionStatus === "submitted" ||
    run.executionStatus === "partially_executed" ||
    run.executionStatus === "executed"
  );
}

/**
 * VPCO-01: Kann finalisiert werden.
 */
export function canVendorPaymentRunBeFinalized(
  canFinalizeFromContext: boolean
): boolean {
  return canFinalizeFromContext;
}
