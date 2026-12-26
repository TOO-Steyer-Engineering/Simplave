import { describe, it, expect } from "vitest";
import {
  canEditDocumentInPlace,
  requiresNewDocumentRevision,
  getDocumentVersioningDecision,
  buildNextDocumentRevisionContext,
  summarizeDocumentRevisionState,
} from "./document-versioning";

describe("canEditDocumentInPlace", () => {
  it("allows edit for draft invoices", () => {
    expect(canEditDocumentInPlace("invoice", "draft")).toBe(true);
  });
  it("allows edit for draft quotes", () => {
    expect(canEditDocumentInPlace("quote", "draft")).toBe(true);
  });
  it("disallows edit for sent invoices", () => {
    expect(canEditDocumentInPlace("invoice", "sent")).toBe(false);
  });
  it("disallows edit for paid invoices", () => {
    expect(canEditDocumentInPlace("invoice", "paid")).toBe(false);
  });
  it("disallows edit for void invoices", () => {
    expect(canEditDocumentInPlace("invoice", "void")).toBe(false);
  });
  it("disallows edit for accepted quotes", () => {
    expect(canEditDocumentInPlace("quote", "accepted")).toBe(false);
  });
});

describe("requiresNewDocumentRevision", () => {
  it("requires revision for sent invoices", () => {
    expect(requiresNewDocumentRevision("invoice", "sent")).toBe(true);
  });
  it("requires revision for finalized credit notes", () => {
    expect(requiresNewDocumentRevision("credit_note", "finalized")).toBe(true);
  });
  it("does not require revision for draft", () => {
    expect(requiresNewDocumentRevision("invoice", "draft")).toBe(false);
  });
  it("does not require revision for void", () => {
    expect(requiresNewDocumentRevision("invoice", "void")).toBe(false);
  });
  it("does not require revision for rejected quotes", () => {
    expect(requiresNewDocumentRevision("quote", "rejected")).toBe(false);
  });
});

describe("getDocumentVersioningDecision", () => {
  it("returns edit_in_place for draft", () => {
    const decision = getDocumentVersioningDecision({
      documentId: "abc",
      documentType: "invoice",
      currentStage: "draft",
      currentRevisionNumber: 1,
      parentDocumentId: null,
    });
    expect(decision.action).toBe("edit_in_place");
    expect(decision.canEditInPlace).toBe(true);
    expect(decision.requiresNewRevision).toBe(false);
  });
  it("returns new_revision_required for sent", () => {
    const decision = getDocumentVersioningDecision({
      documentId: "abc",
      documentType: "invoice",
      currentStage: "sent",
      currentRevisionNumber: 1,
      parentDocumentId: null,
    });
    expect(decision.action).toBe("new_revision_required");
    expect(decision.canEditInPlace).toBe(false);
    expect(decision.requiresNewRevision).toBe(true);
  });
  it("returns no_edit_allowed for void", () => {
    const decision = getDocumentVersioningDecision({
      documentId: "abc",
      documentType: "invoice",
      currentStage: "void",
      currentRevisionNumber: 1,
      parentDocumentId: null,
    });
    expect(decision.action).toBe("no_edit_allowed");
    expect(decision.canEditInPlace).toBe(false);
    expect(decision.requiresNewRevision).toBe(false);
  });
  it("returns no_edit_allowed for rejected quotes", () => {
    const decision = getDocumentVersioningDecision({
      documentId: "abc",
      documentType: "quote",
      currentStage: "rejected",
      currentRevisionNumber: 2,
      parentDocumentId: "parent-id",
    });
    expect(decision.action).toBe("no_edit_allowed");
  });
});

describe("buildNextDocumentRevisionContext", () => {
  it("increments revision number", () => {
    const next = buildNextDocumentRevisionContext({
      documentId: "doc-123",
      documentType: "invoice",
      currentStage: "sent",
      currentRevisionNumber: 2,
      parentDocumentId: null,
    });
    expect(next.nextRevisionNumber).toBe(3);
    expect(next.parentDocumentId).toBe("doc-123");
    expect(next.isCurrentRevision).toBe(true);
  });
});

describe("summarizeDocumentRevisionState", () => {
  it("summarizes current revision", () => {
    const summary = summarizeDocumentRevisionState({
      documentType: "invoice",
      lifecycleStage: "sent",
      revisionNumber: 2,
      parentDocumentId: "abcdefgh-1234",
      isCurrentRevision: true,
    });
    expect(summary).toContain("Rev. 2");
    expect(summary).toContain("parent:");
  });
  it("marks superseded revisions", () => {
    const summary = summarizeDocumentRevisionState({
      documentType: "invoice",
      lifecycleStage: "sent",
      revisionNumber: 1,
      parentDocumentId: null,
      isCurrentRevision: false,
    });
    expect(summary).toContain("(superseded)");
  });
  it("shows simple summary for revision 1 without parent", () => {
    const summary = summarizeDocumentRevisionState({
      documentType: "quote",
      lifecycleStage: "draft",
      revisionNumber: 1,
      parentDocumentId: null,
      isCurrentRevision: true,
    });
    expect(summary).toBe("Rev. 1");
  });
});
