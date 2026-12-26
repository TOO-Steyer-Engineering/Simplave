import { describe, it, expect } from "vitest";
import {
  getLegalTargetStatuses,
  getAllowedTargetStatuses,
  evaluateDocumentStageGuard,
  assertDocumentStageTransitionAllowed,
} from "../document-stage-guards";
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

describe("getLegalTargetStatuses", () => {
  it("returns confirmed and void for payment_confirmation draft", () => {
    const targets = getLegalTargetStatuses("payment_confirmation", "draft");
    expect(targets).toContain("confirmed");
    expect(targets).toContain("void");
  });

  it("returns empty for payment_confirmation confirmed (immutable)", () => {
    expect(getLegalTargetStatuses("payment_confirmation", "confirmed")).toHaveLength(0);
  });

  it("returns submitted and void for expense_receipt draft", () => {
    const targets = getLegalTargetStatuses("expense_receipt", "draft");
    expect(targets).toContain("submitted");
    expect(targets).toContain("void");
  });

  it("returns approved and void for expense_receipt submitted", () => {
    const targets = getLegalTargetStatuses("expense_receipt", "submitted");
    expect(targets).toContain("approved");
    expect(targets).toContain("void");
  });

  it("returns empty for expense_receipt approved (immutable)", () => {
    expect(getLegalTargetStatuses("expense_receipt", "approved")).toHaveLength(0);
  });

  it("returns finalized and void for receipt draft", () => {
    const targets = getLegalTargetStatuses("receipt", "draft");
    expect(targets).toContain("finalized");
    expect(targets).toContain("void");
  });

  it("returns sent and void for dunning draft", () => {
    const targets = getLegalTargetStatuses("dunning", "draft");
    expect(targets).toContain("sent");
    expect(targets).toContain("void");
  });

  it("returns finalized and void for delivery_note draft", () => {
    const targets = getLegalTargetStatuses("delivery_note", "draft");
    expect(targets).toContain("finalized");
    expect(targets).toContain("void");
  });

  it("returns empty for unknown document type", () => {
    expect(getLegalTargetStatuses("unknown", "draft")).toHaveLength(0);
  });
});

describe("getAllowedTargetStatuses", () => {
  it("returns target statuses with allowed flags", () => {
    const targets = getAllowedTargetStatuses("payment_confirmation", "draft");
    expect(targets.length).toBe(2);
    expect(targets.every((t) => t.allowed)).toBe(true);
  });

  it("returns empty for immutable status", () => {
    expect(getAllowedTargetStatuses("payment_confirmation", "void")).toHaveLength(0);
  });
});

describe("evaluateDocumentStageGuard", () => {
  it("allows legal transition from draft to confirmed", () => {
    const result = evaluateDocumentStageGuard(baseCtx());
    expect(result.decision.allowed).toBe(true);
    expect(result.decision.issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("blocks illegal transition from confirmed to draft", () => {
    const result = evaluateDocumentStageGuard(
      baseCtx({ currentStatus: "confirmed", targetStatus: "draft" })
    );
    expect(result.decision.allowed).toBe(false);
    expect(result.decision.issues[0].code).toBe("immutable_status_transition");
  });

  it("blocks illegal transition from draft to approved for payment_confirmation", () => {
    const result = evaluateDocumentStageGuard(
      baseCtx({ targetStatus: "approved" })
    );
    expect(result.decision.allowed).toBe(false);
    expect(result.decision.issues[0].code).toBe("illegal_status_transition");
  });

  it("allows expense_receipt draft to submitted with receipt_scan", () => {
    const result = evaluateDocumentStageGuard(
      baseCtx({
        documentType: "expense_receipt",
        currentStatus: "draft",
        targetStatus: "submitted",
        attachments: [mockAttachment({ category: "receipt_scan" })],
      })
    );
    expect(result.decision.allowed).toBe(true);
  });

  it("blocks expense_receipt draft to submitted without receipt_scan", () => {
    const result = evaluateDocumentStageGuard(
      baseCtx({
        documentType: "expense_receipt",
        currentStatus: "draft",
        targetStatus: "submitted",
        attachments: [],
      })
    );
    expect(result.decision.allowed).toBe(false);
    expect(result.decision.issues.some(i => i.code === "missing_required_attachment")).toBe(true);
  });

  it("blocks expense_receipt draft to approved (skipping submitted)", () => {
    const result = evaluateDocumentStageGuard(
      baseCtx({
        documentType: "expense_receipt",
        currentStatus: "draft",
        targetStatus: "approved",
      })
    );
    expect(result.decision.allowed).toBe(false);
  });

  it("allows void from draft for all types", () => {
    for (const type of ["payment_confirmation", "receipt", "expense_receipt", "dunning", "delivery_note", "proforma_invoice"]) {
      const result = evaluateDocumentStageGuard(
        baseCtx({ documentType: type, currentStatus: "draft", targetStatus: "void" })
      );
      expect(result.decision.allowed).toBe(true);
    }
  });

  it("blocks transition from void for all types", () => {
    for (const type of ["payment_confirmation", "receipt", "expense_receipt", "dunning", "delivery_note", "proforma_invoice"]) {
      const result = evaluateDocumentStageGuard(
        baseCtx({ documentType: type, currentStatus: "void", targetStatus: "draft" })
      );
      expect(result.decision.allowed).toBe(false);
      expect(result.decision.issues[0].code).toBe("immutable_status_transition");
    }
  });
});

describe("assertDocumentStageTransitionAllowed", () => {
  it("returns allowed for legal transition", () => {
    const decision = assertDocumentStageTransitionAllowed(baseCtx());
    expect(decision.allowed).toBe(true);
  });

  it("returns denied for illegal transition", () => {
    const decision = assertDocumentStageTransitionAllowed(
      baseCtx({ currentStatus: "void", targetStatus: "draft" })
    );
    expect(decision.allowed).toBe(false);
  });
});
