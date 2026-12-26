/**
 * P42z: View models for consolidated report panels and integrity status cards.
 */

import type {
  OperationalManagementReport,
  ManagementReportKpi,
  ManagementReportBottleneck,
  IntegrityFindingSummary,
  IntegrityCheckResult,
} from "./document-ops-audit-types";

export type ReportPanelViewModel = {
  generatedAt: string;
  kpis: KpiCardViewModel[];
  openEscalations: number;
  openMajorIncidents: number;
  approvalBacklog: number;
  overdueReviewActions: number;
  bottlenecks: BottleneckCardViewModel[];
  integrityWarnings: IntegrityWarningCardViewModel[];
};

export type KpiCardViewModel = {
  code: string;
  titleKey: string;
  value: number;
  severity: "critical" | "warning" | "info" | "success";
  linkHref: string | null;
};

export type BottleneckCardViewModel = {
  kind: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  description: string;
  severity: "critical" | "warning" | "info";
  detailHref: string | null;
};

export type IntegrityWarningCardViewModel = {
  kind: string;
  titleKey: string;
  count: number;
  severity: "critical" | "warning" | "info";
};

export type IntegrityStatusCardViewModel = {
  scope: string;
  executedAt: string;
  status: string;
  issueCount: number;
  findings: IntegrityFindingViewModel[];
  summaryLabels: { key: string; count: number }[];
};

export type IntegrityFindingViewModel = {
  kind: string;
  documentType: string | null;
  documentId: string | null;
  description: string;
  count: number;
  severity: "critical" | "warning" | "info";
};

export type AuditExportHistoryItemViewModel = {
  id: string;
  exportScope: string;
  generatedAt: string;
  generatedBy: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  rowCount: number;
  status: string;
  fileReference: string | null;
};

export function mapManagementReportToPanelViewModel(report: OperationalManagementReport): ReportPanelViewModel {
  return {
    generatedAt: report.generatedAt,
    kpis: report.kpis.map(mapKpiToCardViewModel),
    openEscalations: report.openEscalations,
    openMajorIncidents: report.openMajorIncidents,
    approvalBacklog: report.approvalBacklog,
    overdueReviewActions: report.overdueReviewActions,
    bottlenecks: report.bottlenecks.map(mapBottleneckToCardViewModel),
    integrityWarnings: report.integrityWarnings.map(mapIntegrityWarningToCardViewModel),
  };
}

function mapKpiToCardViewModel(k: ManagementReportKpi): KpiCardViewModel {
  return {
    code: k.code,
    titleKey: k.titleKey,
    value: k.value,
    severity: k.severity,
    linkHref: k.linkHref,
  };
}

function mapBottleneckToCardViewModel(b: ManagementReportBottleneck): BottleneckCardViewModel {
  const base = `/dashboard/finance/documents/${b.documentType}/${b.documentId}`;
  return {
    kind: b.kind,
    documentType: b.documentType,
    documentId: b.documentId,
    workItemKey: b.workItemKey,
    description: b.description,
    severity: b.severity,
    detailHref: base,
  };
}

function mapIntegrityWarningToCardViewModel(w: IntegrityFindingSummary): IntegrityWarningCardViewModel {
  return {
    kind: w.kind,
    titleKey: w.titleKey,
    count: w.count,
    severity: w.severity,
  };
}

export function mapIntegrityResultToStatusCardViewModel(result: IntegrityCheckResult): IntegrityStatusCardViewModel {
  return {
    scope: result.scope,
    executedAt: result.executedAt,
    status: result.status,
    issueCount: result.issueCount,
    findings: result.findings.map((f) => ({
      kind: f.kind,
      documentType: f.documentType,
      documentId: f.documentId,
      description: f.description,
      count: f.count,
      severity: f.severity,
    })),
    summaryLabels: Object.entries(result.summary).map(([key, count]) => ({ key, count })),
  };
}

export type AuditExportHistoryInput = {
  id: string;
  exportScope: string;
  generatedAt: string;
  generatedBy: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  summary: { totalRows: number };
  fileReference?: string | null;
};

export function mapAuditExportToHistoryItemViewModel(export_: AuditExportHistoryInput): AuditExportHistoryItemViewModel {
  return {
    id: export_.id,
    exportScope: export_.exportScope,
    generatedAt: export_.generatedAt,
    generatedBy: export_.generatedBy,
    periodStart: export_.periodStart,
    periodEnd: export_.periodEnd,
    rowCount: export_.summary.totalRows,
    status: "completed",
    fileReference: export_.fileReference ?? null,
  };
}
