/**
 * CBNX-10 / CBNV-08: Tests for company bank account capabilities.
 */

import { describe, it, expect } from "vitest";
import {
  validateSepaCreditorId,
  validateCapabilitiesInput,
  isExportProfileCode,
  isPaymentReferenceRule,
  isRemittanceRule,
} from "../company-bank-capabilities-types";

describe("CBNX-10: Company bank capabilities validation", () => {
  describe("validateSepaCreditorId", () => {
    it("accepts null or empty as valid (optional)", () => {
      expect(validateSepaCreditorId(null).ok).toBe(true);
      expect(validateSepaCreditorId("").ok).toBe(true);
      expect(validateSepaCreditorId("   ").ok).toBe(true);
    });

    it("rejects invalid length", () => {
      const r = validateSepaCreditorId("DE12345");
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toBe("INVALID_SEPA_CREDITOR_ID_LENGTH");
    });

    it("accepts valid creditor ID format", () => {
      const valid = "DE98ZZZ09999999999";
      const r = validateSepaCreditorId(valid);
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.creditorId).toBe("DE98ZZZ09999999999");
    });
  });

  describe("validateCapabilitiesInput", () => {
    it("requires sepa_creditor_id when supports_sepa_direct_debit is true", () => {
      const r = validateCapabilitiesInput(
        { supportsSepaDirectDebit: true, sepaCreditorId: "" },
        true
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toBe("SEPA_CREDITOR_ID_REQUIRED_WHEN_DIRECT_DEBIT");
    });

    it("accepts valid creditor id when direct debit enabled", () => {
      const r = validateCapabilitiesInput(
        { supportsSepaDirectDebit: true, sepaCreditorId: "DE98ZZZ09999999999" },
        true
      );
      expect(r.ok).toBe(true);
    });

    it("allows empty creditor id when direct debit disabled", () => {
      const r = validateCapabilitiesInput(
        { supportsSepaDirectDebit: false, sepaCreditorId: "" },
        false
      );
      expect(r.ok).toBe(true);
    });

    it("CBNV-08: rejects invalid exportProfileCode", () => {
      const r = validateCapabilitiesInput(
        { exportProfileCode: "invalid_code" as never },
        false
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toBe("INVALID_EXPORT_PROFILE_CODE");
    });

    it("CBNV-08: accepts valid exportProfileCode", () => {
      const r = validateCapabilitiesInput(
        { exportProfileCode: "camptix_standard" },
        false
      );
      expect(r.ok).toBe(true);
    });

    it("CBNV-08: rejects invalid paymentReferenceRule", () => {
      const r = validateCapabilitiesInput(
        { paymentReferenceRule: "invalid_rule" as never },
        false
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toBe("INVALID_PAYMENT_REFERENCE_RULE");
    });

    it("CBNV-08: accepts valid paymentReferenceRule", () => {
      const r = validateCapabilitiesInput(
        { paymentReferenceRule: "invoice_number" },
        false
      );
      expect(r.ok).toBe(true);
    });

    it("CBNV-08: rejects invalid remittanceRule", () => {
      const r = validateCapabilitiesInput(
        { remittanceRule: "invalid_rule" as never },
        false
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toBe("INVALID_REMITTANCE_RULE");
    });

    it("CBNV-08: accepts valid remittanceRule", () => {
      const r = validateCapabilitiesInput(
        { remittanceRule: "structured" },
        false
      );
      expect(r.ok).toBe(true);
    });

    it("CBNV-08: allows null for optional enum fields", () => {
      const r = validateCapabilitiesInput(
        { exportProfileCode: null, paymentReferenceRule: null, remittanceRule: null },
        false
      );
      expect(r.ok).toBe(true);
    });
  });

  describe("isExportProfileCode / isPaymentReferenceRule / isRemittanceRule", () => {
    it("CBNV-08: isExportProfileCode accepts only EXPORT_PROFILE_CODES", () => {
      expect(isExportProfileCode("camptix_standard")).toBe(true);
      expect(isExportProfileCode("manual")).toBe(true);
      expect(isExportProfileCode("invalid")).toBe(false);
      expect(isExportProfileCode(null)).toBe(false);
    });

    it("CBNV-08: isPaymentReferenceRule accepts only PAYMENT_REFERENCE_RULES", () => {
      expect(isPaymentReferenceRule("invoice_number")).toBe(true);
      expect(isPaymentReferenceRule("none")).toBe(true);
      expect(isPaymentReferenceRule("invalid")).toBe(false);
    });

    it("CBNV-08: isRemittanceRule accepts only REMITTANCE_RULES", () => {
      expect(isRemittanceRule("structured")).toBe(true);
      expect(isRemittanceRule("hybrid")).toBe(true);
      expect(isRemittanceRule("invalid")).toBe(false);
    });
  });
});
