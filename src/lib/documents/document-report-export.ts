/**
 * P42k: Central export orchestration for compliance & audit reports.
 */

import type {
  DocumentComplianceAuditReport,
  DocumentReportExportResult,
  DocumentReportFormat,
} from "./document-report-types";
import {
  mapReportToPrintViewModel,
  mapReportToPdfViewModel,
  mapReportToCsvRows,
  mapReportToJsonExport,
} from "./document-report-view-model";
import type { PrintReportViewModel, PdfReportViewModel, CsvReportRow } from "./document-report-view-model";

export type ReportExportErrorCode = "export_failed" | "report_unavailable" | "access_denied" | "unsupported_format";

export function buildDocumentComplianceAuditPrintModel(
  report: DocumentComplianceAuditReport
): PrintReportViewModel {
  return mapReportToPrintViewModel(report);
}

export function exportDocumentComplianceAuditPdf(
  report: DocumentComplianceAuditReport
): DocumentReportExportResult {
  try {
    const vm: PdfReportViewModel = mapReportToPdfViewModel(report);
    const data = JSON.stringify(vm);
    return {
      success: true,
      format: "pdf",
      errorCode: null,
      exportedAt: new Date().toISOString(),
      data,
      fileName: `compliance-audit-${report.header.documentType}-${report.header.documentId}.pdf.json`,
    };
  } catch {
    return makeErrorResult("pdf", "export_failed");
  }
}

export function exportDocumentComplianceAuditCsv(
  report: DocumentComplianceAuditReport
): DocumentReportExportResult {
  try {
    const rows: CsvReportRow[] = mapReportToCsvRows(report);
    const header = "section,key,value,severity";
    const csvLines = rows.map((r) => `${esc(r.section)},${esc(r.key)},${esc(r.value)},${esc(r.severity)}`);
    const data = [header, ...csvLines].join("\n");
    return {
      success: true,
      format: "csv",
      errorCode: null,
      exportedAt: new Date().toISOString(),
      data,
      fileName: `compliance-audit-${report.header.documentType}-${report.header.documentId}.csv`,
    };
  } catch {
    return makeErrorResult("csv", "export_failed");
  }
}

export function exportDocumentComplianceAuditJson(
  report: DocumentComplianceAuditReport
): DocumentReportExportResult {
  try {
    const jsonExport = mapReportToJsonExport(report);
    const data = JSON.stringify(jsonExport, null, 2);
    return {
      success: true,
      format: "json",
      errorCode: null,
      exportedAt: new Date().toISOString(),
      data,
      fileName: `compliance-audit-${report.header.documentType}-${report.header.documentId}.json`,
    };
  } catch {
    return makeErrorResult("json", "export_failed");
  }
}

function makeErrorResult(format: DocumentReportFormat, errorCode: ReportExportErrorCode): DocumentReportExportResult {
  return { success: false, format, errorCode, exportedAt: new Date().toISOString(), data: null, fileName: null };
}

function esc(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}
