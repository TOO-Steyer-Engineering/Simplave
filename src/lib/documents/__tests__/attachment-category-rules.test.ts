import { describe, it, expect } from "vitest";
import {
  getAttachmentRuleSet,
  getAttachmentRequirementDefinitions,
  isAttachmentCategoryAllowed,
  getDefaultAttachmentCategory,
} from "../attachment-category-rules";

describe("getAttachmentRuleSet", () => {
  it("returns a rule set for each of the 6 integrated document types", () => {
    const types = [
      "payment_confirmation",
      "receipt",
      "expense_receipt",
      "dunning",
      "delivery_note",
      "proforma_invoice",
    ];
    for (const t of types) {
      const rs = getAttachmentRuleSet(t);
      expect(rs.documentType).toBe(t);
      expect(rs.allowedCategories.length).toBeGreaterThan(0);
      expect(rs.defaultCategory).toBeTruthy();
    }
  });

  it("returns a default rule set for unknown types", () => {
    const rs = getAttachmentRuleSet("unknown_type");
    expect(rs.documentType).toBe("_default");
    expect(rs.defaultCategory).toBe("other");
  });
});

describe("getAttachmentRequirementDefinitions", () => {
  it("returns requirements for expense_receipt", () => {
    const defs = getAttachmentRequirementDefinitions("expense_receipt");
    expect(defs.length).toBeGreaterThan(0);
    expect(defs[0].code).toBe("receipt_scan_required");
    expect(defs[0].cardinality).toBe("at_least_one");
  });

  it("returns empty requirements for dunning", () => {
    expect(getAttachmentRequirementDefinitions("dunning")).toHaveLength(0);
  });
});

describe("isAttachmentCategoryAllowed", () => {
  it("allows receipt_scan for expense_receipt", () => {
    expect(isAttachmentCategoryAllowed("expense_receipt", "receipt_scan")).toBe(true);
  });

  it("rejects delivery_proof for dunning", () => {
    expect(isAttachmentCategoryAllowed("dunning", "delivery_proof")).toBe(false);
  });

  it("allows delivery_proof for delivery_note", () => {
    expect(isAttachmentCategoryAllowed("delivery_note", "delivery_proof")).toBe(true);
  });

  it("allows payment_proof for payment_confirmation", () => {
    expect(isAttachmentCategoryAllowed("payment_confirmation", "payment_proof")).toBe(true);
  });
});

describe("getDefaultAttachmentCategory", () => {
  it("returns receipt_scan for expense_receipt", () => {
    expect(getDefaultAttachmentCategory("expense_receipt")).toBe("receipt_scan");
  });

  it("returns primary_document for dunning", () => {
    expect(getDefaultAttachmentCategory("dunning")).toBe("primary_document");
  });

  it("returns delivery_proof for delivery_note", () => {
    expect(getDefaultAttachmentCategory("delivery_note")).toBe("delivery_proof");
  });

  it("returns payment_proof for payment_confirmation", () => {
    expect(getDefaultAttachmentCategory("payment_confirmation")).toBe("payment_proof");
  });
});
