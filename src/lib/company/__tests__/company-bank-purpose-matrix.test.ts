/**
 * CBNV-08: Tests for company bank purpose matrix (CBNV-06).
 */

import { describe, it, expect } from "vitest";
import {
  checkAllowedForCustomerDocuments,
  checkAllowedForVendorPayments,
  checkAllowedForSepaCreditTransfer,
  checkAllowedForSepaDirectDebit,
  checkExportProfileSet,
  PURPOSE_REASON_CODES,
} from "../company-bank-purpose-matrix";

const baseCap = {
  id: "c1",
  bankAccountId: "acc-1",
  canReceiveIncoming: true,
  canSendOutgoing: true,
  createdAt: "",
  updatedAt: "",
};

describe("CBNV-08: Company bank purpose matrix", () => {
  describe("checkAllowedForCustomerDocuments", () => {
    it("ok when canUseForCustomerDocuments true", () => {
      const r = checkAllowedForCustomerDocuments({
        ...baseCap,
        canUseForCustomerDocuments: true,
        canUseForVendorPayments: false,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
      });
      expect(r.ok).toBe(true);
    });

    it("rejects when canUseForCustomerDocuments false", () => {
      const r = checkAllowedForCustomerDocuments({
        ...baseCap,
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: false,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
      });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe(PURPOSE_REASON_CODES.not_allowed_for_customer_documents);
    });

    it("rejects when capabilities null", () => {
      const r = checkAllowedForCustomerDocuments(null);
      expect(r.ok).toBe(false);
    });
  });

  describe("checkAllowedForVendorPayments", () => {
    it("ok when canUseForVendorPayments true", () => {
      const r = checkAllowedForVendorPayments({
        ...baseCap,
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: true,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
      });
      expect(r.ok).toBe(true);
    });

    it("rejects when not allowed for vendor payments", () => {
      const r = checkAllowedForVendorPayments(null);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe(PURPOSE_REASON_CODES.not_allowed_for_vendor_payments);
    });
  });

  describe("checkAllowedForSepaDirectDebit", () => {
    it("rejects when missing sepa_creditor_id", () => {
      const r = checkAllowedForSepaDirectDebit({
        ...baseCap,
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: false,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: true,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
      });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe(PURPOSE_REASON_CODES.missing_sepa_creditor_id);
    });

    it("ok when supports_sepa_direct_debit and creditor id set", () => {
      const r = checkAllowedForSepaDirectDebit({
        ...baseCap,
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: false,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: true,
        sepaCreditorId: "DE98ZZZ09999999999",
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
      });
      expect(r.ok).toBe(true);
    });
  });

  describe("checkExportProfileSet", () => {
    it("returns preparedOnly when profile set (no active file export)", () => {
      const r = checkExportProfileSet({
        ...baseCap,
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: false,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: "camptix_standard",
        paymentReferenceRule: null,
        remittanceRule: null,
      });
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.preparedOnly).toBe(true);
    });

    it("rejects when no export profile", () => {
      const r = checkExportProfileSet({
        ...baseCap,
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: false,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
      });
      expect(r.ok).toBe(false);
    });
  });
});
