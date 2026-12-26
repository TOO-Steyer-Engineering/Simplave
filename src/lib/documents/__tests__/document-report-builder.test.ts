import { describe, it, expect } from "vitest";
import {
  buildDocumentComplianceAuditReport,
  buildCompactDocumentReport,
  buildDocumentReportSections,
  summarizeDocumentReport,
  getReportSectionOrder,
} from "../document-report-builder";
import type { DocumentReportBuildContext } from "../document-report-types";

function makeCtx(overrides: Partial<DocumentReportBuildContext> = {}): DocumentReportBuildContext {
  return {
    documentType: "receipt",
    documentId: "r-1",
    currentStatus: "draft",
    complianceMatrix: null,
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
  };
}

describe("getReportSectionOrder", () => {
  it("returns stable section order", () => {
    const order = getReportSectionOrder();
    expect(order[0]).toBe("header");
    expect(order.includes("compliance_matrix")).toBe(true);
    expect(order.includes("provenance")).toBe(true);
  });
});

describe("buildDocumentReportSections", () => {
  it("always includes header and readiness", () => {
    const sections = buildDocumentReportSections(makeCtx());
    expect(sections.some((s) => s.kind === "header")).toBe(true);
    expect(sections.some((s) => s.kind === "readiness")).toBe(true);
  });

  it("includes compliance_matrix when provided", () => {
    const sections = buildDocumentReportSections(makeCtx({
      complianceMatrix: {
        documentType: "receipt",
        currentStatus: "draft",
        targetStatus: null,
        entries: [],
        overallReady: true,
        violationCount: 0,
        warningCount: 0,
      },
    }));
    expect(sections.some((s) => s.kind === "compliance_matrix")).toBe(true);
  });

  it("sorts sections by order", () => {
    const sections = buildDocumentReportSections(makeCtx({
      complianceMatrix: {
        documentType: "receipt",
        currentStatus: "draft",
        targetStatus: null,
        entries: [],
        overallReady: true,
        violationCount: 0,
        warningCount: 0,
      },
    }));
    for (let i = 1; i < sections.length; i++) {
      expect(sections[i].order).toBeGreaterThanOrEqual(sections[i - 1].order);
    }
  });
});

describe("summarizeDocumentReport", () => {
  it("returns correct totals for healthy report", () => {
    const sections = buildDocumentReportSections(makeCtx());
    const summary = summarizeDocumentReport(sections);
    expect(summary.totalSections).toBe(sections.length);
    expect(["ok", "info"]).toContain(summary.overallSeverity);
  });

  it("detects issues when readiness is not ready", () => {
    const sections = buildDocumentReportSections(makeCtx({ readinessReady: false }));
    const summary = summarizeDocumentReport(sections);
    expect(summary.totalIssues).toBeGreaterThan(0);
    expect(summary.overallSeverity).not.toBe("ok");
  });
});

describe("buildDocumentComplianceAuditReport", () => {
  it("produces a complete report", () => {
    const report = buildDocumentComplianceAuditReport(makeCtx());
    expect(report.header.reportKind).toBe("compliance_audit");
    expect(report.header.documentType).toBe("receipt");
    expect(report.sections.length).toBeGreaterThan(0);
    expect(report.summary).toBeDefined();
  });
});

describe("buildCompactDocumentReport", () => {
  it("produces a compact report with fewer sections", () => {
    const full = buildDocumentComplianceAuditReport(makeCtx({
      complianceMatrix: {
        documentType: "receipt",
        currentStatus: "draft",
        targetStatus: null,
        entries: [],
        overallReady: true,
        violationCount: 0,
        warningCount: 0,
      },
    }));
    const compact = buildCompactDocumentReport(makeCtx({
      complianceMatrix: {
        documentType: "receipt",
        currentStatus: "draft",
        targetStatus: null,
        entries: [],
        overallReady: true,
        violationCount: 0,
        warningCount: 0,
      },
    }));
    expect(compact.sections.length).toBeLessThanOrEqual(full.sections.length);
    expect(compact.header.reportKind).toBe("compact_summary");
  });
});
