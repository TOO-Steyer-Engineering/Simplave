import { describe, expect, it } from "vitest";
import type { VendorPaymentGovernanceAggregates } from "@/lib/company/vendor-payment-governance-service";
import type {
  VendorPaymentRunReportingAggregates,
  VendorPaymentRunReportingRow,
} from "@/lib/company/vendor-payment-run-reporting-shared";
import {
  buildAgingBarCounts,
  buildAttentionHeroes,
  buildClosureDonutSegments,
  buildGapHeroQueryPatch,
  buildHeroQueryPatch,
  buildLifecycleDonutGroups,
} from "@/lib/finance/vendor-payment-reporting-visual";

function aggregates(
  partial: Partial<VendorPaymentRunReportingAggregates>,
): VendorPaymentRunReportingAggregates {
  return {
    totalRuns: 0,
    openReconciliation: 0,
    exceptionRuns: 0,
    manuallyClosedRuns: 0,
    reconciledRuns: 0,
    submittedRuns: 0,
    executedRuns: 0,
    failedReturnedItemCount: 0,
    finalizedRuns: 0,
    readyToFinalizeRuns: 0,
    blockedRuns: 0,
    overdueNonFinalizedRuns: 0,
    validatedButNotExported: 0,
    exportedButNotSubmitted: 0,
    submittedWithoutExecutionFeedback: 0,
    reconciledNotFinalized: 0,
    runsWithOpenExceptions: 0,
    runsBlockedForFinalization: 0,
    ...partial,
  };
}

function gov(
  partial: Partial<VendorPaymentGovernanceAggregates> = {},
): VendorPaymentGovernanceAggregates {
  return {
    runsWaitingFirstApproval: 0,
    runsWaitingSecondApproval: 0,
    runsApprovedNotReleased: 0,
    runsReleasedNotSubmitted: 0,
    runsWithGovernancePolicyWarnings: 0,
    ...partial,
  };
}

function row(partial: Partial<VendorPaymentRunReportingRow> & {
  agingBucket: VendorPaymentRunReportingRow["agingBucket"];
  lifecycleBucket: VendorPaymentRunReportingRow["lifecycleBucket"];
}): VendorPaymentRunReportingRow {
  return {
    bankAccountLabel: "",
    closureStatus: "open",
    closureReasonCodes: [],
    finalizationStatus: "not_ready",
    exceptionCount: 0,
    finalizationReadiness: "not_ready",
    gapFlags: {
      validatedButNotExported: false,
      exportedButNotSubmitted: false,
      submittedWithoutExecutionFeedback: false,
      reconciledNotFinalized: false,
    },
    opsIndicators: {
      hasSubmissionGap: false,
      hasExecutionGap: false,
      hasReconciliationGap: false,
      hasFinalizationGap: false,
      readyForFinalization: false,
      hasOpenExceptions: false,
    },
    executionSummary: {
      pending: 0,
      submitted: 0,
      executed: 0,
      failed: 0,
      reversed: 0,
      executionStatus: "not_submitted",
    },
    run: {
      id: "r1",
      tenantId: "t",
      status: "draft",
      currency: "EUR",
      executionStatus: "not_submitted",
      updatedAt: "2026-01-01T00:00:00.000Z",
      createdAt: "2026-01-01T00:00:00.000Z",
      bankAccountId: "b1",
      exportProfileCode: null,
    } as unknown as VendorPaymentRunReportingRow["run"],
    ...partial,
  };
}

describe("buildAttentionHeroes", () => {
  it("sums gaps and approvals", () => {
    const heroes = buildAttentionHeroes(
      aggregates({
        exceptionRuns: 7,
        blockedRuns: 4,
        validatedButNotExported: 1,
        exportedButNotSubmitted: 2,
        submittedWithoutExecutionFeedback: 3,
        reconciledNotFinalized: 6,
      }),
      gov({ runsWaitingFirstApproval: 5, runsWaitingSecondApproval: 4 }),
    );
    expect(heroes.find((h) => h.key === "exceptions")?.value).toBe(7);
    expect(heroes.find((h) => h.key === "gaps")?.value).toBe(12);
    expect(heroes.find((h) => h.key === "blocked")?.value).toBe(4);
    expect(heroes.find((h) => h.key === "approvals")?.value).toBe(9);
  });
});

