"use server";

import { buildDocumentComplianceAuditReport } from "@/lib/documents/document-report-builder";
import {
  exportDocumentComplianceAuditPdf,
  exportDocumentComplianceAuditCsv,
  exportDocumentComplianceAuditJson,
  buildDocumentComplianceAuditPrintModel,
} from "@/lib/documents/document-report-export";
import {
  isReportFormatSupported,
  buildUnsupportedFormatResult,
  buildReportUnavailableResult,
} from "@/lib/documents/document-report-security";
import type { DocumentReportBuildContext, DocumentReportExportResult, DocumentReportFormat } from "@/lib/documents/document-report-types";
import type { PrintReportViewModel } from "@/lib/documents/document-report-view-model";

export async function exportComplianceAuditReport(
  ctx: DocumentReportBuildContext,
  format: string
): Promise<DocumentReportExportResult> {
  if (!isReportFormatSupported(format)) {
    return buildUnsupportedFormatResult(format);
  }

  const report = buildDocumentComplianceAuditReport(ctx);
  if (!report) {
    return buildReportUnavailableResult(format as DocumentReportFormat);
  }

  switch (format) {
    case "pdf":
      return exportDocumentComplianceAuditPdf(report);
    case "csv":
      return exportDocumentComplianceAuditCsv(report);
    case "json":
      return exportDocumentComplianceAuditJson(report);
    default:
      return buildUnsupportedFormatResult(format);
  }
}

export async function loadComplianceAuditPrintModel(
  ctx: DocumentReportBuildContext
): Promise<PrintReportViewModel> {
  const report = buildDocumentComplianceAuditReport(ctx);
  return buildDocumentComplianceAuditPrintModel(report);
}
