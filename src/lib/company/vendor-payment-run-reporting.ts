export * from "./vendor-payment-run-reporting-shared";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getGovernanceStatusForRuns } from "./vendor-payment-governance-service";
import { getReconciliationRunSummary } from "./vendor-payment-run-reconciliation";
import { computeVendorPaymentRunReconciliationClosure } from "./vendor-payment-run-reconciliation-closure";
import { computeVendorPaymentRunFinalization } from "./vendor-payment-run-finalization";
import { loadVendorPaymentRunExceptions } from "./vendor-payment-run-exceptions";
import { listVendorPaymentRuns, getVendorPaymentRunItems } from "./vendor-payment-run-service";
import { deriveVendorPaymentRunExecutionSummary } from "./vendor-payment-run-execution-lifecycle";
import {
  computeAgingBucket,
  getAgingReferenceDate,
  getVendorPaymentRunFinalizationReadiness,
  getVendorPaymentRunGapFlags,
  getVendorPaymentRunLifecycleBucket,
  getVendorPaymentRunOpsIndicators,
  rowMatchesGovernanceFilter,
  type VendorPaymentRunGapContext,
  type VendorPaymentRunReportingAggregates,
  type VendorPaymentRunReportingFilters,
  type VendorPaymentRunReportingRow,
} from "./vendor-payment-run-reporting-shared";

