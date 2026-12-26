import { describe, it, expect } from "vitest";
import {
  getSignatureConfig,
  isSignatureRequired,
  isSignatureOptional,
  needsExternalSignature,
} from "./document-signature";

describe("getSignatureConfig", () => {
  it("returns required for hr_contract", () => {
    const config = getSignatureConfig("hr_contract");
    expect(config.requirement).toBe("required");
    expect(config.preferredMethod).toBe("manual_wet_signature");
  });

  it("returns not_applicable for invoice", () => {
    expect(getSignatureConfig("invoice").requirement).toBe("not_applicable");
  });

  it("returns optional for offer", () => {
    expect(getSignatureConfig("offer").requirement).toBe("optional");
  });

  it("returns not_applicable for proforma_invoice", () => {
    const config = getSignatureConfig("proforma_invoice");
    expect(config.requirement).toBe("not_applicable");
    expect(config.preferredMethod).toBe("none");
  });

  it("returns not_applicable for receipt", () => {
    const config = getSignatureConfig("receipt");
    expect(config.requirement).toBe("not_applicable");
    expect(config.preferredMethod).toBe("none");
  });

  it("returns not_applicable for expense_receipt", () => {
    const config = getSignatureConfig("expense_receipt");
    expect(config.requirement).toBe("not_applicable");
    expect(config.preferredMethod).toBe("none");
  });

  it("returns not_applicable for payment_confirmation", () => {
    const config = getSignatureConfig("payment_confirmation");
    expect(config.requirement).toBe("not_applicable");
    expect(config.preferredMethod).toBe("none");
  });

  it("returns default for unknown type", () => {
    expect(getSignatureConfig("unknown").requirement).toBe("not_applicable");
  });
});

describe("isSignatureRequired", () => {
  it("true for hr_contract", () => {
    expect(isSignatureRequired("hr_contract")).toBe(true);
  });
  it("false for invoice", () => {
    expect(isSignatureRequired("invoice")).toBe(false);
  });
});

describe("isSignatureOptional", () => {
  it("true for offer", () => {
    expect(isSignatureOptional("offer")).toBe(true);
  });
  it("false for hr_contract (required, not optional)", () => {
    expect(isSignatureOptional("hr_contract")).toBe(false);
  });
});

describe("needsExternalSignature", () => {
  it("true for hr_contract (fallback is external)", () => {
    expect(needsExternalSignature("hr_contract")).toBe(true);
  });
  it("false for invoice", () => {
    expect(needsExternalSignature("invoice")).toBe(false);
  });
  it("false for offer", () => {
    expect(needsExternalSignature("offer")).toBe(false);
  });
});
