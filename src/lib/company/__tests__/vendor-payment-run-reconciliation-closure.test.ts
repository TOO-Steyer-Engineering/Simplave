/**
 * VPCR-09: Tests for reconciliation closure and exception logic.
 */

import { describe, it, expect } from "vitest";
import {
  computeVendorPaymentRunReconciliationClosure,
  RECONCILIATION_CLOSURE_STATUSES,
  RECONCILIATION_CLOSURE_REASON_CODES,
} from "../vendor-payment-run-reconciliation-closure";
import type { ReconciliationRunSummary, ReconciliationItemSummary } from "../vendor-payment-run-reconciliation-types";

function runSummary(overrides: Partial<ReconciliationRunSummary> = {}): ReconciliationRunSummary {
  return {
    runId: "run-1",
    hasSubmissionConfirmation: false,
    lastSubmissionConfirmationAt: null,
    confirmedCount: 0,
    failedCount: 0,
    rejectedCount: 0,
    returnedCount: 0,
    unreconciledCount: 0,
    items: [],
    events: [],
    ...overrides,
  };
}

function itemSummary(
  itemId: string,
  lastOutcome: ReconciliationItemSummary["lastOutcome"],
  overrides: Partial<ReconciliationItemSummary> = {}
): ReconciliationItemSummary {
  return {
    itemId,
    lastOutcome,
    lastEventAt: null,
    confirmedCount: 0,
    failedCount: 0,
    rejectedCount: 0,
    returnedCount: 0,
    events: [],
    ...overrides,
  };
}

