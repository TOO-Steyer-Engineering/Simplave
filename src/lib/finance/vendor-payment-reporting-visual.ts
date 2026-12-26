/**
 * Pure helpers: Attention Heroes + Chart-Segmente für Vendor Payment Reporting.
 * Keine I/O — nur Mapping aus Aggregates/Rows → UI-Modelle und Query-Patches.
 */

import type { VendorPaymentGovernanceAggregates } from "@/lib/company/vendor-payment-governance-service";
import type { ReconciliationClosureStatus } from "@/lib/company/vendor-payment-run-reconciliation-closure";
import {
  AGING_BUCKETS,
  type AgingBucket,
  type ReportingLifecycleBucket,
  type VendorPaymentRunReportingAggregates,
  type VendorPaymentRunReportingRow,
} from "@/lib/company/vendor-payment-run-reporting-shared";
import type { VendorPaymentReportingQuery } from "@/lib/finance/vendor-payment-reporting-query";

export type AttentionHeroKey = "exceptions" | "gaps" | "blocked" | "approvals";

export type AttentionHero = {
  key: AttentionHeroKey;
  value: number;
  variant: "default" | "success" | "warning" | "error";
};

export type ClosureDonutKey = Extract<
  ReconciliationClosureStatus,
  "reconciled" | "open" | "exception" | "closed_manual"
>;

export type ClosureDonutSegment = {
  key: ClosureDonutKey;
  value: number;
};

export type LifecycleGroupKey = "prep" | "inFlight" | "done" | "ended";

export const LIFECYCLE_GROUPS = [
  { groupKey: "prep" as const, buckets: ["draft", "validated"] as const },
  { groupKey: "inFlight" as const, buckets: ["exported", "submitted"] as const },
  { groupKey: "done" as const, buckets: ["executed", "finalized"] as const },
  { groupKey: "ended" as const, buckets: ["cancelled", "reversed"] as const },
];

export type LifecycleDonutGroup = {
  groupKey: LifecycleGroupKey;
  buckets: readonly ReportingLifecycleBucket[];
  value: number;
  filterBucket: ReportingLifecycleBucket;
};

export type AgingBarCount = {
  bucket: AgingBucket;
  value: number;
};

const GAP_PARTS = [
  {
    key: "validatedButNotExported" as const,
    patch: { lifecycleBucket: "validated" as const },
  },
  {
    key: "exportedButNotSubmitted" as const,
    patch: { submissionGap: true as const },
  },
  {
    key: "submittedWithoutExecutionFeedback" as const,
    patch: { executionGap: true as const },
  },
  {
    key: "reconciledNotFinalized" as const,
    patch: { readyForFinalization: true as const },
  },
];

function toneForCount(value: number, whenPositive: "warning" | "error"): AttentionHero["variant"] {
  return value > 0 ? whenPositive : "default";
}

export function buildAttentionHeroes(
  aggregates: VendorPaymentRunReportingAggregates,
  govAggregates: VendorPaymentGovernanceAggregates,
): AttentionHero[] {
  const gaps =
    aggregates.validatedButNotExported +
    aggregates.exportedButNotSubmitted +
    aggregates.submittedWithoutExecutionFeedback +
    aggregates.reconciledNotFinalized;
  const approvals =
    govAggregates.runsWaitingFirstApproval + govAggregates.runsWaitingSecondApproval;

  return [
    {
      key: "exceptions",
      value: aggregates.exceptionRuns,
      variant: toneForCount(aggregates.exceptionRuns, "error"),
    },
    {
      key: "gaps",
      value: gaps,
      variant: toneForCount(gaps, "warning"),
    },
    {
      key: "blocked",
      value: aggregates.blockedRuns,
      variant: toneForCount(aggregates.blockedRuns, "warning"),
    },
    {
      key: "approvals",
      value: approvals,
      variant: toneForCount(approvals, "warning"),
    },
  ];
}

export function buildGapHeroQueryPatch(
  aggregates: VendorPaymentRunReportingAggregates,
): Partial<VendorPaymentReportingQuery> {
  let best = GAP_PARTS[0]!;
  let bestValue = aggregates[best.key];
  for (const part of GAP_PARTS) {
    const value = aggregates[part.key];
    if (value > bestValue) {
      best = part;
      bestValue = value;
    }
  }
  return { ...best.patch };
}

export function buildHeroQueryPatch(
  heroKey: AttentionHeroKey,
  aggregates: VendorPaymentRunReportingAggregates,
  _govAggregates: VendorPaymentGovernanceAggregates,
): Partial<VendorPaymentReportingQuery> {
  void _govAggregates;
  if (heroKey === "exceptions") return { onlyOpenExceptions: true };
  if (heroKey === "gaps") return buildGapHeroQueryPatch(aggregates);
  if (heroKey === "blocked") return { finalizationStatus: "blocked" };
  return { approvalGap: true };
}

export function buildClosureDonutSegments(
  aggregates: VendorPaymentRunReportingAggregates,
): ClosureDonutSegment[] {
  return [
    { key: "reconciled", value: aggregates.reconciledRuns },
    { key: "open", value: aggregates.openReconciliation },
    { key: "exception", value: aggregates.exceptionRuns },
    { key: "closed_manual", value: aggregates.manuallyClosedRuns },
  ];
}

export function buildLifecycleDonutGroups(
  rows: ReadonlyArray<Pick<VendorPaymentRunReportingRow, "lifecycleBucket">>,
): LifecycleDonutGroup[] {
  const counts = new Map<ReportingLifecycleBucket, number>();
  for (const r of rows) {
    counts.set(r.lifecycleBucket, (counts.get(r.lifecycleBucket) ?? 0) + 1);
  }

  return LIFECYCLE_GROUPS.map((group) => {
    let value = 0;
    let filterBucket: ReportingLifecycleBucket = group.buckets[0];
    let filterCount = -1;
    for (const bucket of group.buckets) {
      const c = counts.get(bucket) ?? 0;
      value += c;
      if (c > filterCount) {
        filterCount = c;
        filterBucket = bucket;
      }
    }
    return {
      groupKey: group.groupKey,
      buckets: group.buckets,
      value,
      filterBucket,
    };
  });
}

export function buildAgingBarCounts(
  rows: ReadonlyArray<Pick<VendorPaymentRunReportingRow, "agingBucket">>,
): AgingBarCount[] {
  const counts = new Map<AgingBucket, number>(AGING_BUCKETS.map((b) => [b, 0]));
  for (const r of rows) {
    counts.set(r.agingBucket, (counts.get(r.agingBucket) ?? 0) + 1);
  }
  return AGING_BUCKETS.map((bucket) => ({ bucket, value: counts.get(bucket) ?? 0 }));
}