describe("buildGapHeroQueryPatch", () => {
  it("picks highest gap part with tie-break order", () => {
    expect(
      buildGapHeroQueryPatch(
        aggregates({
          validatedButNotExported: 5,
          exportedButNotSubmitted: 5,
          submittedWithoutExecutionFeedback: 1,
          reconciledNotFinalized: 1,
        }),
      ),
    ).toEqual({ lifecycleBucket: "validated" });

    expect(
      buildGapHeroQueryPatch(
        aggregates({
          validatedButNotExported: 1,
          exportedButNotSubmitted: 9,
          submittedWithoutExecutionFeedback: 2,
          reconciledNotFinalized: 2,
        }),
      ),
    ).toEqual({ submissionGap: true });

    expect(
      buildGapHeroQueryPatch(
        aggregates({
          submittedWithoutExecutionFeedback: 10,
          reconciledNotFinalized: 10,
        }),
      ),
    ).toEqual({ executionGap: true });

    expect(
      buildGapHeroQueryPatch(aggregates({ reconciledNotFinalized: 3 })),
    ).toEqual({ readyForFinalization: true });
  });
});

describe("buildHeroQueryPatch", () => {
  it("maps hero keys to query patches", () => {
    const a = aggregates({ exportedButNotSubmitted: 4 });
    expect(buildHeroQueryPatch("exceptions", a, gov())).toEqual({ onlyOpenExceptions: true });
    expect(buildHeroQueryPatch("blocked", a, gov())).toEqual({ finalizationStatus: "blocked" });
    expect(buildHeroQueryPatch("approvals", a, gov())).toEqual({ approvalGap: true });
    expect(buildHeroQueryPatch("gaps", a, gov())).toEqual({ submissionGap: true });
  });
});

describe("buildClosureDonutSegments", () => {
  it("maps aggregate closure counts", () => {
    const segs = buildClosureDonutSegments(
      aggregates({
        reconciledRuns: 10,
        openReconciliation: 3,
        exceptionRuns: 2,
        manuallyClosedRuns: 1,
      }),
    );
    expect(segs).toEqual([
      { key: "reconciled", value: 10 },
      { key: "open", value: 3 },
      { key: "exception", value: 2 },
      { key: "closed_manual", value: 1 },
    ]);
  });
});

describe("buildLifecycleDonutGroups", () => {
  it("groups buckets and picks filterBucket by max count", () => {
    const rows = [
      row({ agingBucket: "0-2d", lifecycleBucket: "draft" }),
      row({ agingBucket: "0-2d", lifecycleBucket: "validated" }),
      row({ agingBucket: "0-2d", lifecycleBucket: "validated" }),
      row({ agingBucket: "3-7d", lifecycleBucket: "exported" }),
      row({ agingBucket: "3-7d", lifecycleBucket: "executed" }),
    ];
    const groups = buildLifecycleDonutGroups(rows);
    const prep = groups.find((g) => g.groupKey === "prep");
    expect(prep?.value).toBe(3);
    expect(prep?.filterBucket).toBe("validated");
    expect(groups.find((g) => g.groupKey === "inFlight")?.filterBucket).toBe("exported");
  });
});

describe("buildAgingBarCounts", () => {
  it("counts all aging buckets in order", () => {
    const rows = [
      row({ agingBucket: "0-2d", lifecycleBucket: "draft" }),
      row({ agingBucket: "0-2d", lifecycleBucket: "draft" }),
      row({ agingBucket: ">30d", lifecycleBucket: "draft" }),
    ];
    expect(buildAgingBarCounts(rows)).toEqual([
      { bucket: "0-2d", value: 2 },
      { bucket: "3-7d", value: 0 },
      { bucket: "8-30d", value: 0 },
      { bucket: ">30d", value: 1 },
    ]);
  });
});
