/**
 * VPEL-07: Tests für Execution Lifecycle, Guards, Readiness.
 * Unit-Tests für canSubmit, execution lock, failure/reversal reason, status aggregation.
 */

import { describe, it, expect } from "vitest";
import {
  isVendorPaymentRunExecutionLocked,
  canSubmitVendorPaymentRun,
  isSepaGovernanceSatisfiedForExecutionSubmit,
  canMarkVendorPaymentRunExecuted,
  canMarkVendorPaymentRunFailed,
  canReverseVendorPaymentRun,
  deriveVendorPaymentRunExecutionSummary,
  VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS,
} from "../vendor-payment-run-execution-lifecycle";
import { computeReadinessForAccount } from "../company-bank-readiness";
import { READINESS_REASONS } from "../company-bank-readiness";

describe("VPEL Submit Guard", () => {
  it("canSubmit only with validated/exported + export artifact", () => {
    expect(canSubmitVendorPaymentRun({ status: "validated", executionStatus: "not_submitted" }, true)).toBe(true);
    expect(canSubmitVendorPaymentRun({ status: "exported", executionStatus: "not_submitted" }, true)).toBe(true);
    expect(canSubmitVendorPaymentRun({ status: "draft", executionStatus: "not_submitted" }, true)).toBe(false);
    expect(canSubmitVendorPaymentRun({ status: "validated", executionStatus: "not_submitted" }, false)).toBe(false);
    expect(canSubmitVendorPaymentRun({ status: "validated", executionStatus: "submitted" }, true)).toBe(false);
  });

  it("canSubmit requires export artifact", () => {
    expect(canSubmitVendorPaymentRun({ status: "validated", executionStatus: "not_submitted" }, false)).toBe(false);
    expect(canSubmitVendorPaymentRun({ status: "exported", executionStatus: "not_submitted" }, false)).toBe(false);
  });

  it("VPG1-01: SEPA governance blocks execution submit until approved and released", () => {
    const run = { status: "validated" as const, executionStatus: "not_submitted" as const };
    expect(isSepaGovernanceSatisfiedForExecutionSubmit(null)).toBe(true);
    expect(isSepaGovernanceSatisfiedForExecutionSubmit({ approvalStatus: "pending", isReleased: false })).toBe(false);
    expect(isSepaGovernanceSatisfiedForExecutionSubmit({ approvalStatus: "approved", isReleased: false })).toBe(false);
    expect(isSepaGovernanceSatisfiedForExecutionSubmit({ approvalStatus: "approved", isReleased: true })).toBe(true);
    expect(isSepaGovernanceSatisfiedForExecutionSubmit({ approvalStatus: "rejected", isReleased: false })).toBe(false);
    expect(canSubmitVendorPaymentRun(run, true, null)).toBe(true);
    expect(
      canSubmitVendorPaymentRun(run, true, { approvalStatus: "pending", isReleased: false })
    ).toBe(false);
    expect(
      canSubmitVendorPaymentRun(run, true, { approvalStatus: "approved", isReleased: true })
    ).toBe(true);
  });

  it("VPG1-01: executionSubmitGovernanceBlocked error key is defined", () => {
    expect(VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.executionSubmitGovernanceBlocked).toBe(
      "executionSubmitGovernanceBlocked"
    );
  });
});

describe("VPEL Execution Lock Guard", () => {
  it("execution locked when submitted or beyond", () => {
    expect(isVendorPaymentRunExecutionLocked({ executionStatus: "not_submitted" })).toBe(false);
    expect(isVendorPaymentRunExecutionLocked({ executionStatus: "submitted" })).toBe(true);
    expect(isVendorPaymentRunExecutionLocked({ executionStatus: "partially_executed" })).toBe(true);
    expect(isVendorPaymentRunExecutionLocked({ executionStatus: "executed" })).toBe(true);
    expect(isVendorPaymentRunExecutionLocked({ executionStatus: "failed" })).toBe(true);
    expect(isVendorPaymentRunExecutionLocked({ executionStatus: "reversed" })).toBe(true);
  });
});

describe("VPEL failure_reason required", () => {
  it("VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS has failureReasonRequired", () => {
    expect(VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.failureReasonRequired).toBe("failureReasonRequired");
  });
});

describe("VPEL reversal_reason required", () => {
  it("VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS has reversalReasonRequired", () => {
    expect(VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.reversalReasonRequired).toBe("reversalReasonRequired");
  });
});

