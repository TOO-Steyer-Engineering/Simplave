/**
 * P42k: Renderer-neutral export view models for compliance & audit reports.
 */

import type {
  DocumentComplianceAuditReport,
  DocumentReportSection,
} from "./document-report-types";

export type PrintReportSection = {
  kind: string;
  title: string;
  severity: string;
  content: string;
};

export type PrintReportViewModel = {
  title: string;
  generatedAt: string;
  documentType: string;
  documentId: string;
  documentStatus: string;
  overallSeverity: string;
  totalIssues: number;
  sections: PrintReportSection[];
};

export type PdfReportViewModel = PrintReportViewModel & {
  format: "pdf";
};

export type CsvReportRow = {
  section: string;
  key: string;
  value: string;
  severity: string;
};

export type JsonReportExport = {
  format: "json";
  exportedAt: string;
  report: DocumentComplianceAuditReport;
};

export function mapReportToPrintViewModel(report: DocumentComplianceAuditReport): PrintReportViewModel {
  return {
    title: `Compliance & Audit Report – ${report.header.documentType}`,
    generatedAt: report.header.generatedAt,
    documentType: report.header.documentType,
    documentId: report.header.documentId,
    documentStatus: report.header.documentStatus,
    overallSeverity: report.summary.overallSeverity,
    totalIssues: report.summary.totalIssues,
    sections: report.sections.map((s) => ({
      kind: s.kind,
      title: s.titleKey,
      severity: s.severity,
      content: sectionToText(s),
    })),
  };
}

export function mapReportToPdfViewModel(report: DocumentComplianceAuditReport): PdfReportViewModel {
  return {
    ...mapReportToPrintViewModel(report),
    format: "pdf",
  };
}

export function mapReportToCsvRows(report: DocumentComplianceAuditReport): CsvReportRow[] {
  const rows: CsvReportRow[] = [];

  rows.push({ section: "header", key: "documentType", value: report.header.documentType, severity: "info" });
  rows.push({ section: "header", key: "documentId", value: report.header.documentId, severity: "info" });
  rows.push({ section: "header", key: "status", value: report.header.documentStatus, severity: "info" });
  rows.push({ section: "header", key: "generatedAt", value: report.header.generatedAt, severity: "info" });
  rows.push({ section: "summary", key: "overallSeverity", value: report.summary.overallSeverity, severity: report.summary.overallSeverity });
  rows.push({ section: "summary", key: "totalIssues", value: String(report.summary.totalIssues), severity: "info" });
  rows.push({ section: "summary", key: "totalSections", value: String(report.summary.totalSections), severity: "info" });

  for (const s of report.sections) {
    if (s.kind === "header") continue;
    rows.push(...flattenSectionToCsvRows(s));
  }

  return rows;
}

export function mapReportToJsonExport(report: DocumentComplianceAuditReport): JsonReportExport {
  return {
    format: "json",
    exportedAt: new Date().toISOString(),
    report,
  };
}

function sectionToText(section: DocumentReportSection): string {
  if (!section.data) return "";
  if (typeof section.data === "string") return section.data;
  try {
    return JSON.stringify(section.data, null, 2);
  } catch {
    return "[unserializable]";
  }
}

function flattenSectionToCsvRows(section: DocumentReportSection): CsvReportRow[] {
  const rows: CsvReportRow[] = [];
  const data = section.data;

  if (!data || typeof data !== "object") {
    rows.push({ section: section.kind, key: "value", value: String(data ?? ""), severity: section.severity });
    return rows;
  }

  if (Array.isArray(data)) {
    for (let i = 0; i < data.length; i++) {
      const item = data[i];
      if (typeof item === "object" && item !== null) {
        for (const [k, v] of Object.entries(item)) {
          rows.push({ section: section.kind, key: `[${i}].${k}`, value: String(v ?? ""), severity: section.severity });
        }
      } else {
        rows.push({ section: section.kind, key: `[${i}]`, value: String(item), severity: section.severity });
      }
    }
    return rows;
  }

  for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
    if (typeof val === "object" && val !== null && !Array.isArray(val)) {
      for (const [subKey, subVal] of Object.entries(val as Record<string, unknown>)) {
        rows.push({ section: section.kind, key: `${key}.${subKey}`, value: String(subVal ?? ""), severity: section.severity });
      }
    } else if (Array.isArray(val)) {
      rows.push({ section: section.kind, key, value: `[${val.length} items]`, severity: section.severity });
    } else {
      rows.push({ section: section.kind, key, value: String(val ?? ""), severity: section.severity });
    }
  }

  return rows;
}
