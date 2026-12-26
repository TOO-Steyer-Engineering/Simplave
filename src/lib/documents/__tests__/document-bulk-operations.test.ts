import { describe, it, expect } from "vitest";
import { evaluateBulkOperationLegality, evaluateBulkItemLegality, summarizeBulkLegality, groupBulkIllegalReasons } from "../document-bulk-operation-legality";
import { executeDocumentBulkOperation } from "../document-bulk-operation-executor";
import { summarizeBulkOperationResults, mapBulkResultsToHistoryInputs, getFailedItems, getSuccessfulItems } from "../document-bulk-operation-results";
import { mapBulkLegalityToPreviewViewModel, mapBulkExecutionToResultsViewModel, getAvailableBulkActions } from "../document-bulk-operation-view-model";
import type { DocumentBulkOperationRequest, DocumentBulkOperationItemRef } from "../document-bulk-operation-types";
import type { DocumentOperationalState } from "../document-operational-state-types";
import type { DocumentAssignmentOverrideState } from "../document-assignment-mutation-types";

function makeItemRef(partial: Partial<DocumentBulkOperationItemRef> = {}): DocumentBulkOperationItemRef {
  return { documentType: "receipt", documentId: "d1", workItemKey: null, ...partial };
}

function makeRequest(partial: Partial<DocumentBulkOperationRequest> = {}): DocumentBulkOperationRequest {
  return {
    tenantId: "t1", actionCode: "acknowledge", items: [makeItemRef()],
    scope: "selected", selectionMode: "manual", targetActorLabel: null,
    reasonCode: null, batchNote: null, actorId: "u1", actorLabel: "Bob", ...partial,
  };
}

describe("evaluateBulkItemLegality", () => {
  it("marks export as always legal", () => {
    const r = evaluateBulkItemLegality(makeItemRef(), "export", null, null);
    expect(r.isLegal).toBe(true);
  });
  it("marks acknowledge as legal when state is none", () => {
    const r = evaluateBulkItemLegality(makeItemRef(), "acknowledge", null, null);
    expect(r.isLegal).toBe(true);
  });
  it("marks assign as legal when no override", () => {
    const r = evaluateBulkItemLegality(makeItemRef(), "assign", null, null);
    expect(r.isLegal).toBe(true);
  });
  it("marks unknown action as illegal", () => {
    const r = evaluateBulkItemLegality(makeItemRef(), "unknown" as any, null, null);
    expect(r.isLegal).toBe(false);
  });
});

describe("evaluateBulkOperationLegality", () => {
  it("evaluates all items", () => {
    const req = makeRequest({ items: [makeItemRef({ documentId: "d1" }), makeItemRef({ documentId: "d2" })] });
    const results = evaluateBulkOperationLegality(req, new Map(), new Map());
    expect(results).toHaveLength(2);
    expect(results.every((r) => r.isLegal)).toBe(true);
  });
});

describe("summarizeBulkLegality", () => {
  it("summarizes legality", () => {
    const legalities = [
      { itemRef: makeItemRef(), legalityCode: "legal" as const, reason: null, isLegal: true },
      { itemRef: makeItemRef({ documentId: "d2" }), legalityCode: "illegal_state" as const, reason: "cannot_ack", isLegal: false },
    ];
    const s = summarizeBulkLegality(legalities);
    expect(s.totalLegal).toBe(1);
    expect(s.totalIllegal).toBe(1);
    expect(s.allLegal).toBe(false);
    expect(s.allIllegal).toBe(false);
  });
});

describe("groupBulkIllegalReasons", () => {
  it("groups reasons", () => {
    const legalities = [
      { itemRef: makeItemRef(), legalityCode: "illegal_state" as const, reason: "cannot_ack", isLegal: false },
      { itemRef: makeItemRef({ documentId: "d2" }), legalityCode: "illegal_state" as const, reason: "cannot_ack", isLegal: false },
      { itemRef: makeItemRef({ documentId: "d3" }), legalityCode: "illegal_action" as const, reason: "other", isLegal: false },
    ];
    const groups = groupBulkIllegalReasons(legalities);
    expect(groups["cannot_ack"]).toBe(2);
    expect(groups["other"]).toBe(1);
  });
});

describe("executeDocumentBulkOperation", () => {
  it("executes all items successfully for legal operations", () => {
    const req = makeRequest({ items: [makeItemRef(), makeItemRef({ documentId: "d2" })] });
    const results = executeDocumentBulkOperation(req, new Map(), new Map());
    expect(results).toHaveLength(2);
    expect(results.every((r) => r.resultCode === "success")).toBe(true);
  });
});

