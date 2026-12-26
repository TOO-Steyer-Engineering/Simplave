/**
 * P42k: Report export security – centralized access checks.
 * No snapshot persistence needed; purely functional reports.
 */

import type { DocumentReportFormat, DocumentReportExportResult } from "./document-report-types";

const SUPPORTED_FORMATS: DocumentReportFormat[] = ["pdf", "csv", "print", "json"];

export function isReportFormatSupported(format: string): format is DocumentReportFormat {
  return SUPPORTED_FORMATS.includes(format as DocumentReportFormat);
}

export function buildAccessDeniedResult(format: DocumentReportFormat): DocumentReportExportResult {
  return {
    success: false,
    format,
    errorCode: "access_denied",
    exportedAt: new Date().toISOString(),
    data: null,
    fileName: null,
  };
}

export function buildUnsupportedFormatResult(format: string): DocumentReportExportResult {
  return {
    success: false,
    format: format as DocumentReportFormat,
    errorCode: "unsupported_format",
    exportedAt: new Date().toISOString(),
    data: null,
    fileName: null,
  };
}

export function buildReportUnavailableResult(format: DocumentReportFormat): DocumentReportExportResult {
  return {
    success: false,
    format,
    errorCode: "report_unavailable",
    exportedAt: new Date().toISOString(),
    data: null,
    fileName: null,
  };
}
