import { describe, it, expect } from "vitest";
import { buildDocumentOperationsKpis } from "../document-operations-kpis";
import { buildDocumentOperationsTrendSeries, buildExceptionDistribution, buildDocumentTypeDistribution } from "../document-operations-trends";
import { summarizeWorkloadByDocumentType, summarizeWorkloadBySeverity, summarizeWorkloadByResponsibility, summarizeAssignmentPressure } from "../document-operations-workload";
import { mapOperationsCockpitToViewModel } from "../document-operations-cockpit-view-model";
import type { DocumentOperationsBuildContext } from "../document-operations-cockpit-types";

function makeCtx(overrides: Partial<DocumentOperationsBuildContext> = {}): DocumentOperationsBuildContext {
  return { workItems: [], slaBreachCount: 0, escalatedCount: 0, resolvedCount: 0, reopenedCount: 0, acknowledgedCount: 0, snoozedCount: 0, ...overrides };
}

const sampleItems = [
  { status: "open", priority: "high", severity: "high", documentType: "receipt", sourceDomain: "readiness", exceptionCategory: "blocking", kind: "readiness_blocker", createdAt: new Date().toISOString() },
  { status: "open", priority: "critical", severity: "critical", documentType: "dunning", sourceDomain: "escalation", exceptionCategory: "escalation_required", kind: "escalation", createdAt: new Date().toISOString() },
  { status: "resolved", priority: "medium", severity: "medium", documentType: "receipt", sourceDomain: "compliance", exceptionCategory: "policy_violation", kind: "compliance_issue", createdAt: new Date().toISOString() },
];

describe("buildDocumentOperationsKpis", () => {
  it("returns KPIs for empty context", () => {
    const kpis = buildDocumentOperationsKpis(makeCtx());
    expect(kpis.length).toBe(10);
    expect(kpis.find((k) => k.metricCode === "open_work_items")?.value).toBe(0);
  });

  it("counts open items correctly", () => {
    const kpis = buildDocumentOperationsKpis(makeCtx({ workItems: sampleItems }));
    expect(kpis.find((k) => k.metricCode === "open_work_items")?.value).toBe(2);
    expect(kpis.find((k) => k.metricCode === "open_blockers")?.value).toBe(1);
  });

  it("reflects SLA breaches", () => {
    const kpis = buildDocumentOperationsKpis(makeCtx({ slaBreachCount: 3 }));
    expect(kpis.find((k) => k.metricCode === "breached_slas")?.value).toBe(3);
    expect(kpis.find((k) => k.metricCode === "breached_slas")?.severity).toBe("critical");
  });
});

describe("buildDocumentOperationsTrendSeries", () => {
  it("returns trend series", () => {
    const trends = buildDocumentOperationsTrendSeries(makeCtx({ workItems: sampleItems }));
    expect(trends.length).toBeGreaterThan(0);
  });
});

describe("buildExceptionDistribution", () => {
  it("groups by exception category", () => {
    const dist = buildExceptionDistribution(makeCtx({ workItems: sampleItems }));
    expect(dist.buckets.length).toBeGreaterThan(0);
  });
});

describe("buildDocumentTypeDistribution", () => {
  it("groups by document type", () => {
    const dist = buildDocumentTypeDistribution(makeCtx({ workItems: sampleItems }));
    expect(dist.buckets.some((b) => b.label === "receipt")).toBe(true);
  });
});

describe("summarizeWorkloadByDocumentType", () => {
  it("groups by document type", () => {
    const summary = summarizeWorkloadByDocumentType(makeCtx({ workItems: sampleItems }));
    expect(summary.dimension).toBe("document_type");
    expect(summary.entries.length).toBeGreaterThan(0);
  });
});

describe("summarizeWorkloadBySeverity", () => {
  it("groups by severity", () => {
    const summary = summarizeWorkloadBySeverity(makeCtx({ workItems: sampleItems }));
    expect(summary.dimension).toBe("severity");
  });
});

describe("summarizeWorkloadByResponsibility", () => {
  it("groups by source domain", () => {
    const summary = summarizeWorkloadByResponsibility(makeCtx({ workItems: sampleItems }));
    expect(summary.dimension).toBe("responsibility");
  });
});

describe("summarizeAssignmentPressure", () => {
  it("calculates pressure", () => {
    const pressure = summarizeAssignmentPressure(makeCtx({ workItems: sampleItems }));
    expect(pressure.totalOpen).toBe(2);
    expect(pressure.totalHighSeverity).toBe(2);
  });
});

describe("mapOperationsCockpitToViewModel", () => {
  it("produces complete cockpit data", () => {
    const data = mapOperationsCockpitToViewModel(makeCtx({ workItems: sampleItems, slaBreachCount: 1, escalatedCount: 1, resolvedCount: 5, reopenedCount: 0, acknowledgedCount: 2, snoozedCount: 1 }));
    expect(data.kpis.length).toBe(10);
    expect(data.trends.length).toBeGreaterThan(0);
    expect(data.workload.length).toBe(3);
  });

  it("produces empty cockpit data for empty context", () => {
    const data = mapOperationsCockpitToViewModel(makeCtx());
    expect(data.kpis.every((k) => typeof k.value === "number")).toBe(true);
  });
});
