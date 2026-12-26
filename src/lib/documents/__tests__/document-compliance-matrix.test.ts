import { describe, it, expect } from "vitest";
import {
  buildDocumentComplianceMatrix,
  buildDocumentPolicyVisibility,
  summarizeDocumentComplianceMatrix,
} from "../document-compliance-matrix";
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

describe("buildDocumentComplianceMatrix", () => {
  it("returns ready matrix for payment_confirmation draft to confirmed", () => {
    const matrix = buildDocumentComplianceMatrix(baseCtx());
    expect(matrix.overallReady).toBe(true);
    expect(matrix.violationCount).toBe(0);
    expect(matrix.documentType).toBe("payment_confirmation");
  });

  it("returns violated matrix for expense_receipt without receipt_scan before submitted", () => {
    const matrix = buildDocumentComplianceMatrix(
      baseCtx({
        documentType: "expense_receipt",
        currentStatus: "draft",
        targetStatus: "submitted",
      })
    );
    expect(matrix.overallReady).toBe(false);
    expect(matrix.violationCount).toBeGreaterThan(0);
  });

  it("returns ready for expense_receipt with receipt_scan", () => {
    const matrix = buildDocumentComplianceMatrix(
      baseCtx({
        documentType: "expense_receipt",
        currentStatus: "draft",
        targetStatus: "submitted",
        attachments: [mockAttachment({ category: "receipt_scan" })],
      })
    );
    expect(matrix.overallReady).toBe(true);
  });

  it("detects illegal transition", () => {
    const matrix = buildDocumentComplianceMatrix(
      baseCtx({
        currentStatus: "confirmed",
        targetStatus: "draft",
      })
    );
    expect(matrix.overallReady).toBe(false);
    expect(matrix.violationCount).toBeGreaterThan(0);
  });

  it("returns entries for all domains", () => {
    const matrix = buildDocumentComplianceMatrix(baseCtx());
    expect(matrix.entries.length).toBe(6);
    const domains = matrix.entries.map((e) => e.domain);
    expect(domains).toContain("attachment");
    expect(domains).toContain("snapshot");
    expect(domains).toContain("signature");
    expect(domains).toContain("stage_guard");
  });

  it("works for dunning (no attachment requirements)", () => {
    const matrix = buildDocumentComplianceMatrix(
      baseCtx({
        documentType: "dunning",
        currentStatus: "draft",
        targetStatus: "sent",
      })
    );
    expect(matrix.overallReady).toBe(true);
  });
});

describe("buildDocumentPolicyVisibility", () => {
  it("returns policy items for payment_confirmation", () => {
    const items = buildDocumentPolicyVisibility("payment_confirmation", "draft");
    expect(items.length).toBeGreaterThan(0);
    expect(items.some((i) => i.domain === "stage_guard")).toBe(true);
  });

  it("returns attachment requirement for expense_receipt", () => {
    const items = buildDocumentPolicyVisibility("expense_receipt", "draft");
    expect(items.some((i) => i.domain === "attachment" && i.ruleCode === "attachment_required")).toBe(true);
  });

  it("returns signature not_applicable for receipt", () => {
    const items = buildDocumentPolicyVisibility("receipt", "draft");
    const sigItem = items.find((i) => i.domain === "signature");
    expect(sigItem).toBeDefined();
    expect(sigItem!.applies).toBe(false);
  });
});

describe("summarizeDocumentComplianceMatrix", () => {
  it("counts satisfied domains for clean matrix", () => {
    const matrix = buildDocumentComplianceMatrix(baseCtx());
    const summary = summarizeDocumentComplianceMatrix(matrix);
    expect(summary.violated).toBe(0);
    expect(summary.satisfied).toBeGreaterThan(0);
  });

  it("counts violations for blocked matrix", () => {
    const matrix = buildDocumentComplianceMatrix(
      baseCtx({
        documentType: "expense_receipt",
        targetStatus: "submitted",
      })
    );
    const summary = summarizeDocumentComplianceMatrix(matrix);
    expect(summary.violated).toBeGreaterThan(0);
  });
});
