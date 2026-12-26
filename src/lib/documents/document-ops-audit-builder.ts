/**
 * P42z: Deterministic builders for operational audit export, normalization, summary, and management report.
 * Aggregates from existing subsystems without re-implementing business rules.
 */

import type {
  OperationalAuditRow,
  OperationalAuditExportPayload,
  OperationalAuditSummary,
  OperationalManagementReport,
  ManagementReportKpi,
  ManagementReportBottleneck,
  IntegrityFindingSummary,
  ReportFilters,
} from "./document-ops-audit-types";

export function buildOperationalAuditExport(params: {
  exportId: string;
  tenantId: string;
  exportScope: string;
  generatedBy: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  filters: Record<string, unknown>;
  rawRows: OperationalAuditRow[];
}): OperationalAuditExportPayload {
  const rows = normalizeOperationalAuditRows(params.rawRows, params.filters as ReportFilters);
  const summary = summarizeOperationalAuditExport(rows, params.periodStart, params.periodEnd);
  return {
    exportId: params.exportId,
    tenantId: params.tenantId,
    exportScope: params.exportScope as OperationalAuditExportPayload["exportScope"],
    generatedAt: new Date().toISOString(),
    generatedBy: params.generatedBy,
    periodStart: params.periodStart,
    periodEnd: params.periodEnd,
    filters: params.filters,
    rows,
    summary,
  };
}

export function normalizeOperationalAuditRows(rows: OperationalAuditRow[], filters: ReportFilters): OperationalAuditRow[] {
  let out = [...rows];
  if (filters.periodStart) {
    out = out.filter((r) => r.eventAt >= filters.periodStart!);
  }
  if (filters.periodEnd) {
    out = out.filter((r) => r.eventAt <= filters.periodEnd!);
  }
  if (filters.documentType) {
    out = out.filter((r) => r.documentType === filters.documentType);
  }
  if (filters.subsystem) {
    out = out.filter((r) => r.subsystem === filters.subsystem);
  }
  if (filters.severity) {
    out = out.filter((r) => r.severity === filters.severity);
  }
  out.sort((a, b) => a.eventAt.localeCompare(b.eventAt));
  return out;
}

export function summarizeOperationalAuditExport(
  rows: OperationalAuditRow[],
  periodStart: string | null,
  periodEnd: string | null
): OperationalAuditSummary {
  const bySubsystem: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};
  for (const r of rows) {
    bySubsystem[r.subsystem] = (bySubsystem[r.subsystem] ?? 0) + 1;
    bySeverity[r.severity] = (bySeverity[r.severity] ?? 0) + 1;
  }
  return {
    totalRows: rows.length,
    bySubsystem,
    bySeverity,
    periodStart,
    periodEnd,
  };
}

export function buildOperationalManagementReport(params: {
  kpis: ManagementReportKpi[];
  openEscalations: number;
  openMajorIncidents: number;
  approvalBacklog: number;
  overdueReviewActions: number;
  bottlenecks: ManagementReportBottleneck[];
  integrityWarnings: IntegrityFindingSummary[];
}): OperationalManagementReport {
  return {
    generatedAt: new Date().toISOString(),
    kpis: params.kpis,
    openEscalations: params.openEscalations,
    openMajorIncidents: params.openMajorIncidents,
    approvalBacklog: params.approvalBacklog,
    overdueReviewActions: params.overdueReviewActions,
    bottlenecks: params.bottlenecks,
    integrityWarnings: params.integrityWarnings,
  };
}
