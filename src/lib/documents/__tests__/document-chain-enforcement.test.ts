import { describe, it, expect } from "vitest";
import {
  evaluateDocumentChainEnforcement,
  getChainBlockingIssuesForTargetStatus,
  getRelatedDocumentContextSummary,
} from "../document-chain-enforcement";
import type { ChainEnforcementContext, RelatedDocumentInfo } from "../document-chain-enforcement";

function makeCtx(overrides: Partial<ChainEnforcementContext> = {}): ChainEnforcementContext {
  return {
    documentType: "payment_confirmation",
    documentId: "pc-1",
    currentStatus: "draft",
    targetStatus: "confirmed",
    relatedDocuments: [],
    ...overrides,
  };
}

function makeRelated(overrides: Partial<RelatedDocumentInfo> = {}): RelatedDocumentInfo {
  return {
    documentType: "invoice",
    documentId: "inv-1",
    status: "finalized",
    relationKind: "predecessor",
    ...overrides,
  };
}

describe("evaluateDocumentChainEnforcement", () => {
  it("returns chainReady true when no related documents", () => {
    const result = evaluateDocumentChainEnforcement(makeCtx());
    expect(result.chainReady).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("returns chainReady true when predecessor is finalized", () => {
    const result = evaluateDocumentChainEnforcement(
      makeCtx({ relatedDocuments: [makeRelated({ status: "finalized" })] })
    );
    expect(result.chainReady).toBe(true);
  });

  it("blocks when predecessor is void for payment_confirmation", () => {
    const result = evaluateDocumentChainEnforcement(
      makeCtx({ relatedDocuments: [makeRelated({ status: "void" })] })
    );
    expect(result.chainReady).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].code).toBe("chain_predecessor_void");
    expect(result.issues[0].severity).toBe("error");
  });

  it("blocks receipt when predecessor is cancelled and target is not void", () => {
    const result = evaluateDocumentChainEnforcement(
      makeCtx({
        documentType: "receipt",
        targetStatus: "finalized",
        relatedDocuments: [makeRelated({ status: "cancelled" })],
      })
    );
    expect(result.chainReady).toBe(false);
    expect(result.issues[0].code).toBe("chain_predecessor_void");
  });

  it("allows receipt void even when predecessor is cancelled", () => {
    const result = evaluateDocumentChainEnforcement(
      makeCtx({
        documentType: "receipt",
        targetStatus: "void",
        relatedDocuments: [makeRelated({ status: "cancelled" })],
      })
    );
    expect(result.chainReady).toBe(true);
  });

  it("blocks dunning sent when invoice is paid", () => {
    const result = evaluateDocumentChainEnforcement(
      makeCtx({
        documentType: "dunning",
        targetStatus: "sent",
        relatedDocuments: [makeRelated({ status: "paid" })],
      })
    );
    expect(result.chainReady).toBe(false);
    expect(result.issues[0].code).toBe("chain_sibling_conflict");
  });

  it("allows dunning sent when invoice is not paid", () => {
    const result = evaluateDocumentChainEnforcement(
      makeCtx({
        documentType: "dunning",
        targetStatus: "sent",
        relatedDocuments: [makeRelated({ status: "finalized" })],
      })
    );
    expect(result.chainReady).toBe(true);
  });
});

describe("getChainBlockingIssuesForTargetStatus", () => {
  it("returns only error-severity issues", () => {
    const issues = getChainBlockingIssuesForTargetStatus(
      makeCtx({ relatedDocuments: [makeRelated({ status: "void" })] })
    );
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((i) => i.severity === "error")).toBe(true);
  });

  it("returns empty when no blocking issues", () => {
    const issues = getChainBlockingIssuesForTargetStatus(makeCtx());
    expect(issues).toHaveLength(0);
  });
});

describe("getRelatedDocumentContextSummary", () => {
  it("returns correct summary for mixed documents", () => {
    const summary = getRelatedDocumentContextSummary([
      makeRelated({ status: "finalized", relationKind: "predecessor" }),
      makeRelated({ status: "void", relationKind: "child" }),
    ]);
    expect(summary.total).toBe(2);
    expect(summary.hasVoid).toBe(true);
    expect(summary.allFinalized).toBe(false);
    expect(summary.byRelation.predecessor).toBe(1);
    expect(summary.byRelation.child).toBe(1);
  });

  it("returns allFinalized true when all are finalized", () => {
    const summary = getRelatedDocumentContextSummary([
      makeRelated({ status: "finalized" }),
      makeRelated({ status: "confirmed" }),
    ]);
    expect(summary.allFinalized).toBe(true);
  });

  it("handles empty array", () => {
    const summary = getRelatedDocumentContextSummary([]);
    expect(summary.total).toBe(0);
    expect(summary.hasVoid).toBe(false);
    expect(summary.allFinalized).toBe(false);
  });
});