describe("VPCR: computeVendorPaymentRunReconciliationClosure", () => {
  it("returns open when no items and no reconciliation", () => {
    const result = computeVendorPaymentRunReconciliationClosure({
      run: { status: "validated", executionStatus: "not_submitted" },
      items: [],
      reconciliationSummary: runSummary(),
    });
    expect(result.status).toBe("open");
    expect(result.reasonCodes).toEqual([]);
  });

  it("returns open when included items unreconciled", () => {
    const result = computeVendorPaymentRunReconciliationClosure({
      run: { status: "exported", executionStatus: "not_submitted" },
      items: [
        { itemStatus: "included", executionStatus: "pending" },
      ],
      reconciliationSummary: runSummary({
        unreconciledCount: 1,
        items: [itemSummary("i1", "unreconciled")],
      }),
    });
    expect(result.status).toBe("open");
    expect(result.reasonCodes).toContain(RECONCILIATION_CLOSURE_REASON_CODES.unreconciled_items);
  });

  it("returns partially_reconciled when some reconciled, some not", () => {
    const result = computeVendorPaymentRunReconciliationClosure({
      run: { status: "exported", executionStatus: "executed" },
      items: [
        { itemStatus: "included", executionStatus: "executed" },
        { itemStatus: "included", executionStatus: "executed" },
      ],
      reconciliationSummary: runSummary({
        unreconciledCount: 1,
        confirmedCount: 1,
        hasSubmissionConfirmation: true,
        items: [
          itemSummary("i1", "confirmed"),
          itemSummary("i2", "unreconciled"),
        ],
      }),
    });
    expect(result.status).toBe("partially_reconciled");
    expect(result.reasonCodes).toContain(RECONCILIATION_CLOSURE_REASON_CODES.unreconciled_items);
  });

  it("returns reconciled when all included items reconciled", () => {
    const result = computeVendorPaymentRunReconciliationClosure({
      run: { status: "exported", executionStatus: "executed" },
      items: [
        { itemStatus: "included", executionStatus: "executed" },
      ],
      reconciliationSummary: runSummary({
        unreconciledCount: 0,
        confirmedCount: 1,
        hasSubmissionConfirmation: true,
        items: [itemSummary("i1", "confirmed")],
      }),
    });
    expect(result.status).toBe("reconciled");
    expect(result.reasonCodes).toEqual([]);
  });

  it("returns exception when returned items present", () => {
    const result = computeVendorPaymentRunReconciliationClosure({
      run: { status: "exported", executionStatus: "executed" },
      items: [{ itemStatus: "included", executionStatus: "executed" }],
      reconciliationSummary: runSummary({
        returnedCount: 1,
        items: [itemSummary("i1", "returned")],
      }),
    });
    expect(result.status).toBe("exception");
    expect(result.reasonCodes).toContain(RECONCILIATION_CLOSURE_REASON_CODES.returned_items_present);
  });

  it("returns exception when failed items present", () => {
    const result = computeVendorPaymentRunReconciliationClosure({
      run: { status: "exported", executionStatus: "partially_executed" },
      items: [{ itemStatus: "included", executionStatus: "failed" }],
      reconciliationSummary: runSummary({
        failedCount: 1,
        items: [itemSummary("i1", "failed")],
      }),
    });
    expect(result.status).toBe("exception");
    expect(result.reasonCodes).toContain(RECONCILIATION_CLOSURE_REASON_CODES.failed_items_present);
  });

  it("returns exception when hasBlockerExceptions", () => {
    const result = computeVendorPaymentRunReconciliationClosure({
      run: { status: "exported", executionStatus: "executed" },
      items: [],
      reconciliationSummary: runSummary({ unreconciledCount: 0 }),
      hasBlockerExceptions: true,
    });
    expect(result.status).toBe("exception");
  });

  it("returns exception when hasUnmatchedFeedback", () => {
    const result = computeVendorPaymentRunReconciliationClosure({
      run: { status: "exported", executionStatus: "submitted" },
      items: [],
      reconciliationSummary: runSummary(),
      hasUnmatchedFeedback: true,
    });
    expect(result.status).toBe("exception");
    expect(result.reasonCodes).toContain(RECONCILIATION_CLOSURE_REASON_CODES.unmatched_feedback_present);
  });

  it("returns closed_manual when manualClosedAt and no blocker exceptions", () => {
    const result = computeVendorPaymentRunReconciliationClosure({
      run: {
        status: "exported",
        executionStatus: "executed",
        manualClosedAt: "2024-01-01T00:00:00Z",
        manualClosedBy: "user-1",
        manualCloseResolutionNote: "Abgeschlossen nach Rücksprache",
      },
      items: [],
      reconciliationSummary: runSummary(),
      hasBlockerExceptions: false,
    });
    expect(result.status).toBe("closed_manual");
    expect(result.reasonCodes).toContain(RECONCILIATION_CLOSURE_REASON_CODES.manually_closed);
  });

  it("returns exception (not closed_manual) when manualClosedAt but hasBlockerExceptions", () => {
    const result = computeVendorPaymentRunReconciliationClosure({
      run: {
        status: "exported",
        executionStatus: "executed",
        manualClosedAt: "2024-01-01T00:00:00Z",
        manualClosedBy: "user-1",
        manualCloseResolutionNote: "Abgeschlossen",
      },
      items: [{ itemStatus: "included", executionStatus: "failed" }],
      reconciliationSummary: runSummary({ failedCount: 1, items: [itemSummary("i1", "failed")] }),
      hasBlockerExceptions: true,
    });
    expect(result.status).toBe("exception");
    expect(result.status).not.toBe("closed_manual");
  });
});

describe("VPCR: Closure status values", () => {
  it("RECONCILIATION_CLOSURE_STATUSES contains all spec values", () => {
    expect(RECONCILIATION_CLOSURE_STATUSES).toContain("open");
    expect(RECONCILIATION_CLOSURE_STATUSES).toContain("partially_reconciled");
    expect(RECONCILIATION_CLOSURE_STATUSES).toContain("reconciled");
    expect(RECONCILIATION_CLOSURE_STATUSES).toContain("exception");
    expect(RECONCILIATION_CLOSURE_STATUSES).toContain("closed_manual");
  });

  it("RECONCILIATION_CLOSURE_REASON_CODES contains standard codes", () => {
    expect(RECONCILIATION_CLOSURE_REASON_CODES).toHaveProperty("unreconciled_items");
    expect(RECONCILIATION_CLOSURE_REASON_CODES).toHaveProperty("returned_items_present");
    expect(RECONCILIATION_CLOSURE_REASON_CODES).toHaveProperty("failed_items_present");
    expect(RECONCILIATION_CLOSURE_REASON_CODES).toHaveProperty("manually_closed");
  });
});
