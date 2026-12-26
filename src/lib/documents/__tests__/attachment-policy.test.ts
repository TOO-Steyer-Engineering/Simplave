import { describe, it, expect } from "vitest";
import {
  getAttachmentPolicyForDocumentType,
  evaluateAttachmentActionPolicy,
  isAttachmentActionAllowed,
  validateAttachmentUpload,
  getAllowedActionsForStatus,
} from "../attachment-policy";
import type { AttachmentDocumentContext } from "../attachment-action-types";

function ctx(overrides: Partial<AttachmentDocumentContext> = {}): AttachmentDocumentContext {
  return {
    documentType: "payment_confirmation",
    documentId: "doc-1",
    documentStatus: "draft",
    tenantId: "tenant-1",
    ...overrides,
  };
}

describe("getAttachmentPolicyForDocumentType", () => {
  it("returns policy for known document types", () => {
    const types = ["payment_confirmation", "receipt", "expense_receipt", "dunning", "delivery_note", "proforma_invoice"];
    for (const t of types) {
      const policy = getAttachmentPolicyForDocumentType(t);
      expect(policy.allowedMimeTypes.has("application/pdf")).toBe(true);
      expect(policy.maxFileSizeBytes).toBe(10 * 1024 * 1024);
    }
  });

  it("returns default policy for unknown type", () => {
    const policy = getAttachmentPolicyForDocumentType("unknown_type");
    expect(policy.allowedMimeTypes.has("application/pdf")).toBe(true);
  });
});

describe("evaluateAttachmentActionPolicy", () => {
  it("allows upload in draft status", () => {
    const result = evaluateAttachmentActionPolicy(ctx(), "upload", "application/pdf", 1024);
    expect(result.allowed).toBe(true);
    expect(result.reason).toBeNull();
  });

  it("blocks upload in confirmed status", () => {
    const result = evaluateAttachmentActionPolicy(
      ctx({ documentStatus: "confirmed" }), "upload", "application/pdf", 1024
    );
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("action_locked");
  });

  it("blocks upload in void status", () => {
    const result = evaluateAttachmentActionPolicy(
      ctx({ documentStatus: "void" }), "upload"
    );
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("action_locked");
  });

  it("blocks upload in finalized status", () => {
    const result = evaluateAttachmentActionPolicy(
      ctx({ documentStatus: "finalized" }), "upload"
    );
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("action_locked");
  });

  it("rejects invalid mime type", () => {
    const result = evaluateAttachmentActionPolicy(ctx(), "upload", "application/zip", 1024);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("invalid_type");
  });

  it("rejects file too large", () => {
    const result = evaluateAttachmentActionPolicy(ctx(), "upload", "application/pdf", 20 * 1024 * 1024);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("file_too_large");
  });

  it("allows remove in draft", () => {
    const result = evaluateAttachmentActionPolicy(ctx(), "remove");
    expect(result.allowed).toBe(true);
  });

  it("blocks remove in confirmed", () => {
    const result = evaluateAttachmentActionPolicy(
      ctx({ documentStatus: "confirmed" }), "remove"
    );
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("action_locked");
  });

  it("allows replace in draft", () => {
    const result = evaluateAttachmentActionPolicy(ctx(), "replace", "application/pdf", 1024);
    expect(result.allowed).toBe(true);
  });

  it("allows actions in submitted status for expense_receipt", () => {
    const result = evaluateAttachmentActionPolicy(
      ctx({ documentType: "expense_receipt", documentStatus: "submitted" }), "upload", "application/pdf", 1024
    );
    expect(result.allowed).toBe(true);
  });
});

describe("isAttachmentActionAllowed", () => {
  it("returns true for allowed action", () => {
    expect(isAttachmentActionAllowed(ctx(), "upload")).toBe(true);
  });
  it("returns false for locked action", () => {
    expect(isAttachmentActionAllowed(ctx({ documentStatus: "void" }), "upload")).toBe(false);
  });
});

describe("validateAttachmentUpload", () => {
  it("allows valid PDF", () => {
    const result = validateAttachmentUpload("receipt", "application/pdf", 1024);
    expect(result.allowed).toBe(true);
  });
  it("rejects invalid type", () => {
    const result = validateAttachmentUpload("receipt", "application/zip", 1024);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("invalid_type");
  });
  it("rejects oversized file", () => {
    const result = validateAttachmentUpload("receipt", "application/pdf", 20 * 1024 * 1024);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("file_too_large");
  });
});

describe("getAllowedActionsForStatus", () => {
  it("returns all actions for draft", () => {
    const actions = getAllowedActionsForStatus("payment_confirmation", "draft");
    expect(actions).toContain("upload");
    expect(actions).toContain("remove");
    expect(actions).toContain("replace");
    expect(actions).toContain("reorder");
  });
  it("returns empty for confirmed", () => {
    expect(getAllowedActionsForStatus("payment_confirmation", "confirmed")).toEqual([]);
  });
  it("returns empty for void", () => {
    expect(getAllowedActionsForStatus("receipt", "void")).toEqual([]);
  });
  it("returns empty for finalized", () => {
    expect(getAllowedActionsForStatus("receipt", "finalized")).toEqual([]);
  });
});
