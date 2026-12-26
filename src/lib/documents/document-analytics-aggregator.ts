/**
 * P42w: Metric aggregation helpers – derive normalized metrics from operational state/timeline data.
 */

import type { OperationalMetricPayload, AnalyticsBuildContext, AnalyticsSnapshot } from "./document-analytics-types";

export function aggregateOperationalMetrics(
  openItems: number,
  closedItems: number,
  avgAgeMinutes: number,
  overdueCount: number,
  breachedCount: number,
  escalatedCount: number,
  unassignedCount: number,
  reassignmentCount: number,
  collabTouchCount: number,
  bulkSuccessCount: number,
  bulkFailureCount: number,
  playbookExecCount: number,
  playbookCompletionCount: number,
): OperationalMetricPayload {
  return {
    openedCount: openItems,
    closedCount: closedItems,
    avgAgeOpenMinutes: avgAgeMinutes,
    overdueCount,
    breachedCount,
    escalatedCount,
    unassignedCount,
    reassignmentCount,
    collaborationTouchCount: collabTouchCount,
    bulkActionSuccessCount: bulkSuccessCount,
    bulkActionFailureCount: bulkFailureCount,
    playbookExecutionCount: playbookExecCount,
    playbookCompletionCount,
  };
}

export function buildEmptyMetrics(): OperationalMetricPayload {
  return aggregateOperationalMetrics(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
}

export function generateAnalyticsSnapshot(ctx: AnalyticsBuildContext, metrics: OperationalMetricPayload, generatedBy: string | null): Omit<AnalyticsSnapshot, "id"> {
  return {
    tenantId: ctx.tenantId,
    periodType: ctx.periodType,
    periodStart: ctx.periodStart,
    periodEnd: ctx.periodEnd,
    status: "generated",
    metrics,
    generatedBy,
    generatedAt: new Date().toISOString(),
  };
}

export function computeMetricDelta(current: OperationalMetricPayload, previous: OperationalMetricPayload | null): Record<string, { current: number; previous: number; delta: number; deltaPercent: number }> {
  const keys = Object.keys(current) as (keyof OperationalMetricPayload)[];
  const deltas: Record<string, { current: number; previous: number; delta: number; deltaPercent: number }> = {};
  for (const key of keys) {
    const cur = current[key];
    const prev = previous ? previous[key] : 0;
    const delta = cur - prev;
    const deltaPercent = prev !== 0 ? Math.round((delta / prev) * 100) : cur > 0 ? 100 : 0;
    deltas[key] = { current: cur, previous: prev, delta, deltaPercent };
  }
  return deltas;
}

export function getTopBottlenecks(metrics: OperationalMetricPayload): Array<{ metric: string; value: number; severity: "critical" | "high" | "medium" | "low" }> {
  const bottlenecks: Array<{ metric: string; value: number; severity: "critical" | "high" | "medium" | "low" }> = [];
  if (metrics.breachedCount > 0) bottlenecks.push({ metric: "breachedCount", value: metrics.breachedCount, severity: "critical" });
  if (metrics.escalatedCount > 0) bottlenecks.push({ metric: "escalatedCount", value: metrics.escalatedCount, severity: "high" });
  if (metrics.overdueCount > 0) bottlenecks.push({ metric: "overdueCount", value: metrics.overdueCount, severity: "high" });
  if (metrics.unassignedCount > 0) bottlenecks.push({ metric: "unassignedCount", value: metrics.unassignedCount, severity: "medium" });
  if (metrics.bulkActionFailureCount > 0) bottlenecks.push({ metric: "bulkActionFailureCount", value: metrics.bulkActionFailureCount, severity: "medium" });
  return bottlenecks.sort((a, b) => { const order = { critical: 0, high: 1, medium: 2, low: 3 }; return order[a.severity] - order[b.severity]; });
}
