/**
 * Client-sichere Typen, Konstanten und reine Hilfsfunktionen für Vendor-Payment-Reporting.
 * Server-Code bleibt in vendor-payment-run-reporting.ts.
 */

import type { VendorPaymentRunGovernanceRowInfo } from "./vendor-payment-governance-service";
import type { ReconciliationClosureStatus } from "./vendor-payment-run-reconciliation-closure";
import type { VendorPaymentRunFinalizationStatus } from "./vendor-payment-run-finalization";
import type { VendorPaymentRun } from "./vendor-payment-run-types";

/**
 * VPFO-05: Aging-Buckets (strikt im Code definiert).
 * Referenzlogik: Für finalisierte Runs = finalized_at; sonst = exported_at ?? submitted_at ?? updatedAt.
 * Buckets: 0-2 Tage, 3-7 Tage, 8-30 Tage, >30 Tage.
 */
export const AGING_BUCKETS = ["0-2d", "3-7d", "8-30d", ">30d"] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];

export function computeAgingBucket(referenceDate: string | null): AgingBucket {
  if (!referenceDate) return ">30d";
  const ref = new Date(referenceDate).getTime();
  const now = Date.now();
  const daysMs = 24 * 60 * 60 * 1000;
  const days = (now - ref) / daysMs;
  if (days <= 2) return "0-2d";
  if (days <= 7) return "3-7d";
  if (days <= 30) return "8-30d";
  return ">30d";
}

/** Referenzdatum für Aging: finalized_at > exported_at > submitted_at > updated_at */
export function getAgingReferenceDate(run: {
  finalizedAt?: string | null;
  exportedAt?: string | null;
  submittedAt?: string | null;
  updatedAt: string;
}): string | null {
  return run.finalizedAt ?? run.exportedAt ?? run.submittedAt ?? run.updatedAt ?? null;
}

/** VPCO-03: Gap-Flags – operative Lücken eines Runs. */
export type VendorPaymentRunGapFlags = {
  /** Validiert, aber noch nicht exportiert (kein exportedAt) */
  validatedButNotExported: boolean;
  /** Exportiert, aber noch nicht submitted */
  exportedButNotSubmitted: boolean;
  /** Submitted, ohne Execution-Feedback (keine confirmed/failed/returned) */
  submittedWithoutExecutionFeedback: boolean;
  /** Reconciled/Closed, aber nicht finalisiert */
  reconciledNotFinalized: boolean;
};

/** VPCO-03: Lifecycle-Bucket für Reporting (vereinfacht, ohne Closure-Kontext). */
export const REPORTING_LIFECYCLE_BUCKETS = [
  "draft",
  "validated",
  "exported",
  "submitted",
  "executed",
  "finalized",
  "cancelled",
  "reversed",
] as const;
export type ReportingLifecycleBucket = (typeof REPORTING_LIFECYCLE_BUCKETS)[number];

/** VPCO-03: Finalization-Readiness – ready | blocked | not_ready */
export type FinalizationReadiness = "ready" | "blocked" | "not_ready";

/** VPCO-03: Ops-Indikatoren für Reporting/UI. */
export type VendorPaymentRunOpsIndicators = {
  hasSubmissionGap: boolean;
  hasExecutionGap: boolean;
  hasReconciliationGap: boolean;
  hasFinalizationGap: boolean;
  readyForFinalization: boolean;
  hasOpenExceptions: boolean;
};

export type VendorPaymentRunGapContext = {
  hasExportArtifact?: boolean;
  closureStatus?: string;
  finalizationStatus?: string;
  canFinalize?: boolean;
  exceptionCount?: number;
  hasSubmissionConfirmation?: boolean;
  hasExecutionOutcome?: boolean;
};

/**
 * VPCO-03: Berechnet Gap-Flags für einen Run.
 */
export function getVendorPaymentRunGapFlags(
  run: {
    status: string;
    exportedAt?: string | null;
    submittedAt?: string | null;
    executionStatus: string;
    finalizedAt?: string | null;
  },
  context?: VendorPaymentRunGapContext
): VendorPaymentRunGapFlags {
  const validatedButNotExported = run.status === "validated" && !run.exportedAt;
  const exportedButNotSubmitted =
    (run.status === "validated" || run.status === "exported") &&
    run.executionStatus === "not_submitted" &&
    Boolean(run.exportedAt);
  const executionSubmitted =
    run.executionStatus === "submitted" ||
    run.executionStatus === "partially_executed" ||
    run.executionStatus === "executed";
  const submittedWithoutExecutionFeedback =
    executionSubmitted &&
    context != null &&
    (context.hasExecutionOutcome === false || context.hasSubmissionConfirmation === false);
  const reconciledNotFinalized =
    context != null &&
    (context.closureStatus === "reconciled" || context.closureStatus === "closed_manual") &&
    !run.finalizedAt &&
    executionSubmitted;
  return {
    validatedButNotExported,
    exportedButNotSubmitted,
    submittedWithoutExecutionFeedback,
    reconciledNotFinalized,
  };
}

/**
 * VPCO-03: Lifecycle-Bucket aus Run (+ optionalem Kontext).
 */
export function getVendorPaymentRunLifecycleBucket(
  run: { status: string; executionStatus: string; finalizedAt?: string | null },
  context?: { closureStatus?: string }
): ReportingLifecycleBucket {
  if (run.status === "cancelled") return "cancelled";
  if (run.executionStatus === "reversed") return "reversed";
  if (run.finalizedAt) return "finalized";
  if (run.status === "draft") return "draft";
  if (run.status === "validated") return "validated";
  if (run.executionStatus === "not_submitted") return "exported";
  if (
    run.executionStatus === "submitted" ||
    run.executionStatus === "partially_executed" ||
    run.executionStatus === "executed"
  ) {
    const reconciled =
      context?.closureStatus === "reconciled" ||
      context?.closureStatus === "closed_manual";
    return reconciled ? "executed" : "submitted";
  }
  return "exported";
}

