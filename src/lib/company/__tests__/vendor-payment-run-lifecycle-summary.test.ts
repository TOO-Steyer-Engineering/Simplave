/**
 * VPCO-07: Tests for vendor-payment-run-lifecycle-summary.
 */

import { describe, it, expect } from "vitest";
import {
  getVendorPaymentRunLifecycleSummary,
  isVendorPaymentRunMutable,
  canVendorPaymentRunBeSubmitted,
  canVendorPaymentRunBeExecuted,
  canVendorPaymentRunBeReconciled,
  canVendorPaymentRunBeFinalized,
} from "../vendor-payment-run-lifecycle-summary";
import type { VendorPaymentRun } from "../vendor-payment-run-types";

type RunLifecyclePick = Pick<
  VendorPaymentRun,
  | "status"
  | "executionStatus"
  | "finalizedAt"
  | "exportedAt"
  | "submittedAt"
  | "bankSubmissionStatus"
  | "submissionReference"
>;

function run(overrides: Partial<RunLifecyclePick> = {}): RunLifecyclePick {
  return {
    status: "exported",
    executionStatus: "not_submitted",
    finalizedAt: null,
    exportedAt: "2024-01-10T00:00:00Z",
    submittedAt: null,
    bankSubmissionStatus: "not_submitted",
    submissionReference: null,
    ...overrides,
  };
}

describe("VPCO: getVendorPaymentRunLifecycleSummary", () => {
  it("draft run is mutable, not ready for submission", () => {
    const summary = getVendorPaymentRunLifecycleSummary(run({ status: "draft" }), {
      hasExportArtifact: true,
      items: [],
      closureStatus: "open",
      finalizationStatus: "not_ready",
      canFinalize: false,
    });
    expect(summary.lifecycleBucket).toBe("draft");
    expect(summary.isMutable).toBe(true);
    expect(summary.canBeSubmitted).toBe(false);
    expect(summary.isFinalized).toBe(false);
  });

  it("validated but not exported – not mutable when execution locked", () => {
    const summary = getVendorPaymentRunLifecycleSummary(
      run({ status: "validated", executionStatus: "submitted" }),
      {
        hasExportArtifact: false,
        items: [{ itemStatus: "included", executionStatus: "submitted" as const }],
        closureStatus: "open",
        finalizationStatus: "not_ready",
        canFinalize: false,
      }
    );
    expect(summary.isExecutionLocked).toBe(true);
    expect(summary.isMutable).toBe(false);
  });

  it("exported, not submitted – can be submitted with artifact", () => {
    const summary = getVendorPaymentRunLifecycleSummary(run(), {
      hasExportArtifact: true,
      items: [{ itemStatus: "included", executionStatus: "pending" as const }],
      closureStatus: "open",
      finalizationStatus: "not_ready",
      canFinalize: false,
    });
    expect(summary.lifecycleBucket).toBe("exported");
    expect(summary.canBeSubmitted).toBe(true);
  });

  it("finalized run – can reopen, not mutable", () => {
    const summary = getVendorPaymentRunLifecycleSummary(
      run({ finalizedAt: "2024-01-15T00:00:00Z" }),
      {
        hasExportArtifact: true,
        items: [{ itemStatus: "included", executionStatus: "executed" as const }],
        closureStatus: "reconciled",
        finalizationStatus: "finalized",
        canFinalize: false,
      }
    );
    expect(summary.lifecycleBucket).toBe("finalized");
    expect(summary.isFinalized).toBe(true);
    expect(summary.isMutable).toBe(false);
  });

  it("reconciled run – ready for finalization", () => {
    const summary = getVendorPaymentRunLifecycleSummary(
      run({
        executionStatus: "executed",
        submissionReference: "REF-123",
      }),
      {
        hasExportArtifact: true,
        items: [{ itemStatus: "included", executionStatus: "executed" as const }],
        closureStatus: "reconciled",
        finalizationStatus: "ready_to_finalize",
        canFinalize: true,
      }
    );
    expect(summary.lifecycleBucket).toBe("reconciled");
    expect(summary.canBeFinalized).toBe(true);
  });

  it("cancelled run has lifecycle bucket cancelled", () => {
    const summary = getVendorPaymentRunLifecycleSummary(run({ status: "cancelled" }), {
      hasExportArtifact: false,
      items: [],
      closureStatus: "open",
      finalizationStatus: "blocked",
      canFinalize: false,
    });
    expect(summary.lifecycleBucket).toBe("cancelled");
    expect(summary.isMutable).toBe(false);
  });
});

describe("VPCO: isVendorPaymentRunMutable", () => {
  it("draft is mutable", () => {
    expect(isVendorPaymentRunMutable({ status: "draft" }, false)).toBe(true);
  });
  it("validated not locked is mutable", () => {
    expect(isVendorPaymentRunMutable({ status: "validated" }, false)).toBe(true);
  });
  it("validated locked is not mutable", () => {
    expect(isVendorPaymentRunMutable({ status: "validated" }, true)).toBe(false);
  });
  it("cancelled is not mutable", () => {
    expect(isVendorPaymentRunMutable({ status: "cancelled" }, false)).toBe(false);
  });
});

describe("VPCO: canVendorPaymentRunBeSubmitted", () => {
  it("validated with artifact can submit", () => {
    expect(canVendorPaymentRunBeSubmitted({ status: "validated", executionStatus: "not_submitted" }, true)).toBe(true);
  });
  it("already submitted cannot submit again", () => {
    expect(canVendorPaymentRunBeSubmitted({ status: "exported", executionStatus: "submitted" }, true)).toBe(false);
  });
  it("draft cannot submit", () => {
    expect(canVendorPaymentRunBeSubmitted({ status: "draft", executionStatus: "not_submitted" }, true)).toBe(false);
  });
});

describe("VPCO: canVendorPaymentRunBeReconciled", () => {
  it("submitted run can be reconciled when not finalized", () => {
    expect(canVendorPaymentRunBeReconciled({ executionStatus: "submitted", finalizedAt: null })).toBe(true);
  });
  it("finalized run cannot be reconciled", () => {
    expect(canVendorPaymentRunBeReconciled({ executionStatus: "executed", finalizedAt: "2024-01-15T00:00:00Z" })).toBe(false);
  });
  it("not_submitted cannot be reconciled", () => {
    expect(canVendorPaymentRunBeReconciled({ executionStatus: "not_submitted", finalizedAt: null })).toBe(false);
  });
});

describe("VPCO: canVendorPaymentRunBeFinalized", () => {
  it("passes through canFinalize from context", () => {
    expect(canVendorPaymentRunBeFinalized(true)).toBe(true);
    expect(canVendorPaymentRunBeFinalized(false)).toBe(false);
  });
});
