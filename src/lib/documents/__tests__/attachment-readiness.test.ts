import { describe, it, expect } from "vitest";
import {
  evaluateAttachmentReadinessForDocument,
  getAttachmentBlockingIssuesForTargetStatus,
} from "../attachment-readiness";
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

describe("evaluateAttachmentReadinessForDocument", () => {
  it("reports ready for dunning with no attachments", () => {
    const result = evaluateAttachmentReadinessForDocument("dunning", []);
    expect(result.ready).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("reports invalid_category_assignment for unknown category", () => {
    const items = [mockAttachment({ category: "delivery_proof" as any })];
    const result = evaluateAttachmentReadinessForDocument("dunning", items);
    expect(result.ready).toBe(false);
    expect(result.issues[0].code).toBe("invalid_category_assignment");
  });

  it("reports ready for valid attachment categories", () => {
    const items = [mockAttachment({ category: "primary_document" })];
    const result = evaluateAttachmentReadinessForDocument("dunning", items);
    expect(result.ready).toBe(true);
  });
});

describe("getAttachmentBlockingIssuesForTargetStatus", () => {
  it("returns missing_required_attachment for expense_receipt without receipt_scan before submitted", () => {
    const issues = getAttachmentBlockingIssuesForTargetStatus(
      "expense_receipt", "draft", "submitted", []
    );
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0].code).toBe("missing_required_attachment");
    expect(issues[0].category).toBe("receipt_scan");
  });

  it("returns no issues when requirement satisfied", () => {
    const items = [mockAttachment({ category: "receipt_scan" })];
    const issues = getAttachmentBlockingIssuesForTargetStatus(
      "expense_receipt", "draft", "submitted", items
    );
    expect(issues).toHaveLength(0);
  });

  it("returns no blocking issues for draft target", () => {
    const issues = getAttachmentBlockingIssuesForTargetStatus(
      "expense_receipt", "draft", "draft", []
    );
    expect(issues).toHaveLength(0);
  });

  it("returns no issues for dunning (no requirements)", () => {
    const issues = getAttachmentBlockingIssuesForTargetStatus(
      "dunning", "draft", "sent", []
    );
    expect(issues).toHaveLength(0);
  });

  it("detects invalid category in attachments", () => {
    const items = [mockAttachment({ category: "delivery_proof" as any })];
    const issues = getAttachmentBlockingIssuesForTargetStatus(
      "dunning", "draft", "sent", items
    );
    expect(issues.some(i => i.code === "invalid_category_assignment")).toBe(true);
  });
});