describe("VPEL canMarkVendorPaymentRunExecuted", () => {
  it("can mark executed only when all included items executed", () => {
    const run = { executionStatus: "submitted" as const };
    expect(canMarkVendorPaymentRunExecuted(run, [])).toBe(false);
    expect(
      canMarkVendorPaymentRunExecuted(run, [
        { itemStatus: "included", executionStatus: "submitted" },
      ])
    ).toBe(false);
    expect(
      canMarkVendorPaymentRunExecuted(run, [
        { itemStatus: "included", executionStatus: "executed" },
      ])
    ).toBe(true);
    expect(
      canMarkVendorPaymentRunExecuted(run, [
        { itemStatus: "included", executionStatus: "executed" },
        { itemStatus: "included", executionStatus: "submitted" },
      ])
    ).toBe(false);
  });
});

describe("VPEL canMarkVendorPaymentRunFailed", () => {
  it("can mark failed only when at least one failed and none pending", () => {
    const run = { executionStatus: "submitted" as const };
    expect(
      canMarkVendorPaymentRunFailed(run, [
        { itemStatus: "included", executionStatus: "submitted" },
      ])
    ).toBe(false);
    expect(
      canMarkVendorPaymentRunFailed(run, [
        { itemStatus: "included", executionStatus: "failed" },
        { itemStatus: "included", executionStatus: "executed" },
      ])
    ).toBe(true);
  });
});

describe("VPEL canReverseVendorPaymentRun", () => {
  it("can reverse when run is submitted/partially_executed/executed/failed", () => {
    expect(canReverseVendorPaymentRun({ executionStatus: "not_submitted" })).toBe(false);
    expect(canReverseVendorPaymentRun({ executionStatus: "submitted" })).toBe(true);
    expect(canReverseVendorPaymentRun({ executionStatus: "partially_executed" })).toBe(true);
    expect(canReverseVendorPaymentRun({ executionStatus: "executed" })).toBe(true);
    expect(canReverseVendorPaymentRun({ executionStatus: "failed" })).toBe(true);
    expect(canReverseVendorPaymentRun({ executionStatus: "reversed" })).toBe(false);
  });
});

describe("VPEL Run/Item Status Aggregation", () => {
  it("deriveVendorPaymentRunExecutionSummary aggregates item execution statuses", () => {
    const items = [
      { itemStatus: "included", executionStatus: "pending" as const },
      { itemStatus: "included", executionStatus: "executed" as const },
      { itemStatus: "included", executionStatus: "executed" as const },
    ];
    const r = deriveVendorPaymentRunExecutionSummary(items);
    expect(r.pending).toBe(1);
    expect(r.executed).toBe(2);
    expect(r.executionStatus).toBe("partially_executed");
  });

  it("all executed => executionStatus executed", () => {
    const items = [
      { itemStatus: "included", executionStatus: "executed" as const },
      { itemStatus: "included", executionStatus: "executed" as const },
    ];
    const r = deriveVendorPaymentRunExecutionSummary(items);
    expect(r.executionStatus).toBe("executed");
  });

  it("all failed => executionStatus failed", () => {
    const items = [{ itemStatus: "included", executionStatus: "failed" as const }];
    const r = deriveVendorPaymentRunExecutionSummary(items);
    expect(r.executionStatus).toBe("failed");
  });

  it("skips excluded items", () => {
    const items = [
      { itemStatus: "skipped", executionStatus: "executed" as const },
      { itemStatus: "included", executionStatus: "executed" as const },
    ];
    const r = deriveVendorPaymentRunExecutionSummary(items);
    expect(r.executed).toBe(1);
  });
});

describe("VPEL Readiness prepared_only warning", () => {
  const minimalCapabilities = {
    id: "cap-1",
    bankAccountId: "acc-1",
    canUseForCustomerDocuments: false,
    canUseForVendorPayments: true,
    canReceiveIncoming: false,
    canSendOutgoing: false,
    supportsSepaCreditTransfer: false,
    supportsSepaDirectDebit: false,
    exportProfileCode: "manual",
    sepaCreditorId: null,
    paymentReferenceRule: null,
    remittanceRule: null,
    createdAt: "",
    updatedAt: "",
  } as import("../company-bank-capabilities-types").CompanyBankAccountCapabilities;

  it("exportProfile is warning with prepared_only when no active file export", () => {
    const account = { id: "acc-1", isActive: true };
    const readiness = computeReadinessForAccount(account, minimalCapabilities);
    expect(readiness.exportProfile.status).toBe("warning");
    expect(readiness.exportProfile.reasons).toContain(READINESS_REASONS.prepared_only);
  });

  it("vendorPaymentExecution reflects prepared when exportProfile prepared_only", () => {
    const account = { id: "acc-1", isActive: true };
    const readiness = computeReadinessForAccount(account, minimalCapabilities);
    expect(readiness.vendorPaymentExecution.status).toBe("warning");
    expect(readiness.vendorPaymentExecution.reasons).toContain(READINESS_REASONS.prepared_only);
  });
});
