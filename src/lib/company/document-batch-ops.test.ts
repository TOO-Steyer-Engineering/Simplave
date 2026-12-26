import { describe, it, expect } from "vitest";
import {
  checkRetryEligibility,
  checkPreviewRegenerationEligibility,
  checkRevisionBackfillEligibility,
  checkStatusRepairEligibility,
  aggregateBatchResults,
  createBatchResult,
  type BatchEligibilityInput,
} from "./document-batch-ops";

function makeInput(overrides: Partial<BatchEligibilityInput> = {}): BatchEligibilityInput {
  return {
    documentId: "doc-001",
    documentType: "invoice",
    status: "sent",
    revisionNumber: 1,
    hasSnapshot: true,
    hasTemplate: true,
    executionStatus: "failed",
    attemptCount: 1,
    ...overrides,
  };
}

describe("checkRetryEligibility", () => {
  it("eligible for failed with low attempts", () => {
    expect(checkRetryEligibility(makeInput()).eligible).toBe(true);
  });
  it("ineligible for sent status", () => {
    const r = checkRetryEligibility(makeInput({ executionStatus: "sent" }));
    expect(r.eligible).toBe(false);
    expect(r.reason).toBe("status_not_retryable");
  });
  it("ineligible after max attempts", () => {
    const r = checkRetryEligibility(makeInput({ attemptCount: 3 }));
    expect(r.eligible).toBe(false);
    expect(r.reason).toBe("max_attempts_reached");
  });
});

describe("checkPreviewRegenerationEligibility", () => {
  it("eligible with template", () => {
    expect(checkPreviewRegenerationEligibility(makeInput()).eligible).toBe(true);
  });
  it("ineligible without template", () => {
    expect(checkPreviewRegenerationEligibility(makeInput({ hasTemplate: false })).eligible).toBe(false);
  });
});

describe("checkRevisionBackfillEligibility", () => {
  it("eligible when no revision", () => {
    expect(checkRevisionBackfillEligibility(makeInput({ revisionNumber: null })).eligible).toBe(true);
  });
  it("ineligible when already has revision", () => {
    expect(checkRevisionBackfillEligibility(makeInput({ revisionNumber: 1 })).eligible).toBe(false);
  });
});

describe("checkStatusRepairEligibility", () => {
  it("eligible for sent without snapshot", () => {
    expect(checkStatusRepairEligibility(makeInput({ status: "sent", hasSnapshot: false })).eligible).toBe(true);
  });
  it("ineligible when consistent", () => {
    expect(checkStatusRepairEligibility(makeInput({ status: "sent", hasSnapshot: true })).eligible).toBe(false);
  });
});

describe("aggregateBatchResults", () => {
  it("splits eligible and ineligible", () => {
    const results = [
      { documentId: "a", eligible: true, reason: null },
      { documentId: "b", eligible: false, reason: "x" },
    ];
    const agg = aggregateBatchResults("retry_failed_sends", results);
    expect(agg.eligible).toHaveLength(1);
    expect(agg.ineligible).toHaveLength(1);
  });
});

describe("createBatchResult", () => {
  it("creates proper summary", () => {
    const r = createBatchResult("retry_failed_sends", 5, 2, [{ documentId: "x", errorCode: "ERR", message: "fail" }]);
    expect(r.totalEligible).toBe(8);
    expect(r.totalProcessed).toBe(5);
    expect(r.totalFailed).toBe(1);
  });
});
