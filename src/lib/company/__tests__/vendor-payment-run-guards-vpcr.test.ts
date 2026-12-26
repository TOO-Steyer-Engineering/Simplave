/**
 * VPCR-09: Tests for guard integration with open/exceptions reconciliation.
 * VPGH-09C: Governance-pending guard tests.
 */

import { describe, it, expect } from "vitest";
import {
  evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange,
  evaluateGovernancePendingRunsBlockAccountChange,
  COMPANY_BANK_ERROR_KEYS,
} from "../company-bank-guards";

describe("VPGH: evaluateGovernancePendingRunsBlockAccountChange", () => {
  it("returns null when no governance-pending runs", () => {
    expect(evaluateGovernancePendingRunsBlockAccountChange(0)).toBeNull();
  });

  it("returns governancePendingRunsBlockAccountChange when count > 0", () => {
    const result = evaluateGovernancePendingRunsBlockAccountChange(1);
    expect(result).toBe(COMPANY_BANK_ERROR_KEYS.governancePendingRunsBlockAccountChange);
  });

  it("blocks for any positive count (waiting_first_approval scenario)", () => {
    expect(evaluateGovernancePendingRunsBlockAccountChange(1)).toBe(
      COMPANY_BANK_ERROR_KEYS.governancePendingRunsBlockAccountChange
    );
  });

  it("blocks for any positive count (waiting_second_approval scenario)", () => {
    expect(evaluateGovernancePendingRunsBlockAccountChange(2)).toBe(
      COMPANY_BANK_ERROR_KEYS.governancePendingRunsBlockAccountChange
    );
  });

  it("Reason-Code ist strikt governancePendingRunsBlockAccountChange", () => {
    const key = evaluateGovernancePendingRunsBlockAccountChange(1);
    expect(typeof key).toBe("string");
    expect(key).toBe("governancePendingRunsBlockAccountChange");
  });

  it("submitted/finalized => count 0 => kein Blocker über diesen Guard", () => {
    expect(evaluateGovernancePendingRunsBlockAccountChange(0)).toBeNull();
  });
});

describe("VPCR: evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange", () => {
  it("returns null when no failed/returned runs", () => {
    const result = evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange(0);
    expect(result).toBeNull();
  });

  it("returns unresolvedVendorPaymentExceptions when count > 0", () => {
    const result = evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange(1);
    expect(result).toBe(COMPANY_BANK_ERROR_KEYS.unresolvedVendorPaymentExceptions);
  });

  it("blocks for any positive count", () => {
    expect(evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange(2)).toBe(
      COMPANY_BANK_ERROR_KEYS.unresolvedVendorPaymentExceptions
    );
  });
});
