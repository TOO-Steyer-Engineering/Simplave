/**
 * VPFO-09: Tests for computeVendorPaymentRunFinalization and related logic.
 */

import { describe, it, expect } from "vitest";
import {
  computeVendorPaymentRunFinalization,
  VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES,
} from "../vendor-payment-run-finalization";
import {
  computeAgingBucket,
  getAgingReferenceDate,
  AGING_BUCKETS,
} from "../vendor-payment-run-reporting";

describe("VPFO: computeVendorPaymentRunFinalization", () => {
  it("returns finalized when finalizedAt is set", () => {
    const result = computeVendorPaymentRunFinalization({
      run: {
        status: "exported",
        executionStatus: "executed",
        finalizedAt: "2024-01-15T12:00:00Z",
        submissionReference: "REF-123",
      },
      items: [{ itemStatus: "included", executionStatus: "executed" }],
      closureStatus: "reconciled",
      hasBlockerExceptions: false,
      unreconciledCount: 0,
    });
    expect(result.status).toBe("finalized");
    expect(result.reasons).toEqual([]);
    expect(result.canFinalize).toBe(false);
    expect(result.canReopenOperationally).toBe(true);
  });

  it("returns blocked when run is cancelled", () => {
    const result = computeVendorPaymentRunFinalization({
      run: { status: "cancelled", executionStatus: "not_submitted", finalizedAt: null },
      items: [],
      closureStatus: "open",
      hasBlockerExceptions: false,
    });
    expect(result.status).toBe("blocked");
    expect(result.reasons).toContain(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.run_cancelled_not_finalizable);
    expect(result.canFinalize).toBe(false);
  });

  it("returns blocked when execution reversed", () => {
    const result = computeVendorPaymentRunFinalization({
      run: {
        status: "exported",
        executionStatus: "reversed",
        finalizedAt: null,
        submissionReference: "REF",
      },
      items: [{ itemStatus: "included", executionStatus: "reversed" }],
      closureStatus: "closed_manual",
      hasBlockerExceptions: false,
    });
    expect(result.status).toBe("blocked");
    expect(result.reasons).toContain(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.run_reversed_not_finalizable);
  });

  it("returns blocked when hasBlockerExceptions", () => {
    const result = computeVendorPaymentRunFinalization({
      run: {
        status: "exported",
        executionStatus: "executed",
        finalizedAt: null,
        submissionReference: "REF",
      },
      items: [{ itemStatus: "included", executionStatus: "executed" }],
      closureStatus: "reconciled",
      hasBlockerExceptions: true,
      unreconciledCount: 0,
    });
    expect(result.status).toBe("blocked");
    expect(result.reasons).toContain(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.unreconciled_exceptions);
  });

  it("returns blocked when closure not resolved (exception)", () => {
    const result = computeVendorPaymentRunFinalization({
      run: {
        status: "exported",
        executionStatus: "executed",
        finalizedAt: null,
        submissionReference: "REF",
      },
      items: [{ itemStatus: "included", executionStatus: "executed" }],
      closureStatus: "exception",
      hasBlockerExceptions: false,
      unreconciledCount: 0,
    });
    expect(result.status).toBe("blocked");
    expect(result.reasons).toContain(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.closure_not_resolved);
  });

  it("returns blocked when submission_reference missing for executed run", () => {
    const result = computeVendorPaymentRunFinalization({
      run: {
        status: "exported",
        executionStatus: "executed",
        finalizedAt: null,
        submissionReference: null,
      },
      items: [{ itemStatus: "included", executionStatus: "executed" }],
      closureStatus: "reconciled",
      hasBlockerExceptions: false,
      unreconciledCount: 0,
    });
    expect(result.status).toBe("blocked");
    expect(result.reasons).toContain(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.missing_submission_reference);
  });

  it("returns blocked when open execution items (pending/submitted)", () => {
    const result = computeVendorPaymentRunFinalization({
      run: {
        status: "exported",
        executionStatus: "partially_executed",
        finalizedAt: null,
        submissionReference: "REF",
      },
      items: [
        { itemStatus: "included", executionStatus: "executed" },
        { itemStatus: "included", executionStatus: "submitted" },
      ],
      closureStatus: "reconciled",
      hasBlockerExceptions: false,
      unreconciledCount: 0,
    });
    expect(result.status).toBe("blocked");
    expect(result.reasons).toContain(VENDOR_PAYMENT_RUN_FINALIZATION_REASON_CODES.open_execution_items);
  });

  it("returns not_ready when draft", () => {
    const result = computeVendorPaymentRunFinalization({
      run: { status: "draft", executionStatus: "not_submitted", finalizedAt: null },
      items: [],
      closureStatus: "open",
      hasBlockerExceptions: false,
    });
    expect(result.status).toBe("not_ready");
    expect(result.canFinalize).toBe(false);
  });

  it("returns ready_to_finalize when reconciled, no blockers, all executed", () => {
    const result = computeVendorPaymentRunFinalization({
      run: {
        status: "exported",
        executionStatus: "executed",
        finalizedAt: null,
        submissionReference: "REF-123",
      },
      items: [{ itemStatus: "included", executionStatus: "executed" }],
      closureStatus: "reconciled",
      hasBlockerExceptions: false,
      unreconciledCount: 0,
    });
    expect(result.status).toBe("ready_to_finalize");
    expect(result.canFinalize).toBe(true);
    expect(result.canReopenOperationally).toBe(false);
  });

  it("returns ready_to_finalize when closed_manual", () => {
    const result = computeVendorPaymentRunFinalization({
      run: {
        status: "exported",
        executionStatus: "executed",
        finalizedAt: null,
        submissionReference: "REF",
      },
      items: [{ itemStatus: "included", executionStatus: "executed" }],
      closureStatus: "closed_manual",
      hasBlockerExceptions: false,
    });
    expect(result.status).toBe("ready_to_finalize");
    expect(result.canFinalize).toBe(true);
  });
});

