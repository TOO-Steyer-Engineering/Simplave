/**
 * P42q: KPI aggregation engine.
 */

import type { DocumentOperationsKpiCard, DocumentOperationsBuildContext, OperationsKpiSeverity } from "./document-operations-cockpit-types";

export function buildDocumentOperationsKpis(ctx: DocumentOperationsBuildContext): DocumentOperationsKpiCard[] {
  const open = ctx.workItems.filter((i) => i.status === "open" || i.status === "in_progress");
  const blockers = open.filter((i) => i.exceptionCategory === "blocking");
  const highSev = open.filter((i) => i.severity === "critical" || i.severity === "high");
  const compRisk = open.filter((i) => i.exceptionCategory === "policy_violation");

  return [
    kpi("open_work_items", "operationsMetricCodes.open_work_items", open.length, null, open.length > 20 ? "warning" : "info", "/dashboard/finance/documents/inbox"),
    kpi("open_blockers", "operationsMetricCodes.open_blockers", blockers.length, null, blockers.length > 0 ? "critical" : "success", "/dashboard/finance/documents/inbox?exceptionCategory=blocking"),
    kpi("acknowledged_items", "operationsMetricCodes.acknowledged_items", ctx.acknowledgedCount, null, "info", null),
    kpi("snoozed_items", "operationsMetricCodes.snoozed_items", ctx.snoozedCount, null, ctx.snoozedCount > 5 ? "warning" : "info", null),
    kpi("breached_slas", "operationsMetricCodes.breached_slas", ctx.slaBreachCount, null, ctx.slaBreachCount > 0 ? "critical" : "success", null),
    kpi("escalated_items", "operationsMetricCodes.escalated_items", ctx.escalatedCount, null, ctx.escalatedCount > 0 ? "critical" : "success", null),
    kpi("unresolved_high_severity", "operationsMetricCodes.unresolved_high_severity", highSev.length, null, highSev.length > 5 ? "critical" : highSev.length > 0 ? "warning" : "success", null),
    kpi("resolved_items", "operationsMetricCodes.resolved_items", ctx.resolvedCount, null, "success", null),
    kpi("reopened_items", "operationsMetricCodes.reopened_items", ctx.reopenedCount, null, ctx.reopenedCount > 0 ? "warning" : "info", null),
    kpi("compliance_risk", "operationsMetricCodes.compliance_risk", compRisk.length, null, compRisk.length > 0 ? "critical" : "success", null),
  ];
}

function kpi(metricCode: DocumentOperationsKpiCard["metricCode"], titleKey: string, value: number, previousValue: number | null, severity: OperationsKpiSeverity, linkHref: string | null): DocumentOperationsKpiCard {
  return { metricCode, titleKey, value, previousValue, severity, linkHref };
}
