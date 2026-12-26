/**
 * P42q: Trend and distribution helpers.
 */

import type { DocumentOperationsTrendSeries, DocumentOperationsBuildContext, OperationsTrendBucket } from "./document-operations-cockpit-types";

export function buildDocumentOperationsTrendSeries(ctx: DocumentOperationsBuildContext, bucketSize: OperationsTrendBucket = "day"): DocumentOperationsTrendSeries[] {
  const openTrend = buildTimeBuckets(ctx.workItems.filter((i) => i.status === "open"), bucketSize);
  return [
    { seriesKey: "open_items", titleKey: "operationsTrendBuckets.open_items", buckets: openTrend, chartKind: "line" },
  ];
}

export function buildExceptionDistribution(ctx: DocumentOperationsBuildContext): DocumentOperationsTrendSeries {
  const byCat: Record<string, number> = {};
  for (const item of ctx.workItems) {
    if (item.exceptionCategory && item.exceptionCategory !== "none") {
      byCat[item.exceptionCategory] = (byCat[item.exceptionCategory] ?? 0) + 1;
    }
  }
  return { seriesKey: "exception_distribution", titleKey: "operationsTrendBuckets.exception_distribution", buckets: Object.entries(byCat).map(([label, value]) => ({ label, value })), chartKind: "pie" };
}

export function buildDocumentTypeDistribution(ctx: DocumentOperationsBuildContext): DocumentOperationsTrendSeries {
  const byType: Record<string, number> = {};
  for (const item of ctx.workItems) { byType[item.documentType] = (byType[item.documentType] ?? 0) + 1; }
  return { seriesKey: "document_type_distribution", titleKey: "operationsTrendBuckets.document_type_distribution", buckets: Object.entries(byType).map(([label, value]) => ({ label, value })), chartKind: "bar" };
}

function buildTimeBuckets(items: { createdAt: string }[], _bucketSize: OperationsTrendBucket): { label: string; value: number }[] {
  const byDay: Record<string, number> = {};
  for (const item of items) {
    const day = item.createdAt.slice(0, 10);
    byDay[day] = (byDay[day] ?? 0) + 1;
  }
  return Object.entries(byDay).sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value }));
}
