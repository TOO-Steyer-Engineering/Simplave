import { describe, it, expect } from "vitest";
import {
  executePlannedDocumentConsequences,
  buildDocumentConsequenceSummary,
} from "../document-consequence-executor";
import type { PlannedDocumentConsequence, ExecutedDocumentConsequence } from "../document-chain-enforcement-types";

function makePlanned(overrides: Partial<PlannedDocumentConsequence> = {}): PlannedDocumentConsequence {
  return {
    id: "csq-test",
    kind: "recalculate_readiness",
    status: "planned",
    executionMode: "sync",
    targetKind: "chain",
    targetDocumentType: null,
    targetDocumentId: null,
    description: "Recalculate readiness",
    labelKey: "test",
    metadata: null,
    ...overrides,
  };
}

describe("executePlannedDocumentConsequences", () => {
  it("executes planned consequences and returns summary", async () => {
    const planned = [makePlanned()];
    const summary = await executePlannedDocumentConsequences(
      "receipt", "r-1", "void", planned
    );
    expect(summary.documentType).toBe("receipt");
    expect(summary.documentId).toBe("r-1");
    expect(summary.triggerStatus).toBe("void");
    expect(summary.totalPlanned).toBe(1);
    expect(summary.totalExecuted).toBe(1);
    expect(summary.totalFailed).toBe(0);
    expect(summary.consequences[0].status).toBe("executed");
  });

  it("marks update_related_status as executed when target provided", async () => {
    const planned = [
      makePlanned({
        kind: "update_related_status",
        targetDocumentType: "invoice",
        targetDocumentId: "inv-1",
        metadata: { targetStatus: "paid" },
      }),
    ];
    const summary = await executePlannedDocumentConsequences(
      "payment_confirmation", "pc-1", "confirmed", planned
    );
    expect(summary.totalExecuted).toBe(1);
  });

  it("skips update_related_status when target missing", async () => {
    const planned = [
      makePlanned({ kind: "update_related_status" }),
    ];
    const summary = await executePlannedDocumentConsequences(
      "payment_confirmation", "pc-1", "confirmed", planned
    );
    expect(summary.totalSkipped).toBe(1);
    expect(summary.consequences[0].errorCode).toBe("missing_target");
  });

  it("handles empty planned list", async () => {
    const summary = await executePlannedDocumentConsequences(
      "receipt", "r-1", "void", []
    );
    expect(summary.totalPlanned).toBe(0);
    expect(summary.totalExecuted).toBe(0);
  });
});

describe("buildDocumentConsequenceSummary", () => {
  it("computes correct counts", () => {
    const consequences: ExecutedDocumentConsequence[] = [
      { ...makePlanned(), executedAt: new Date().toISOString(), errorCode: null, errorMessageKey: null, status: "executed" },
      { ...makePlanned({ id: "csq-2" }), executedAt: null, errorCode: "missing_target", errorMessageKey: "test", status: "skipped" },
      { ...makePlanned({ id: "csq-3" }), executedAt: null, errorCode: "execution_error", errorMessageKey: "test", status: "failed" },
    ];
    const summary = buildDocumentConsequenceSummary("receipt", "r-1", "void", consequences);
    expect(summary.totalPlanned).toBe(3);
    expect(summary.totalExecuted).toBe(1);
    expect(summary.totalSkipped).toBe(1);
    expect(summary.totalFailed).toBe(1);
  });
});
