import { describe, it, expect } from "vitest";
import {
  buildDocumentTimeline,
  buildDocumentDecisionHistory,
  buildDocumentProvenanceSummary,
  summarizeDocumentTimeline,
  groupTimelineBySource,
} from "../document-timeline";
import type { DocumentTimelineInput } from "../document-timeline";
import type { DocumentAuditTrace } from "../document-compliance-types";
import type { AttachmentViewModel } from "../attachment-types";

function makeAttVm(overrides: Partial<AttachmentViewModel> = {}): AttachmentViewModel {
  return {
    id: "att-1", documentType: "receipt", documentId: "r-1", label: null,
    fileName: "doc.pdf", mimeType: "application/pdf", sizeBytes: 100,
    bucketName: null, objectPath: null, storageProvider: "supabase-storage",
    availabilityStatus: "available", previewUrl: null, downloadUrl: null,
    uploadedAt: "2025-01-01T09:00:00Z", uploadedBy: null, sourceKind: "document_attachment",
    category: "receipt_scan", categoryLabelKey: null, requirementCodes: [],
    isRequiredCandidate: false, requirementStatusSummary: null,
    ...overrides,
  };
}

function makeInput(overrides: Partial<DocumentTimelineInput> = {}): DocumentTimelineInput {
  return {
    context: {
      documentType: "receipt",
      documentId: "r-1",
      currentStatus: "draft",
      attachmentCount: 0,
      hasSnapshot: false,
      signatureStatus: null,
      legalEntityName: null,
      chainRelationCount: 0,
    },
    auditTrace: null,
    complianceMatrix: null,
    attachments: [],
    consequenceSummary: null,
    chainEvaluation: null,
    ...overrides,
  };
}

function makeAuditTrace(): DocumentAuditTrace {
  return {
    documentType: "receipt",
    documentId: "r-1",
    currentStatus: "draft",
    targetStatus: "finalized",
    entries: [
      {
        domain: "attachment",
        ruleCode: "attachment_required",
        decisionCode: "allowed",
        severity: "info",
        outcome: "pass",
        messageKey: "test.pass",
        sourceKind: "attachment_requirement",
        metadata: {},
        timestamp: "2025-01-01T10:00:00Z",
      },
    ],
    finalDecision: "allowed",
    evaluatedAt: "2025-01-01T10:00:00Z",
  };
}

describe("buildDocumentTimeline", () => {
  it("returns empty for no inputs", () => {
    const events = buildDocumentTimeline(makeInput());
    expect(events).toHaveLength(0);
  });

  it("aggregates audit trace events", () => {
    const events = buildDocumentTimeline(makeInput({ auditTrace: makeAuditTrace() }));
    expect(events.length).toBeGreaterThan(0);
    expect(events[0].source).toBe("audit_trace");
  });

  it("aggregates attachment events", () => {
    const events = buildDocumentTimeline(makeInput({
      attachments: [makeAttVm()],
    }));
    expect(events).toHaveLength(1);
    expect(events[0].eventKind).toBe("attachment_added");
  });

  it("sorts events descending by sortKey", () => {
    const events = buildDocumentTimeline(makeInput({
      auditTrace: makeAuditTrace(),
      attachments: [makeAttVm()],
    }));
    expect(events.length).toBe(2);
    expect(events[0].sortKey >= events[1].sortKey).toBe(true);
  });
});

describe("buildDocumentDecisionHistory", () => {
  it("returns empty without audit trace", () => {
    const entries = buildDocumentDecisionHistory(makeInput());
    expect(entries).toHaveLength(0);
  });

  it("produces decision entries from audit trace", () => {
    const entries = buildDocumentDecisionHistory(makeInput({ auditTrace: makeAuditTrace() }));
    expect(entries).toHaveLength(1);
    expect(entries[0].domain).toBe("attachment");
  });
});

describe("buildDocumentProvenanceSummary", () => {
  it("returns base provenance facts", () => {
    const summary = buildDocumentProvenanceSummary(makeInput());
    expect(summary.documentType).toBe("receipt");
    expect(summary.facts.length).toBeGreaterThanOrEqual(4);
    expect(summary.facts.some((f) => f.key === "documentType")).toBe(true);
    expect(summary.facts.some((f) => f.key === "currentStatus")).toBe(true);
  });

  it("includes compliance status when matrix present", () => {
    const summary = buildDocumentProvenanceSummary(makeInput({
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
    expect(summary.facts.some((f) => f.key === "complianceStatus")).toBe(true);
  });

  it("includes last decision when audit trace present", () => {
    const summary = buildDocumentProvenanceSummary(makeInput({ auditTrace: makeAuditTrace() }));
    expect(summary.facts.some((f) => f.key === "lastDecision")).toBe(true);
    expect(summary.lastEvaluatedAt).toBe("2025-01-01T10:00:00Z");
  });
});

describe("summarizeDocumentTimeline", () => {
  it("computes correct counts", () => {
    const events = buildDocumentTimeline(makeInput({
      auditTrace: makeAuditTrace(),
      attachments: [makeAttVm()],
    }));
    const summary = summarizeDocumentTimeline(events);
    expect(summary.totalEvents).toBe(2);
    expect(summary.bySource.audit_trace).toBe(1);
    expect(summary.bySource.attachment_policy).toBe(1);
  });

  it("returns zeroes for empty", () => {
    const summary = summarizeDocumentTimeline([]);
    expect(summary.totalEvents).toBe(0);
  });
});

describe("groupTimelineBySource", () => {
  it("groups events by source", () => {
    const events = buildDocumentTimeline(makeInput({
      auditTrace: makeAuditTrace(),
      attachments: [makeAttVm()],
    }));
    const groups = groupTimelineBySource(events);
    expect(groups.length).toBe(2);
  });
});
