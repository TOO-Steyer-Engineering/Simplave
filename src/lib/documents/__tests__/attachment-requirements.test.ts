import { describe, it, expect } from "vitest";
import {
  groupAttachmentsByCategory,
  evaluateRequirements,
  getMissingRequirements,
  areRequirementsSatisfied,
} from "../attachment-requirements";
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

describe("groupAttachmentsByCategory", () => {
  it("groups by category", () => {
    const items = [
      mockAttachment({ id: "a", category: "receipt_scan" }),
      mockAttachment({ id: "b", category: "receipt_scan" }),
      mockAttachment({ id: "c", category: "other" }),
    ];
    const groups = groupAttachmentsByCategory(items);
    expect(groups.receipt_scan).toHaveLength(2);
    expect(groups.other).toHaveLength(1);
  });

  it("treats null category as 'other'", () => {
    const items = [mockAttachment({ id: "a", category: null })];
    const groups = groupAttachmentsByCategory(items);
    expect(groups.other).toHaveLength(1);
  });
});

describe("evaluateRequirements", () => {
  it("returns missing for expense_receipt without receipt_scan", () => {
    const evals = evaluateRequirements("expense_receipt", []);
    expect(evals).toHaveLength(1);
    expect(evals[0].status).toBe("missing");
    expect(evals[0].category).toBe("receipt_scan");
  });

  it("returns satisfied for expense_receipt with receipt_scan", () => {
    const items = [mockAttachment({ category: "receipt_scan" })];
    const evals = evaluateRequirements("expense_receipt", items);
    expect(evals[0].status).toBe("satisfied");
  });

  it("returns empty for dunning (no requirements)", () => {
    expect(evaluateRequirements("dunning", [])).toHaveLength(0);
  });
});

describe("getMissingRequirements", () => {
  it("returns missing receipt_scan before submitted for expense_receipt", () => {
    const missing = getMissingRequirements("expense_receipt", [], "submitted");
    expect(missing).toHaveLength(1);
    expect(missing[0].requirementCode).toBe("receipt_scan_required");
  });

  it("returns empty when target status has no requirements", () => {
    const missing = getMissingRequirements("expense_receipt", [], "draft");
    expect(missing).toHaveLength(0);
  });

  it("returns empty when requirement satisfied", () => {
    const items = [mockAttachment({ category: "receipt_scan" })];
    const missing = getMissingRequirements("expense_receipt", items, "submitted");
    expect(missing).toHaveLength(0);
  });
});

describe("areRequirementsSatisfied", () => {
  it("returns false for empty expense_receipt before submitted", () => {
    expect(areRequirementsSatisfied("expense_receipt", [], "submitted")).toBe(false);
  });

  it("returns true when receipt_scan present", () => {
    const items = [mockAttachment({ category: "receipt_scan" })];
    expect(areRequirementsSatisfied("expense_receipt", items, "submitted")).toBe(true);
  });

  it("returns true for dunning (no requirements)", () => {
    expect(areRequirementsSatisfied("dunning", [], "sent")).toBe(true);
  });
});
