import { describe, it, expect } from "vitest";
import {
  exportDocumentComplianceAuditPdf,
  exportDocumentComplianceAuditCsv,
  exportDocumentComplianceAuditJson,
} from "../document-report-export";
import {
  isReportFormatSupported,
  buildAccessDeniedResult,
  buildUnsupportedFormatResult,
} from "../document-report-security";
import { buildDocumentComplianceAuditReport } from "../document-report-builder";
import type { DocumentReportBuildContext } from "../document-report-types";

function makeReport() {
  const ctx: DocumentReportBuildContext = {
    documentType: "receipt",
    documentId: "r-1",
    currentStatus: "draft",
    complianceMatrix: {
      documentType: "receipt",
      currentStatus: "draft",
      targetStatus: null,
      entries: [],
      overallReady: true,
      violationCount: 0,
      warningCount: 0,
    },
    auditTrace: null,
    policyVisibility: null,
    chainEvaluation: null,
    consequenceSummary: null,
    timelineEvents: [],
    decisionHistory: [],
    provenanceSummary: null,
    readinessReady: true,
    generatedBy: "user-1",
  };
  return buildDocumentComplianceAuditReport(ctx);
}

describe("exportDocumentComplianceAuditPdf", () => {
  it("exports successfully", () => {
    const result = exportDocumentComplianceAuditPdf(makeReport());
    expect(result.success).toBe(true);
    expect(result.format).toBe("pdf");
    expect(result.data).toBeTruthy();
    expect(result.fileName).toContain("compliance-audit");
  });
});

describe("exportDocumentComplianceAuditCsv", () => {
  it("exports valid CSV", () => {
    const result = exportDocumentComplianceAuditCsv(makeReport());
    expect(result.success).toBe(true);
    expect(result.format).toBe("csv");
    expect(result.data).toContain("section,key,value,severity");
    expect(result.fileName).toContain(".csv");
  });
});

describe("exportDocumentComplianceAuditJson", () => {
  it("exports valid JSON", () => {
    const result = exportDocumentComplianceAuditJson(makeReport());
    expect(result.success).toBe(true);
    expect(result.format).toBe("json");
    const parsed = JSON.parse(result.data!);
    expect(parsed.format).toBe("json");
    expect(parsed.report.header.documentType).toBe("receipt");
  });
});

describe("isReportFormatSupported", () => {
  it("accepts valid formats", () => {
    expect(isReportFormatSupported("pdf")).toBe(true);
    expect(isReportFormatSupported("csv")).toBe(true);
    expect(isReportFormatSupported("json")).toBe(true);
    expect(isReportFormatSupported("print")).toBe(true);
  });

  it("rejects invalid formats", () => {
    expect(isReportFormatSupported("xlsx")).toBe(false);
  });
});

describe("error result builders", () => {
  it("buildAccessDeniedResult", () => {
    const result = buildAccessDeniedResult("pdf");
    expect(result.success).toBe(false);
    expect(result.errorCode).toBe("access_denied");
  });

  it("buildUnsupportedFormatResult", () => {
    const result = buildUnsupportedFormatResult("xlsx");
    expect(result.success).toBe(false);
    expect(result.errorCode).toBe("unsupported_format");
  });
});
