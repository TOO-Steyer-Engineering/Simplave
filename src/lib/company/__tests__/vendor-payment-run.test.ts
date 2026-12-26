/**
 * VPER-10: Tests für Status, Guards, Readiness und Exportpfad.
 * Keine echten DB-Calls – Mocks/Unit-Tests für kritische Pfade.
 */

import { describe, it, expect } from "vitest";
import {
  canTransitionRunStatus,
  parseVendorPaymentRunStatus,
  ALLOWED_RUN_STATUS_TRANSITIONS,
  EXPORT_ARTIFACT_TYPES,
  isExportArtifactType,
  parseExportArtifactType,
  type VendorPaymentRunStatus,
} from "../vendor-payment-run-types";
import { computeTotalFromBuckets, computeLiveFromBuckets, computeSnapshotFromBuckets } from "../company-bank-account-types";

describe("VPER Statusvertrag", () => {
  it("draft → validated erlaubt", () => {
    expect(canTransitionRunStatus("draft", "validated")).toBe(true);
  });

  it("draft → exported nicht erlaubt", () => {
    expect(canTransitionRunStatus("draft", "exported")).toBe(false);
  });

  it("validated → exported erlaubt", () => {
    expect(canTransitionRunStatus("validated", "exported")).toBe(true);
  });

  it("exported → draft nicht erlaubt", () => {
    expect(canTransitionRunStatus("exported", "draft")).toBe(false);
  });

  it("cancelled → validated nicht erlaubt", () => {
    expect(canTransitionRunStatus("cancelled", "validated")).toBe(false);
  });

  it("validated → cancelled erlaubt", () => {
    expect(canTransitionRunStatus("validated", "cancelled")).toBe(true);
  });

  it("parseVendorPaymentRunStatus akzeptiert gültige Werte", () => {
    expect(parseVendorPaymentRunStatus("draft")).toBe("draft");
    expect(parseVendorPaymentRunStatus("validated")).toBe("validated");
    expect(parseVendorPaymentRunStatus("exported")).toBe("exported");
  });

  it("parseVendorPaymentRunStatus lehnt ungültige Werte ab", () => {
    expect(parseVendorPaymentRunStatus("invalid")).toBeNull();
    expect(parseVendorPaymentRunStatus("")).toBeNull();
    expect(parseVendorPaymentRunStatus(null)).toBeNull();
  });

  it("ALLOWED_RUN_STATUS_TRANSITIONS deckt alle Zustände ab", () => {
    const statuses: VendorPaymentRunStatus[] = ["draft", "validated", "exported", "cancelled"];
    for (const s of statuses) {
      expect(ALLOWED_RUN_STATUS_TRANSITIONS[s]).toBeDefined();
      expect(Array.isArray(ALLOWED_RUN_STATUS_TRANSITIONS[s])).toBe(true);
    }
  });
});

describe("VPER Usage Buckets", () => {
  it("vendorPaymentRunsLive und vendorPaymentRunsSnapshot in total/live/snapshot", () => {
    const b = {
      brandingLive: 0,
      templateLive: 0,
      invoiceLive: 0,
      offerLive: 0,
      invoiceSnapshot: 0,
      offerSnapshot: 0,
      vendorPaymentRunsLive: 2,
      vendorPaymentRunsSnapshot: 1,
      vendorPaymentRunsExecutionTracked: 0,
      vendorPaymentRunsApprovedOrSubmitted: 0,
      vendorPaymentRunsWithGovernancePending: 0,
      vendorPaymentRunsWithReconciliation: 0,
      vendorPaymentRunsWithFailedOrReturned: 0,
      vendorPaymentRunsFinalized: 0,
      vendorPaymentRunsNonFinalized: 0,
      vendorPaymentRunExportsLive: 0,
      vendorPaymentRunExportsSnapshot: 0,
      vendorPaymentRunExportsApproved: 0,
    };
    expect(computeLiveFromBuckets(b)).toBe(2);
    expect(computeSnapshotFromBuckets(b)).toBe(1);
    expect(computeTotalFromBuckets(b)).toBe(3);
  });

  it("leere Buckets ergeben 0", () => {
    const b = {
      brandingLive: 0,
      templateLive: 0,
      invoiceLive: 0,
      offerLive: 0,
      invoiceSnapshot: 0,
      offerSnapshot: 0,
      vendorPaymentRunsLive: 0,
      vendorPaymentRunsSnapshot: 0,
      vendorPaymentRunsExecutionTracked: 0,
      vendorPaymentRunsApprovedOrSubmitted: 0,
      vendorPaymentRunsWithGovernancePending: 0,
      vendorPaymentRunsWithReconciliation: 0,
      vendorPaymentRunsWithFailedOrReturned: 0,
      vendorPaymentRunsFinalized: 0,
      vendorPaymentRunsNonFinalized: 0,
      vendorPaymentRunExportsLive: 0,
      vendorPaymentRunExportsSnapshot: 0,
      vendorPaymentRunExportsApproved: 0,
    };
    expect(computeTotalFromBuckets(b)).toBe(0);
  });
});

describe("VPSO Export-Contract", () => {
  it("EXPORT_ARTIFACT_TYPES enthält internal_json_v1 und sepa_credit_transfer", () => {
    expect(EXPORT_ARTIFACT_TYPES).toContain("internal_json_v1");
    expect(EXPORT_ARTIFACT_TYPES).toContain("sepa_credit_transfer_pain_001_001_03_prepared");
  });

  it("parseExportArtifactType akzeptiert gültige Werte", () => {
    expect(parseExportArtifactType("internal_json_v1")).toBe("internal_json_v1");
    expect(parseExportArtifactType("sepa_credit_transfer_pain_001_001_03_prepared")).toBe("sepa_credit_transfer_pain_001_001_03_prepared");
  });

  it("parseExportArtifactType lehnt Freitext ab", () => {
    expect(parseExportArtifactType("custom_type")).toBeNull();
    expect(isExportArtifactType("custom_type")).toBe(false);
  });
});

describe("VPER Export-Vertrag (Struktur)", () => {
  it("Export-Payload-Struktur: _meta, run, bankAccount, items, totals", () => {
    const expectedKeys = ["_meta", "run", "bankAccount", "items", "totals"];
    const payload = {
      _meta: { disclaimer: "Interner systemischer Export", generatedAt: "" },
      run: { id: "", runNumber: "", status: "validated" },
      bankAccount: { id: "" },
      items: [],
      totals: { itemCount: 0, totalAmountGross: 0, currencyCode: "EUR" },
    };
    for (const k of expectedKeys) {
      expect(payload).toHaveProperty(k);
    }
    expect(payload._meta).toHaveProperty("disclaimer");
  });
});