/**
 * VPCO-03: Finalization-Readiness aus Finalization-Status.
 */
export function getVendorPaymentRunFinalizationReadiness(
  finalizationStatus: string,
  canFinalize: boolean
): FinalizationReadiness {
  if (finalizationStatus === "finalized") return "not_ready";
  if (canFinalize) return "ready";
  if (finalizationStatus === "blocked") return "blocked";
  return "not_ready";
}

/**
 * VPCO-03: Ops-Indikatoren für Reporting.
 */
export function getVendorPaymentRunOpsIndicators(
  run: {
    status: string;
    exportedAt?: string | null;
    executionStatus: string;
    finalizedAt?: string | null;
  },
  context: VendorPaymentRunGapContext
): VendorPaymentRunOpsIndicators {
  const flags = getVendorPaymentRunGapFlags(run, context);
  const hasSubmissionGap = flags.exportedButNotSubmitted;
  const hasExecutionGap = flags.submittedWithoutExecutionFeedback;
  const hasReconciliationGap =
    (run.executionStatus === "submitted" ||
      run.executionStatus === "partially_executed" ||
      run.executionStatus === "executed") &&
    context.closureStatus !== "reconciled" &&
    context.closureStatus !== "closed_manual" &&
    !run.finalizedAt;
  const hasFinalizationGap = flags.reconciledNotFinalized;
  const readyForFinalization = context.canFinalize === true;
  const hasOpenExceptions = (context.exceptionCount ?? 0) > 0;
  return {
    hasSubmissionGap,
    hasExecutionGap,
    hasReconciliationGap,
    hasFinalizationGap,
    readyForFinalization,
    hasOpenExceptions,
  };
}

export type VendorPaymentRunReportingRow = {
  run: VendorPaymentRun;
  bankAccountLabel: string;
  closureStatus: ReconciliationClosureStatus;
  closureReasonCodes: string[];
  finalizationStatus: VendorPaymentRunFinalizationStatus;
  agingBucket: AgingBucket;
  exceptionCount: number;
  lifecycleBucket: ReportingLifecycleBucket;
  gapFlags: VendorPaymentRunGapFlags;
  opsIndicators: VendorPaymentRunOpsIndicators;
  finalizationReadiness: FinalizationReadiness;
  executionSummary: {
    pending: number;
    submitted: number;
    executed: number;
    failed: number;
    reversed: number;
    executionStatus: string;
  };
  /** VPGH-06: Governance-Status, falls Run SEPA-Export hat */
  governanceInfo?: VendorPaymentRunGovernanceRowInfo;
};

export type VendorPaymentRunReportingAggregates = {
  totalRuns: number;
  openReconciliation: number;
  exceptionRuns: number;
  manuallyClosedRuns: number;
  reconciledRuns: number;
  submittedRuns: number;
  executedRuns: number;
  failedReturnedItemCount: number;
  /** VPFO-05 */
  finalizedRuns: number;
  readyToFinalizeRuns: number;
  blockedRuns: number;
  overdueNonFinalizedRuns: number;
  /** VPCO-02 */
  validatedButNotExported: number;
  exportedButNotSubmitted: number;
  submittedWithoutExecutionFeedback: number;
  reconciledNotFinalized: number;
  runsWithOpenExceptions: number;
  runsBlockedForFinalization: number;
};

export type VendorPaymentRunGovernanceFilter =
  | "waiting_first_approval"
  | "waiting_second_approval"
  | "approved_not_released"
  | "released_not_submitted"
  | "governance_blocked"
  | "approval_gap"
  | "requires_dual_approval";

/** VPGH-09: Reiner Helper für Testbarkeit – prüft ob eine Reporting-Zeile den Governance-Filter matcht. */
export function rowMatchesGovernanceFilter(
  row: { governanceInfo?: VendorPaymentRunGovernanceRowInfo },
  filter: VendorPaymentRunGovernanceFilter
): boolean {
  const gov = row.governanceInfo;
  if (filter === "waiting_first_approval") return gov?.governanceStatus === "waiting_first_approval";
  if (filter === "waiting_second_approval") return gov?.governanceStatus === "waiting_second_approval";
  if (filter === "approved_not_released") return gov?.governanceStatus === "approved_not_released";
  if (filter === "released_not_submitted") return gov?.governanceStatus === "released_not_submitted";
  if (filter === "governance_blocked") return (gov?.blockerHint?.length ?? 0) > 0;
  if (filter === "approval_gap")
    return (
      gov?.governanceStatus === "waiting_first_approval" ||
      gov?.governanceStatus === "waiting_second_approval" ||
      gov?.governanceStatus === "approved_not_released"
    );
  if (filter === "requires_dual_approval") return gov?.requiresDualApproval === true;
  return true;
}

export type VendorPaymentRunReportingFilters = {
  lifecycleStatus?: string;
  lifecycleBucket?: ReportingLifecycleBucket;
  closureStatus?: ReconciliationClosureStatus;
  finalizationStatus?: VendorPaymentRunFinalizationStatus;
  agingBucket?: AgingBucket;
  hasOpenExceptions?: boolean;
  readyForFinalization?: boolean;
  submissionGap?: boolean;
  executionGap?: boolean;
  reconciliationGap?: boolean;
  bankAccountId?: string;
  exportProfileCode?: string;
  dateFrom?: string;
  dateTo?: string;
  onlyOpenExceptions?: boolean;
  /** VPGH-06 */
  governanceStatus?: VendorPaymentRunGovernanceFilter;
  approvalGap?: boolean;
};
