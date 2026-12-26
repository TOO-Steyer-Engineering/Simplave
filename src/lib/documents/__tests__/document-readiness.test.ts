import { describe, it, expect } from "vitest";
import {
  evaluateAttachmentDomainReadiness,
  evaluateSnapshotDomainReadiness,
  evaluateSignatureDomainReadiness,
  evaluateDocumentReadiness,
} from "../document-readiness";
import type { DocumentReadinessContext } from "../document-readiness";
import type { AttachmentViewModel } from "../attachment-types";

function mockAttachment(overrides: Partial<AttachmentViewModel> = {}): AttachmentViewModel {
  return {
    id: "att-1",
    documentType: "expense_receipt",
    documentId: "doc-1",
    label: "test.pdf",
    fileName: "test.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1024,
    bucketName: "docs",
    objectPath: "path/test.pdf",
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

describe("evaluateAttachmentDomainReadiness", () => {
  it("returns ready for payment_confirmation with no attachment requirements", () => {
    const result = evaluateAttachmentDomainReadiness(baseCtx());
    expect(result.ready).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("returns ready for dunning with no requirements", () => {
    const result = evaluateAttachmentDomainReadiness(
      baseCtx({ documentType: "dunning", targetStatus: "sent" })
    );
    expect(result.ready).toBe(true);
  });

  it("returns blocking issue for expense_receipt missing receipt_scan before submitted", () => {
    const result = evaluateAttachmentDomainReadiness(
      baseCtx({
        documentType: "expense_receipt",
        currentStatus: "draft",
        targetStatus: "submitted",
      })
    );
    expect(result.ready).toBe(false);
    expect(result.issues[0].code).toBe("missing_required_attachment");
  });

  it("returns ready for expense_receipt with receipt_scan before submitted", () => {
    const result = evaluateAttachmentDomainReadiness(
      baseCtx({
        documentType: "expense_receipt",
        currentStatus: "draft",
        targetStatus: "submitted",
        attachments: [mockAttachment({ category: "receipt_scan" })],
      })
    );
    expect(result.ready).toBe(true);
  });
});

describe("evaluateSnapshotDomainReadiness", () => {
  it("returns ready with warning when snapshot needed but missing", () => {
    const result = evaluateSnapshotDomainReadiness(baseCtx());
    expect(result.ready).toBe(true);
    expect(result.issues.length).toBeLessThanOrEqual(1);
  });

  it("returns ready when snapshot not required", () => {
    const result = evaluateSnapshotDomainReadiness(
      baseCtx({ targetStatus: "void" })
    );
    expect(result.ready).toBe(true);
  });
});

describe("evaluateSignatureDomainReadiness", () => {
  it("returns ready for not_applicable signature requirement", () => {
    const result = evaluateSignatureDomainReadiness(baseCtx());
    expect(result.ready).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("returns blocking for hr_contract without signed signature", () => {
    const result = evaluateSignatureDomainReadiness(
      baseCtx({
        documentType: "hr_contract",
        signatureStatus: "pending",
      })
    );
    expect(result.ready).toBe(false);
    expect(result.issues[0].code).toBe("missing_required_signature");
  });

  it("returns ready for hr_contract with signed signature", () => {
    const result = evaluateSignatureDomainReadiness(
      baseCtx({
        documentType: "hr_contract",
        signatureStatus: "signed",
      })
    );
    expect(result.ready).toBe(true);
  });
});

describe("evaluateDocumentReadiness", () => {
  it("returns ready for payment_confirmation draft to confirmed", () => {
    const result = evaluateDocumentReadiness(baseCtx());
    expect(result.ready).toBe(true);
  });

  it("returns not ready for expense_receipt missing receipt_scan before submitted", () => {
    const result = evaluateDocumentReadiness(
      baseCtx({
        documentType: "expense_receipt",
        currentStatus: "draft",
        targetStatus: "submitted",
      })
    );
    expect(result.ready).toBe(false);
    expect(result.issues.some((i) => i.code === "missing_required_attachment")).toBe(true);
  });

  it("aggregates domain results", () => {
    const result = evaluateDocumentReadiness(baseCtx());
    expect(result.domainResults.attachment).toBeDefined();
    expect(result.domainResults.snapshot).toBeDefined();
    expect(result.domainResults.signature).toBeDefined();
    expect(result.domainResults.consequence).toBeDefined();
    expect(result.domainResults.chain).toBeDefined();
    expect(result.domainResults.transition).toBeDefined();
  });

  it("combines attachment and signature issues", () => {
    const result = evaluateDocumentReadiness(
      baseCtx({
        documentType: "hr_contract",
        signatureStatus: "pending",
      })
    );
    expect(result.ready).toBe(false);
    expect(result.issues.some((i) => i.domain === "signature")).toBe(true);
  });
});
