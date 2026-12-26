/**
 * VPCO-07: Tests for vendor-payment-run-reporting Gap/ LifecycleBucket/ OpsIndicators.
 */

import { describe, it, expect } from "vitest";
import {
  getVendorPaymentRunGapFlags,
  getVendorPaymentRunLifecycleBucket,
  getVendorPaymentRunFinalizationReadiness,
  getVendorPaymentRunOpsIndicators,
  REPORTING_LIFECYCLE_BUCKETS,
} from "../vendor-payment-run-reporting";

function run(overrides: Record<string, unknown> = {}) {
  return {
    status: "exported",
    exportedAt: "2024-01-10T00:00:00Z",
    submittedAt: null,
    executionStatus: "not_submitted" as const,
    finalizedAt: null,
    updatedAt: "2024-01-10T00:00:00Z",
    ...overrides,
  };
}

describe("VPCO: getVendorPaymentRunGapFlags", () => {
  it("validated but not exported", () => {
    const flags = getVendorPaymentRunGapFlags(run({ status: "validated", exportedAt: null }));
    expect(flags.validatedButNotExported).toBe(true);
    expect(flags.exportedButNotSubmitted).toBe(false);
  });

  it("exported but not submitted", () => {
    const flags = getVendorPaymentRunGapFlags(run(), {
      closureStatus: "open",
      finalizationStatus: "not_ready",
      canFinalize: false,
    });
    expect(flags.validatedButNotExported).toBe(false);
    expect(flags.exportedButNotSubmitted).toBe(true);
  });

  it("submitted without execution feedback", () => {
    const flags = getVendorPaymentRunGapFlags(
      run({ executionStatus: "submitted" }),
      {
        closureStatus: "open",
        finalizationStatus: "not_ready",
        canFinalize: false,
        hasSubmissionConfirmation: false,
        hasExecutionOutcome: false,
      }
    );
    expect(flags.submittedWithoutExecutionFeedback).toBe(true);
  });

  it("reconciled not finalized", () => {
    const flags = getVendorPaymentRunGapFlags(
      run({ executionStatus: "executed" }),
      {
        closureStatus: "reconciled",
        finalizationStatus: "ready_to_finalize",
        canFinalize: true,
      }
    );
    expect(flags.reconciledNotFinalized).toBe(true);
  });

  it("finalized run has no reconciledNotFinalized gap", () => {
    const flags = getVendorPaymentRunGapFlags(
      run({ executionStatus: "executed", finalizedAt: "2024-01-15T00:00:00Z" }),
      {
        closureStatus: "reconciled",
        finalizationStatus: "finalized",
        canFinalize: false,
      }
    );
    expect(flags.reconciledNotFinalized).toBe(false);
  });
});

describe("VPCO: getVendorPaymentRunLifecycleBucket", () => {
  it("draft returns draft", () => {
    expect(getVendorPaymentRunLifecycleBucket(run({ status: "draft" }))).toBe("draft");
  });
  it("cancelled returns cancelled", () => {
    expect(getVendorPaymentRunLifecycleBucket(run({ status: "cancelled" }))).toBe("cancelled");
  });
  it("reversed returns reversed", () => {
    expect(getVendorPaymentRunLifecycleBucket(run({ executionStatus: "reversed" }))).toBe("reversed");
  });
  it("finalized returns finalized", () => {
    expect(getVendorPaymentRunLifecycleBucket(run({ finalizedAt: "2024-01-15T00:00:00Z" }))).toBe("finalized");
  });
  it("exported not_submitted returns exported", () => {
    expect(getVendorPaymentRunLifecycleBucket(run())).toBe("exported");
  });
  it("executed with reconciled closure returns executed", () => {
    expect(
      getVendorPaymentRunLifecycleBucket(run({ executionStatus: "executed" }), {
        closureStatus: "reconciled",
      })
    ).toBe("executed");
  });
});

describe("VPCO: getVendorPaymentRunFinalizationReadiness", () => {
  it("canFinalize true returns ready", () => {
    expect(getVendorPaymentRunFinalizationReadiness("ready_to_finalize", true)).toBe("ready");
  });
  it("blocked returns blocked", () => {
    expect(getVendorPaymentRunFinalizationReadiness("blocked", false)).toBe("blocked");
  });
  it("finalized returns not_ready", () => {
    expect(getVendorPaymentRunFinalizationReadiness("finalized", false)).toBe("not_ready");
  });
});

describe("VPCO: getVendorPaymentRunOpsIndicators", () => {
  it("exported not submitted has submission gap", () => {
    const ops = getVendorPaymentRunOpsIndicators(run(), {
      closureStatus: "open",
      canFinalize: false,
      exceptionCount: 0,
    });
    expect(ops.hasSubmissionGap).toBe(true);
  });
  it("ready for finalization when canFinalize", () => {
    const ops = getVendorPaymentRunOpsIndicators(
      run({ executionStatus: "executed" }),
      {
        closureStatus: "reconciled",
        canFinalize: true,
        exceptionCount: 0,
      }
    );
    expect(ops.readyForFinalization).toBe(true);
  });
  it("has open exceptions when exceptionCount > 0", () => {
    const ops = getVendorPaymentRunOpsIndicators(run(), {
      closureStatus: "open",
      canFinalize: false,
      exceptionCount: 2,
    });
    expect(ops.hasOpenExceptions).toBe(true);
  });
});

describe("VPCO: REPORTING_LIFECYCLE_BUCKETS", () => {
  it("contains expected values", () => {
    expect(REPORTING_LIFECYCLE_BUCKETS).toContain("draft");
    expect(REPORTING_LIFECYCLE_BUCKETS).toContain("finalized");
    expect(REPORTING_LIFECYCLE_BUCKETS).toContain("reversed");
  });
});
