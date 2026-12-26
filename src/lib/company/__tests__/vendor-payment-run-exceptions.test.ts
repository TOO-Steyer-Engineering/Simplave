/**
 * VPCR-09: Tests for exception derivation logic.
 */

import { describe, it, expect } from "vitest";
import {
  VENDOR_PAYMENT_RUN_EXCEPTION_CODES,
  VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS,
} from "../vendor-payment-run-exceptions";

describe("VPCR: Vendor Payment Run Exceptions", () => {
  it("exception codes include all spec types", () => {
    expect(VENDOR_PAYMENT_RUN_EXCEPTION_CODES).toContain("item_failed");
    expect(VENDOR_PAYMENT_RUN_EXCEPTION_CODES).toContain("item_returned");
    expect(VENDOR_PAYMENT_RUN_EXCEPTION_CODES).toContain("unmatched_feedback");
    expect(VENDOR_PAYMENT_RUN_EXCEPTION_CODES).toContain("missing_submission_confirmation");
    expect(VENDOR_PAYMENT_RUN_EXCEPTION_CODES).toContain("partial_execution_mismatch");
    expect(VENDOR_PAYMENT_RUN_EXCEPTION_CODES).toContain("manual_review_required");
  });

  it("every exception code has a label key", () => {
    for (const code of VENDOR_PAYMENT_RUN_EXCEPTION_CODES) {
      expect(VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS[code]).toBeDefined();
      expect(typeof VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS[code]).toBe("string");
      expect(VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS[code]).toContain("vpcr.exception.");
    }
  });
});