describe("VPFO: Aging bucket logic (deterministic)", () => {
  const REF_FAR_PAST = "2020-01-01T00:00:00Z";
  const REF_31_DAYS_AGO = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 31);
    return d.toISOString();
  })();
  const REF_9_DAYS_AGO = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 9);
    return d.toISOString();
  })();
  const REF_5_DAYS_AGO = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 5);
    return d.toISOString();
  })();
  const REF_1_DAY_AGO = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString();
  })();
  const REF_NOW = new Date().toISOString();

  it("AGING_BUCKETS contains expected values", () => {
    expect(AGING_BUCKETS).toEqual(["0-2d", "3-7d", "8-30d", ">30d"]);
  });

  it("computeAgingBucket returns >30d for null or very old date", () => {
    expect(computeAgingBucket(null)).toBe(">30d");
    expect(computeAgingBucket(REF_FAR_PAST)).toBe(">30d");
    expect(computeAgingBucket(REF_31_DAYS_AGO)).toBe(">30d");
  });

  it("computeAgingBucket returns 8-30d for 9 days ago", () => {
    expect(computeAgingBucket(REF_9_DAYS_AGO)).toBe("8-30d");
  });

  it("computeAgingBucket returns 3-7d for 5 days ago", () => {
    expect(computeAgingBucket(REF_5_DAYS_AGO)).toBe("3-7d");
  });

  it("computeAgingBucket returns 0-2d for 1 day ago or now", () => {
    expect(computeAgingBucket(REF_1_DAY_AGO)).toBe("0-2d");
    expect(computeAgingBucket(REF_NOW)).toBe("0-2d");
  });

  it("getAgingReferenceDate prefers finalized_at > exported_at > submitted_at > updated_at", () => {
    expect(
      getAgingReferenceDate({
        finalizedAt: "2024-01-10T00:00:00Z",
        exportedAt: "2024-01-09T00:00:00Z",
        submittedAt: "2024-01-08T00:00:00Z",
        updatedAt: "2024-01-07T00:00:00Z",
      })
    ).toBe("2024-01-10T00:00:00Z");
    expect(
      getAgingReferenceDate({
        finalizedAt: null,
        exportedAt: "2024-01-09T00:00:00Z",
        submittedAt: "2024-01-08T00:00:00Z",
        updatedAt: "2024-01-07T00:00:00Z",
      })
    ).toBe("2024-01-09T00:00:00Z");
    expect(
      getAgingReferenceDate({
        finalizedAt: null,
        exportedAt: null,
        submittedAt: "2024-01-08T00:00:00Z",
        updatedAt: "2024-01-07T00:00:00Z",
      })
    ).toBe("2024-01-08T00:00:00Z");
    expect(
      getAgingReferenceDate({
        finalizedAt: null,
        exportedAt: null,
        submittedAt: null,
        updatedAt: "2024-01-07T00:00:00Z",
      })
    ).toBe("2024-01-07T00:00:00Z");
  });
});
