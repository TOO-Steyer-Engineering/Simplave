import { describe, it, expect } from "vitest";
import {
  getDocumentExecutionDecision,
  getAllDocumentExecutionDecisions,
  type DocumentExecutionInput,
} from "./document-execution-flow";

function makeInput(overrides: Partial<DocumentExecutionInput> = {}): DocumentExecutionInput {
  return {
    documentType: "invoice",
    lifecycleStage: "draft",
    snapshotPresent: false,
    hasTemplate: true,
    hasRecipient: true,
    mailModeEnabled: true,
    ...overrides,
  };
}

describe("getDocumentExecutionDecision", () => {
  describe("save", () => {
    it("allows save in draft", () => {
      const d = getDocumentExecutionDecision(makeInput(), "save");
      expect(d.allowed).toBe(true);
      expect(d.blocked).toBe(false);
    });

    it("blocks save in sent", () => {
      const d = getDocumentExecutionDecision(makeInput({ lifecycleStage: "sent" }), "save");
      expect(d.blocked).toBe(true);
    });

    it("indicates revision required for finalized", () => {
      const d = getDocumentExecutionDecision(makeInput({ lifecycleStage: "finalized" }), "save");
      expect(d.requiresRevision).toBe(true);
    });
  });

  describe("preview", () => {
    it("allows preview in all states", () => {
      for (const stage of ["draft", "sent", "paid", "void"] as const) {
        const d = getDocumentExecutionDecision(makeInput({ lifecycleStage: stage }), "preview");
        expect(d.allowed).toBe(true);
      }
    });

    it("warns when no template", () => {
      const d = getDocumentExecutionDecision(makeInput({ hasTemplate: false }), "preview");
      expect(d.warnings.length).toBeGreaterThan(0);
    });
  });

  describe("print", () => {
    it("allows print for sent status", () => {
      const d = getDocumentExecutionDecision(makeInput({ lifecycleStage: "sent" }), "print");
      expect(d.allowed).toBe(true);
    });

    it("blocks print for draft", () => {
      const d = getDocumentExecutionDecision(makeInput({ lifecycleStage: "draft" }), "print");
      expect(d.blocked).toBe(true);
    });

    it("warns if no snapshot on printable status", () => {
      const d = getDocumentExecutionDecision(
        makeInput({ lifecycleStage: "sent", snapshotPresent: false }),
        "print"
      );
      expect(d.warnings.length).toBeGreaterThan(0);
    });
  });

  describe("send", () => {
    it("allows send in draft", () => {
      const d = getDocumentExecutionDecision(makeInput(), "send");
      expect(d.allowed).toBe(true);
      expect(d.createsSnapshot).toBe(true);
      expect(d.handsOffToMail).toBe(true);
    });

    it("blocks send when already sent", () => {
      const d = getDocumentExecutionDecision(makeInput({ lifecycleStage: "sent" }), "send");
      expect(d.blocked).toBe(true);
    });

    it("blocks send when no recipient", () => {
      const d = getDocumentExecutionDecision(makeInput({ hasRecipient: false }), "send");
      expect(d.blocked).toBe(true);
    });

    it("warns when mail disabled", () => {
      const d = getDocumentExecutionDecision(makeInput({ mailModeEnabled: false }), "send");
      expect(d.warnings.length).toBeGreaterThan(0);
    });
  });
});

describe("getAllDocumentExecutionDecisions", () => {
  it("returns decisions for all four actions", () => {
    const all = getAllDocumentExecutionDecisions(makeInput());
    expect(all.save).toBeDefined();
    expect(all.preview).toBeDefined();
    expect(all.print).toBeDefined();
    expect(all.send).toBeDefined();
  });
});