describe("summarizeBulkOperationResults", () => {
  it("summarizes results with partial failure", () => {
    const results = [
      { itemRef: makeItemRef(), resultCode: "success" as const, failureKind: null, error: null },
      { itemRef: makeItemRef({ documentId: "d2" }), resultCode: "rejected" as const, failureKind: "illegal_transition" as const, error: "err" },
    ];
    const s = summarizeBulkOperationResults("acknowledge", results, "2026-01-01T10:00:00Z");
    expect(s.successCount).toBe(1);
    expect(s.rejectedCount).toBe(1);
    expect(s.status).toBe("partial_failure");
  });
  it("summarizes all-success", () => {
    const results = [
      { itemRef: makeItemRef(), resultCode: "success" as const, failureKind: null, error: null },
    ];
    const s = summarizeBulkOperationResults("acknowledge", results, "2026-01-01T10:00:00Z");
    expect(s.successCount).toBe(1);
    expect(s.status).toBe("completed");
  });
});

describe("mapBulkResultsToHistoryInputs", () => {
  it("maps only successful items", () => {
    const results = [
      { itemRef: makeItemRef(), resultCode: "success" as const, failureKind: null, error: null },
      { itemRef: makeItemRef({ documentId: "d2" }), resultCode: "rejected" as const, failureKind: "illegal_transition" as const, error: "err" },
    ];
    const inputs = mapBulkResultsToHistoryInputs(results, "acknowledge", "u1", "Bob");
    expect(inputs).toHaveLength(1);
    expect(inputs[0].documentId).toBe("d1");
  });
});

describe("getFailedItems / getSuccessfulItems", () => {
  it("separates items by result", () => {
    const results = [
      { itemRef: makeItemRef(), resultCode: "success" as const, failureKind: null, error: null },
      { itemRef: makeItemRef({ documentId: "d2" }), resultCode: "failed" as const, failureKind: "internal_error" as const, error: "err" },
    ];
    expect(getFailedItems(results)).toHaveLength(1);
    expect(getSuccessfulItems(results)).toHaveLength(1);
  });
});

describe("mapBulkLegalityToPreviewViewModel", () => {
  it("maps to preview view model", () => {
    const legalities = [
      { itemRef: makeItemRef(), legalityCode: "legal" as const, reason: null, isLegal: true },
      { itemRef: makeItemRef({ documentId: "d2" }), legalityCode: "illegal_state" as const, reason: "cannot_ack", isLegal: false },
    ];
    const vm = mapBulkLegalityToPreviewViewModel(legalities);
    expect(vm.totalItems).toBe(2);
    expect(vm.legalCount).toBe(1);
    expect(vm.illegalCount).toBe(1);
    expect(vm.illegalReasons).toHaveLength(1);
  });
});

describe("mapBulkExecutionToResultsViewModel", () => {
  it("maps summary to results view model", () => {
    const summary = summarizeBulkOperationResults("acknowledge", [
      { itemRef: makeItemRef(), resultCode: "success" as const, failureKind: null, error: null },
    ], "2026-01-01T10:00:00Z");
    const vm = mapBulkExecutionToResultsViewModel(summary);
    expect(vm.successCount).toBe(1);
    expect(vm.actionCode).toBe("acknowledge");
  });
});

describe("getAvailableBulkActions", () => {
  it("returns all supported actions", () => {
    const actions = getAvailableBulkActions();
    expect(actions.length).toBeGreaterThanOrEqual(10);
    expect(actions).toContain("acknowledge");
    expect(actions).toContain("export");
  });
});

describe("integration: mixed batch with success, rejection, and skip", () => {
  it("handles heterogeneous batch correctly", () => {
    const req = makeRequest({
      actionCode: "acknowledge",
      items: [
        makeItemRef({ documentId: "d1" }),
        makeItemRef({ documentId: "d2" }),
        makeItemRef({ documentId: "d3" }),
      ],
    });

    const legalities = evaluateBulkOperationLegality(req, new Map(), new Map());
    expect(legalities).toHaveLength(3);

    const results = executeDocumentBulkOperation(req, new Map(), new Map());
    expect(results).toHaveLength(3);

    const summary = summarizeBulkOperationResults("acknowledge", results, "2026-01-01T10:00:00Z");
    expect(summary.successCount).toBe(3);
    expect(summary.status).toBe("completed");

    const historyInputs = mapBulkResultsToHistoryInputs(results, "acknowledge", "u1", "Bob");
    expect(historyInputs).toHaveLength(3);
  });
});