export async function getVendorPaymentRunReportingData(
  supabase: SupabaseClient,
  tenantId: string,
  filters?: VendorPaymentRunReportingFilters
): Promise<{
  aggregates: VendorPaymentRunReportingAggregates;
  rows: VendorPaymentRunReportingRow[];
}> {
  const runs = await listVendorPaymentRuns(supabase, tenantId);
  let filtered = runs.filter((r) => r.status !== "cancelled");

  if (filters?.bankAccountId) {
    filtered = filtered.filter((r) => r.bankAccountId === filters.bankAccountId);
  }
  if (filters?.exportProfileCode) {
    filtered = filtered.filter((r) => r.exportProfileCode === filters.exportProfileCode);
  }
  if (filters?.dateFrom) {
    filtered = filtered.filter((r) => r.updatedAt >= filters!.dateFrom!);
  }
  if (filters?.dateTo) {
    filtered = filtered.filter((r) => r.updatedAt <= filters!.dateTo!);
  }

  const bankAccountIds = [...new Set(filtered.map((r) => r.bankAccountId))];
  const { getCompanyBankAccountById } = await import("./company-banking");
  const bankLabels: Record<string, string> = {};
  for (const id of bankAccountIds) {
    const acc = await getCompanyBankAccountById(supabase, tenantId, id);
    bankLabels[id] = acc?.accountLabel ?? `…${id.slice(-8)}`;
  }

  const rows: VendorPaymentRunReportingRow[] = [];
  let failedReturnedItemCount = 0;
  const runsForGovernance: Array<{
    id: string;
    bankAccountId: string;
    exportProfileCode: string | null;
    bankSubmissionStatus?: string;
  }> = [];

  for (const run of filtered) {
    const items = await getVendorPaymentRunItems(supabase, tenantId, run.id);
    const reconciliationSummary = await getReconciliationRunSummary(
      supabase,
      tenantId,
      run.id,
      items.map((i) => i.id)
    );
    const exceptions = await loadVendorPaymentRunExceptions(
      supabase,
      tenantId,
      run.id,
      run,
      items,
      reconciliationSummary
    );

    if (filters?.onlyOpenExceptions) {
      if (exceptions.filter((e) => e.severity === "blocker").length === 0) continue;
    }

    const closureResult = computeVendorPaymentRunReconciliationClosure({
      run: {
        status: run.status,
        executionStatus: run.executionStatus,
        manualClosedAt: run.manualClosedAt,
        manualClosedBy: run.manualClosedBy,
        manualCloseResolutionNote: run.manualCloseResolutionNote,
      },
      items,
      reconciliationSummary,
      hasBlockerExceptions: exceptions.some((e) => e.severity === "blocker"),
      hasUnmatchedFeedback: false,
    });

    if (filters?.closureStatus && closureResult.status !== filters.closureStatus) {
      continue;
    }

    const finalizationResult = computeVendorPaymentRunFinalization({
      run: {
        status: run.status,
        executionStatus: run.executionStatus,
        finalizedAt: run.finalizedAt,
        submissionReference: run.submissionReference,
      },
      items,
      closureStatus: closureResult.status,
      hasBlockerExceptions: exceptions.some((e) => e.severity === "blocker"),
      unreconciledCount: reconciliationSummary.unreconciledCount,
    });

    if (filters?.finalizationStatus && finalizationResult.status !== filters.finalizationStatus) {
      continue;
    }

    const agingRefDate = getAgingReferenceDate(run);
    const agingBucket = computeAgingBucket(agingRefDate);
    if (filters?.agingBucket && agingBucket !== filters.agingBucket) {
      continue;
    }

    const execSummary = deriveVendorPaymentRunExecutionSummary(items);
    if (filters?.lifecycleStatus) {
      if (filters.lifecycleStatus === "submitted" && run.executionStatus !== "submitted" && run.executionStatus !== "partially_executed") continue;
      if (filters.lifecycleStatus === "executed" && run.executionStatus !== "executed") continue;
      if (filters.lifecycleStatus === "not_submitted" && run.executionStatus !== "not_submitted") continue;
    }

    const hasExecutionOutcome =
      reconciliationSummary.confirmedCount > 0 ||
      reconciliationSummary.failedCount > 0 ||
      reconciliationSummary.returnedCount > 0;

    const gapContext: VendorPaymentRunGapContext = {
      closureStatus: closureResult.status,
      finalizationStatus: finalizationResult.status,
      canFinalize: finalizationResult.canFinalize,
      exceptionCount: exceptions.length,
      hasSubmissionConfirmation: reconciliationSummary.hasSubmissionConfirmation,
      hasExecutionOutcome,
    };

    const gapFlags = getVendorPaymentRunGapFlags(run, gapContext);
    const lifecycleBucket = getVendorPaymentRunLifecycleBucket(run, {
      closureStatus: closureResult.status,
    });
    const finalizationReadiness = getVendorPaymentRunFinalizationReadiness(
      finalizationResult.status,
      finalizationResult.canFinalize
    );
    const opsIndicators = getVendorPaymentRunOpsIndicators(run, gapContext);

    if (filters?.lifecycleBucket && lifecycleBucket !== filters.lifecycleBucket) continue;
    if (filters?.hasOpenExceptions && exceptions.length === 0) continue;
    if (filters?.readyForFinalization === true && !finalizationResult.canFinalize) continue;
    if (filters?.submissionGap === true && !gapFlags.exportedButNotSubmitted) continue;
    if (filters?.executionGap === true && !opsIndicators.hasExecutionGap) continue;
    if (filters?.reconciliationGap === true && !opsIndicators.hasReconciliationGap) continue;

    failedReturnedItemCount +=
      reconciliationSummary.failedCount + reconciliationSummary.returnedCount;

    runsForGovernance.push({
      id: run.id,
      bankAccountId: run.bankAccountId,
      exportProfileCode: run.exportProfileCode,
      bankSubmissionStatus: run.bankSubmissionStatus,
    });

    rows.push({
      run,
      bankAccountLabel: bankLabels[run.bankAccountId] ?? "—",
      closureStatus: closureResult.status,
      closureReasonCodes: closureResult.reasonCodes,
      finalizationStatus: finalizationResult.status,
      agingBucket,
      exceptionCount: exceptions.length,
      lifecycleBucket,
      gapFlags,
      opsIndicators,
      finalizationReadiness,
      executionSummary: {
        ...execSummary,
        executionStatus: run.executionStatus,
      },
    });
  }

  const governanceMap = await getGovernanceStatusForRuns(supabase, tenantId, runsForGovernance);
  for (const row of rows) {
    const gov = governanceMap.get(row.run.id);
    if (gov) row.governanceInfo = gov;
  }

  let finalRows = rows;
  if (filters?.governanceStatus) {
    finalRows = rows.filter((row) => rowMatchesGovernanceFilter(row, filters.governanceStatus!));
  }
  if (filters?.approvalGap === true) {
    finalRows = finalRows.filter(
      (row) =>
        row.governanceInfo?.governanceStatus === "waiting_first_approval" ||
        row.governanceInfo?.governanceStatus === "waiting_second_approval"
    );
  }

  const rowsForAggregates = finalRows;

  /** Überfällig = ready_to_finalize, nicht finalisiert, Alter > 7 Tage (Referenz: export/submit) */
  const overdueNonFinalized = rowsForAggregates.filter(
    (r) =>
      !r.run.finalizedAt &&
      r.finalizationStatus === "ready_to_finalize" &&
      (r.agingBucket === "8-30d" || r.agingBucket === ">30d")
  ).length;

  const aggregates: VendorPaymentRunReportingAggregates = {
    totalRuns: rowsForAggregates.length,
    openReconciliation: rowsForAggregates.filter(
      (r) => r.closureStatus === "open" || r.closureStatus === "partially_reconciled"
    ).length,
    exceptionRuns: rowsForAggregates.filter((r) => r.closureStatus === "exception").length,
    manuallyClosedRuns: rowsForAggregates.filter((r) => r.run.manualClosedAt).length,
    reconciledRuns: rowsForAggregates.filter((r) => r.closureStatus === "reconciled").length,
    submittedRuns: rowsForAggregates.filter(
      (r) =>
        r.run.executionStatus === "submitted" ||
        r.run.executionStatus === "partially_executed"
    ).length,
    executedRuns: rowsForAggregates.filter((r) => r.run.executionStatus === "executed").length,
    failedReturnedItemCount,
    finalizedRuns: rowsForAggregates.filter((r) => r.finalizationStatus === "finalized").length,
    readyToFinalizeRuns: rowsForAggregates.filter((r) => r.finalizationStatus === "ready_to_finalize").length,
    blockedRuns: rowsForAggregates.filter((r) => r.finalizationStatus === "blocked").length,
    overdueNonFinalizedRuns: overdueNonFinalized,
    validatedButNotExported: rowsForAggregates.filter((r) => r.gapFlags.validatedButNotExported).length,
    exportedButNotSubmitted: rowsForAggregates.filter((r) => r.gapFlags.exportedButNotSubmitted).length,
    submittedWithoutExecutionFeedback: rowsForAggregates.filter((r) => r.gapFlags.submittedWithoutExecutionFeedback).length,
    reconciledNotFinalized: rowsForAggregates.filter((r) => r.gapFlags.reconciledNotFinalized).length,
    runsWithOpenExceptions: rowsForAggregates.filter((r) => r.opsIndicators.hasOpenExceptions).length,
    runsBlockedForFinalization: rowsForAggregates.filter((r) => r.finalizationStatus === "blocked").length,
  };

  return { aggregates, rows: finalRows };
}
