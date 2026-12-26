/**
 * P42q: Workload and responsibility summaries.
 */

import type { DocumentOperationsWorkloadSummary, DocumentOperationsBuildContext } from "./document-operations-cockpit-types";

export function summarizeWorkloadByDocumentType(ctx: DocumentOperationsBuildContext): DocumentOperationsWorkloadSummary {
  const byType: Record<string, { count: number; highSev: number }> = {};
  for (const item of ctx.workItems.filter((i) => i.status === "open" || i.status === "in_progress")) {
    if (!byType[item.documentType]) byType[item.documentType] = { count: 0, highSev: 0 };
    byType[item.documentType].count++;
    if (item.severity === "critical" || item.severity === "high") byType[item.documentType].highSev++;
  }
  return { dimension: "document_type", entries: Object.entries(byType).map(([label, v]) => ({ label, count: v.count, highSeverityCount: v.highSev })) };
}

export function summarizeWorkloadBySeverity(ctx: DocumentOperationsBuildContext): DocumentOperationsWorkloadSummary {
  const bySev: Record<string, { count: number; highSev: number }> = {};
  for (const item of ctx.workItems.filter((i) => i.status === "open" || i.status === "in_progress")) {
    if (!bySev[item.severity]) bySev[item.severity] = { count: 0, highSev: 0 };
    bySev[item.severity].count++;
    if (item.severity === "critical" || item.severity === "high") bySev[item.severity].highSev++;
  }
  return { dimension: "severity", entries: Object.entries(bySev).map(([label, v]) => ({ label, count: v.count, highSeverityCount: v.highSev })) };
}

export function summarizeWorkloadByResponsibility(ctx: DocumentOperationsBuildContext): DocumentOperationsWorkloadSummary {
  const bySource: Record<string, { count: number; highSev: number }> = {};
  for (const item of ctx.workItems.filter((i) => i.status === "open" || i.status === "in_progress")) {
    if (!bySource[item.sourceDomain]) bySource[item.sourceDomain] = { count: 0, highSev: 0 };
    bySource[item.sourceDomain].count++;
    if (item.severity === "critical" || item.severity === "high") bySource[item.sourceDomain].highSev++;
  }
  return { dimension: "responsibility", entries: Object.entries(bySource).map(([label, v]) => ({ label, count: v.count, highSeverityCount: v.highSev })) };
}

export function summarizeAssignmentPressure(ctx: DocumentOperationsBuildContext): { totalOpen: number; totalHighSeverity: number; averagePerType: number } {
  const open = ctx.workItems.filter((i) => i.status === "open" || i.status === "in_progress");
  const highSev = open.filter((i) => i.severity === "critical" || i.severity === "high");
  const types = new Set(open.map((i) => i.documentType));
  return { totalOpen: open.length, totalHighSeverity: highSev.length, averagePerType: types.size > 0 ? Math.round(open.length / types.size) : 0 };
}
