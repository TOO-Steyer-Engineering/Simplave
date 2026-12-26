import { describe, it, expect } from "vitest";
import {
  mapReportToPrintViewModel,
  mapReportToPdfViewModel,
  mapReportToCsvRows,
  mapReportToJsonExport,
} from "../document-report-view-model";
import { buildDocumentComplianceAuditReport } from "../document-report-builder";
import type { DocumentReportBuildContext } from "../document-report-types";

function makeReport(overrides: Partial<DocumentReportBuildContext> = {}) {
  return buildDocumentComplianceAuditReport({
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
    ...overrides,
  });
}

describe("mapReportToPrintViewModel", () => {
  it("maps report to print view model", () => {
    const report = makeReport();
    const vm = mapReportToPrintViewModel(report);
    expect(vm.documentType).toBe("receipt");
    expect(vm.sections.length).toBe(report.sections.length);
    expect(vm.sections.every((s) => typeof s.content === "string")).toBe(true);
  });
});

describe("mapReportToPdfViewModel", () => {
  it("includes pdf format flag", () => {
    const report = makeReport();
    const vm = mapReportToPdfViewModel(report);
    expect(vm.format).toBe("pdf");
  });
});

describe("mapReportToCsvRows", () => {
  it("produces CSV rows with header fields", () => {
    const report = makeReport();
    const rows = mapReportToCsvRows(report);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((r) => r.section === "header")).toBe(true);
    expect(rows.some((r) => r.section === "summary")).toBe(true);
  });

  it("includes section data rows", () => {
    const report = makeReport();
    const rows = mapReportToCsvRows(report);
    const sectionNames = new Set(rows.map((r) => r.section));
    expect(sectionNames.has("readiness")).toBe(true);
  });
});

describe("mapReportToJsonExport", () => {
  it("wraps report in json export", () => {
    const report = makeReport();
    const jsonExport = mapReportToJsonExport(report);
    expect(jsonExport.format).toBe("json");
    expect(jsonExport.report).toBe(report);
    expect(jsonExport.exportedAt).toBeDefined();
  });
});
