import { describe, it, expect } from "vitest";
import {
  planDocumentConsequences,
  summarizePlannedConsequences,
  dedupePlannedConsequences,
} from "../document-consequence-planner";
import type { ConsequencePlanContext } from "../document-consequence-planner";
import type { PlannedDocumentConsequence } from "../document-chain-enforcement-types";

function makeCtx(overrides: Partial<ConsequencePlanContext> = {}): ConsequencePlanContext {
  return {
    documentType: "payment_confirmation",
    documentId: "pc-1",
    currentStatus: "draft",
    targetStatus: "confirmed",
    relatedDocuments: [],
    ...overrides,
  };
}

describe("planDocumentConsequences", () => {
  it("returns consequence to mark invoice paid when payment_confirmation is confirmed", () => {
    const plan = planDocumentConsequences(
      makeCtx({
        targetStatus: "confirmed",
        relatedDocuments: [
          { documentType: "invoice", documentId: "inv-1", status: "finalized", relationKind: "predecessor" },
        ],
      })
    );
    expect(plan.length).toBe(1);
    expect(plan[0].kind).toBe("update_related_status");
    expect(plan[0].targetDocumentId).toBe("inv-1");
  });

  it("returns empty plan when no matching rules", () => {
    const plan = planDocumentConsequences(
      makeCtx({ documentType: "delivery_note", targetStatus: "finalized" })
    );
    expect(plan).toHaveLength(0);
  });

  it("returns recalculate_readiness when voiding any supported doc type", () => {
    const plan = planDocumentConsequences(
      makeCtx({ documentType: "expense_receipt", targetStatus: "void" })
    );
    expect(plan.length).toBe(1);
    expect(plan[0].kind).toBe("recalculate_readiness");
  });

  it("returns flag consequence for dunning sent", () => {
    const plan = planDocumentConsequences(
      makeCtx({
        documentType: "dunning",
        targetStatus: "sent",
        relatedDocuments: [
          { documentType: "invoice", documentId: "inv-2", status: "finalized", relationKind: "predecessor" },
        ],
      })
    );
    expect(plan.length).toBe(1);
    expect(plan[0].kind).toBe("set_flag");
    expect(plan[0].metadata?.flag).toBe("overdue");
  });
});

describe("summarizePlannedConsequences", () => {
  it("summarizes correctly", () => {
    const plan = planDocumentConsequences(
      makeCtx({
        targetStatus: "confirmed",
        relatedDocuments: [
          { documentType: "invoice", documentId: "inv-1", status: "finalized", relationKind: "predecessor" },
        ],
      })
    );
    const summary = summarizePlannedConsequences(plan);
    expect(summary.total).toBe(1);
    expect(summary.byKind.update_related_status).toBe(1);
  });
});

describe("dedupePlannedConsequences", () => {
  it("removes duplicate consequences", () => {
    const items: PlannedDocumentConsequence[] = [
      {
        id: "a",
        kind: "set_flag",
        status: "planned",
        executionMode: "sync",
        targetKind: "document",
        targetDocumentType: "invoice",
        targetDocumentId: "inv-1",
        description: "Flag",
        labelKey: "test",
        metadata: { flag: "overdue" },
      },
      {
        id: "b",
        kind: "set_flag",
        status: "planned",
        executionMode: "sync",
        targetKind: "document",
        targetDocumentType: "invoice",
        targetDocumentId: "inv-1",
        description: "Flag dup",
        labelKey: "test",
        metadata: { flag: "overdue" },
      },
    ];
    const result = dedupePlannedConsequences(items);
    expect(result).toHaveLength(1);
  });

  it("keeps distinct consequences", () => {
    const items: PlannedDocumentConsequence[] = [
      {
        id: "a",
        kind: "set_flag",
        status: "planned",
        executionMode: "sync",
        targetKind: "document",
        targetDocumentType: "invoice",
        targetDocumentId: "inv-1",
        description: "Flag 1",
        labelKey: "test",
        metadata: { flag: "overdue" },
      },
      {
        id: "b",
        kind: "update_related_status",
        status: "planned",
        executionMode: "sync",
        targetKind: "document",
        targetDocumentType: "invoice",
        targetDocumentId: "inv-1",
        description: "Update",
        labelKey: "test",
        metadata: { targetStatus: "paid" },
      },
    ];
    const result = dedupePlannedConsequences(items);
    expect(result).toHaveLength(2);
  });
});
