/**
 * CBNV-08: Tests for company bank readiness (CBNV-05).
 */

import { describe, it, expect } from "vitest";
import { computeReadinessForAccount } from "../company-bank-readiness";

describe("CBNV-08: Company bank readiness", () => {
  const baseAccount = { id: "acc-1", isActive: true };

  describe("customerDocuments", () => {
    it("ready when active and can_use_for_customer_documents", () => {
      const r = computeReadinessForAccount(baseAccount, {
        id: "c1",
        bankAccountId: "acc-1",
        canReceiveIncoming: true,
        canSendOutgoing: true,
        canUseForCustomerDocuments: true,
        canUseForVendorPayments: false,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
        createdAt: "",
        updatedAt: "",
      });
      expect(r.customerDocuments.status).toBe("ready");
    });

    it("blocked when inactive", () => {
      const r = computeReadinessForAccount(
        { ...baseAccount, isActive: false },
        {
          id: "c1",
          bankAccountId: "acc-1",
          canUseForCustomerDocuments: true,
          canUseForVendorPayments: false,
          canReceiveIncoming: true,
          canSendOutgoing: true,
          supportsSepaCreditTransfer: false,
          supportsSepaDirectDebit: false,
          sepaCreditorId: null,
          exportProfileCode: null,
          paymentReferenceRule: null,
          remittanceRule: null,
          createdAt: "",
          updatedAt: "",
        }
      );
      expect(r.customerDocuments.status).toBe("blocked");
    });

    it("not_applicable when can_use_for_customer_documents false", () => {
      const r = computeReadinessForAccount(baseAccount, {
        id: "c1",
        bankAccountId: "acc-1",
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: false,
        canReceiveIncoming: true,
        canSendOutgoing: true,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
        createdAt: "",
        updatedAt: "",
      });
      expect(r.customerDocuments.status).toBe("not_applicable");
    });
  });

  describe("vendorPayments", () => {
    it("ready when active and can_use_for_vendor_payments", () => {
      const r = computeReadinessForAccount(baseAccount, {
        id: "c1",
        bankAccountId: "acc-1",
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: true,
        canReceiveIncoming: true,
        canSendOutgoing: true,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
        createdAt: "",
        updatedAt: "",
      });
      expect(r.vendorPayments.status).toBe("ready");
    });

    it("not_applicable when can_use_for_vendor_payments false", () => {
      const r = computeReadinessForAccount(baseAccount, {
        id: "c1",
        bankAccountId: "acc-1",
        canUseForCustomerDocuments: true,
        canUseForVendorPayments: false,
        canReceiveIncoming: true,
        canSendOutgoing: true,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
        createdAt: "",
        updatedAt: "",
      });
      expect(r.vendorPayments.status).toBe("not_applicable");
    });
  });

  describe("sepaDirectDebit", () => {
    it("blocked when supports_sepa_direct_debit but no creditor id", () => {
      const r = computeReadinessForAccount(baseAccount, {
        id: "c1",
        bankAccountId: "acc-1",
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: false,
        canReceiveIncoming: true,
        canSendOutgoing: true,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: true,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
        createdAt: "",
        updatedAt: "",
      });
      expect(r.sepaDirectDebit.status).toBe("blocked");
      expect(r.sepaDirectDebit.reasons).toContain("missing_sepa_creditor_id");
    });

    it("ready when supports_sepa_direct_debit and creditor id set", () => {
      const r = computeReadinessForAccount(baseAccount, {
        id: "c1",
        bankAccountId: "acc-1",
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: false,
        canReceiveIncoming: true,
        canSendOutgoing: true,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: true,
        sepaCreditorId: "DE98ZZZ09999999999",
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
        createdAt: "",
        updatedAt: "",
      });
      expect(r.sepaDirectDebit.status).toBe("ready");
    });
  });

  describe("exportProfile", () => {
    it("shows warning/prepared_only when exportProfileCode set but no active file export", () => {
      const r = computeReadinessForAccount(baseAccount, {
        id: "c1",
        bankAccountId: "acc-1",
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: false,
        canReceiveIncoming: true,
        canSendOutgoing: true,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: "camptix_standard",
        paymentReferenceRule: null,
        remittanceRule: null,
        createdAt: "",
        updatedAt: "",
      });
      expect(r.exportProfile.status).toBe("warning");
      expect(r.exportProfile.reasons).toContain("prepared_only");
    });

    it("not_applicable when no export profile", () => {
      const r = computeReadinessForAccount(baseAccount, {
        id: "c1",
        bankAccountId: "acc-1",
        canUseForCustomerDocuments: false,
        canUseForVendorPayments: false,
        canReceiveIncoming: true,
        canSendOutgoing: true,
        supportsSepaCreditTransfer: false,
        supportsSepaDirectDebit: false,
        sepaCreditorId: null,
        exportProfileCode: null,
        paymentReferenceRule: null,
        remittanceRule: null,
        createdAt: "",
        updatedAt: "",
      });
      expect(r.exportProfile.status).toBe("not_applicable");
    });
  });
});
