import { describe, it, expect } from "vitest";
import {
  buildDocumentAuditTrace,
  buildDocumentActionDecisionTrace,
  extractComplianceReasonCodes,
  buildAuditTraceFromMatrix,
} from "../document-audit-trace";
import { evaluateDocumentStageGuard } from "../document-stage-guards";
import { buildDocumentComplianceMatrix } from "../document-compliance-matrix";
import type { DocumentReadinessContext } from "../document-readiness";
import type { AttachmentViewModel } from "../attachment-types";

function mockAttachment(overrides: Partial<AttachmentViewModel> = {}): AttachmentViewModel {
  return {
    id: "att-1",
    documentType: "expense_receipt",
    documentId: "doc-1",
    label: "scan.pdf",
    fileName: "scan.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1024,
    bucketName: "docs",
    objectPath: "path/scan.pdf",
    storageProvider: "supabase-storage",
    availabilityStatus: "available",
    previewUrl: null,
    downloadUrl: null,
    uploadedAt: null,
    uploadedBy: null,
    sourceKind: "document_attachment",
    category: null,
    categoryLabelKey: null,
    requirementCodes: [],
    isRequiredCandidate: false,
    requirementStatusSummary: null,
    ...overrides,
  };
}

function baseCtx(overrides: Partial<DocumentReadinessContext> = {}): DocumentReadinessContext {
  return {
    documentType: "payment_confirmation",
    currentStatus: "draft",
    targetStatus: "confirmed",
    attachments: [],
    hasSnapshot: false,
    signatureStatus: null,
    ...overrides,
  };
}

describe("buildDocumentAuditTrace", () => {
  it("creates trace from allowed evaluation", () => {
    const evaluation = evaluateDocumentStageGuard(baseCtx());
    const trace = buildDocumentAuditTrace("doc-123", evaluation);
    expect(trace.documentId).toBe("doc-123");
    expect(trace.finalDecision).toBe("allowed");
    expect(trace.entries.length).toBeGreaterThan(0);
    expect(trace.evaluatedAt).toBeTruthy();
  });

  it("creates trace from blocked evaluation", () => {
    const evaluation = evaluateDocumentStageGuard(
      baseCtx({ currentStatus: "confirmed", targetStatus: "draft" })
    );
    const trace = buildDocumentAuditTrace("doc-456", evaluation);
    expect(trace.finalDecision).not.toBe("allowed");
    expect(trace.entries.some((e) => e.outcome === "fail")).toBe(true);
  });

  it("creates trace for expense_receipt without receipt_scan", () => {
    const evaluation = evaluateDocumentStageGuard(
      baseCtx({
        documentType: "expense_receipt",
        currentStatus: "draft",
        targetStatus: "submitted",
      })
    );
    const trace = buildDocumentAuditTrace("doc-789", evaluation);
    expect(trace.finalDecision).toBe("blocked_attachment");
    expect(trace.entries.some((e) => e.outcome === "fail" && e.domain === "attachment")).toBe(true);
  });
});

describe("buildDocumentActionDecisionTrace", () => {
  it("is equivalent to buildDocumentAuditTrace", () => {
    const evaluation = evaluateDocumentStageGuard(baseCtx());
    const t1 = buildDocumentAuditTrace("doc-1", evaluation);
    const t2 = buildDocumentActionDecisionTrace("doc-1", evaluation);
    expect(t1.finalDecision).toBe(t2.finalDecision);
    expect(t1.entries.length).toBe(t2.entries.length);
  });
});

describe("extractComplianceReasonCodes", () => {
  it("returns allowed for passing trace", () => {
    const evaluation = evaluateDocumentStageGuard(baseCtx());
    const trace = buildDocumentAuditTrace("doc-1", evaluation);
    const codes = extractComplianceReasonCodes(trace);
    expect(codes).toContain("allowed");
  });

  it("returns blocking codes for failed trace", () => {
    const evaluation = evaluateDocumentStageGuard(
      baseCtx({ currentStatus: "confirmed", targetStatus: "draft" })
    );
    const trace = buildDocumentAuditTrace("doc-1", evaluation);
    const codes = extractComplianceReasonCodes(trace);
    expect(codes.some((c) => c.startsWith("blocked_"))).toBe(true);
  });
});

describe("buildAuditTraceFromMatrix", () => {
  it("creates trace from compliance matrix", () => {
    const matrix = buildDocumentComplianceMatrix(baseCtx());
    const trace = buildAuditTraceFromMatrix("doc-1", matrix);
    expect(trace.documentId).toBe("doc-1");
    expect(trace.finalDecision).toBe("allowed");
    expect(trace.entries.length).toBeGreaterThan(0);
  });

  it("reflects violations from matrix", () => {
    const matrix = buildDocumentComplianceMatrix(
      baseCtx({
        documentType: "expense_receipt",
        targetStatus: "submitted",
      })
    );
    const trace = buildAuditTraceFromMatrix("doc-2", matrix);
    expect(trace.finalDecision).not.toBe("allowed");
    expect(trace.entries.some((e) => e.outcome === "fail")).toBe(true);
  });
});
