import { describe, it, expect } from "vitest";
import {
  diagnoseDocumentHealth,
  computeRevisionBackfill,
  aggregateDiagnostics,
  type DocumentHealthInput,
} from "./document-ops";

function makeHealthInput(overrides: Partial<DocumentHealthInput> = {}): DocumentHealthInput {
  return {
    documentId: "inv-001",
    documentType: "invoice",
    status: "sent",
    revisionNumber: 1,
    isCurrentRevision: true,
    parentDocumentId: null,
    companySnapshotPresent: true,
    legalEntityId: "le-1",
    templateResolved: true,
    sentAt: "2026-03-08T10:00:00Z",
    ...overrides,
  };
}

describe("diagnoseDocumentHealth", () => {
  it("reports healthy for complete document", () => {
    const report = diagnoseDocumentHealth(makeHealthInput());
    expect(report.isHealthy).toBe(true);
    expect(report.issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("warns about legacy revision number", () => {
    const report = diagnoseDocumentHealth(makeHealthInput({ revisionNumber: 0 }));
    expect(report.issues.some((i) => i.key === "legacy_revision_number")).toBe(true);
  });

  it("warns about null revision number", () => {
    const report = diagnoseDocumentHealth(makeHealthInput({ revisionNumber: null }));
    expect(report.issues.some((i) => i.key === "legacy_revision_number")).toBe(true);
  });

  it("errors on orphaned revision", () => {
    const report = diagnoseDocumentHealth(
      makeHealthInput({ isCurrentRevision: false, parentDocumentId: null })
    );
    expect(report.issues.some((i) => i.key === "orphaned_revision")).toBe(true);
    expect(report.isHealthy).toBe(false);
  });

  it("errors on missing snapshot for sent status", () => {
    const report = diagnoseDocumentHealth(
      makeHealthInput({ companySnapshotPresent: false })
    );
    expect(report.issues.some((i) => i.key === "missing_snapshot_for_final_status")).toBe(true);
  });

  it("info about no legal entity", () => {
    const report = diagnoseDocumentHealth(makeHealthInput({ legalEntityId: null }));
    expect(report.issues.some((i) => i.key === "no_legal_entity")).toBe(true);
  });

  it("warns about no template", () => {
    const report = diagnoseDocumentHealth(makeHealthInput({ templateResolved: false }));
    expect(report.issues.some((i) => i.key === "no_template")).toBe(true);
  });

  it("warns about missing sent_at for sent status", () => {
    const report = diagnoseDocumentHealth(makeHealthInput({ sentAt: null }));
    expect(report.issues.some((i) => i.key === "no_sent_at_for_sent_status")).toBe(true);
  });
});

describe("computeRevisionBackfill", () => {
  it("returns no backfill needed for complete doc", () => {
    const result = computeRevisionBackfill({
      documentId: "inv-001",
      currentRevisionNumber: 1,
      currentIsCurrentRevision: true,
    });
    expect(result.needsBackfill).toBe(false);
  });

  it("backfills revision_number when null", () => {
    const result = computeRevisionBackfill({
      documentId: "inv-002",
      currentRevisionNumber: null,
      currentIsCurrentRevision: true,
    });
    expect(result.needsBackfill).toBe(true);
    expect(result.updates.revisionNumber).toBe(1);
  });

  it("backfills is_current_revision when null", () => {
    const result = computeRevisionBackfill({
      documentId: "inv-003",
      currentRevisionNumber: 1,
      currentIsCurrentRevision: null,
    });
    expect(result.needsBackfill).toBe(true);
    expect(result.updates.isCurrentRevision).toBe(true);
  });
});

describe("aggregateDiagnostics", () => {
  it("aggregates batch results", () => {
    const reports = [
      diagnoseDocumentHealth(makeHealthInput()),
      diagnoseDocumentHealth(makeHealthInput({ companySnapshotPresent: false })),
      diagnoseDocumentHealth(makeHealthInput({ revisionNumber: null })),
    ];
    const backfills = [
      computeRevisionBackfill({ documentId: "1", currentRevisionNumber: 1, currentIsCurrentRevision: true }),
      computeRevisionBackfill({ documentId: "2", currentRevisionNumber: null, currentIsCurrentRevision: true }),
    ];
    const result = aggregateDiagnostics(reports, backfills);
    expect(result.total).toBe(3);
    expect(result.healthy).toBe(2);
    expect(result.withErrors).toBe(1);
    expect(result.needsBackfill).toBe(1);
  });
});
