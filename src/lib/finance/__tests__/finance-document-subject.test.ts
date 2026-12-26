import { describe, expect, it } from "vitest";
import {
  FINANCE_DOCUMENT_SUBJECT_MAX_LEN,
  filterFinanceLinkOptions,
  formatFinanceDocumentLinkLabel,
  invoiceExportPdfSubjectLine,
  nextFinanceLinkIdAfterCustomerChange,
  normalizeFinanceDocumentSubject,
} from "@/lib/finance/finance-document-subject";

const opts = [
  { id: "o1", customer_id: "c1", documentNumber: "O-1" },
  { id: "o2", customer_id: "c2", documentNumber: "O-2" },
  { id: "o3", customer_id: "c1", documentNumber: "O-3" },
];

describe("normalizeFinanceDocumentSubject", () => {
  it("trims and returns null for empty or whitespace", () => {
    expect(normalizeFinanceDocumentSubject(null)).toEqual({ ok: true, value: null });
    expect(normalizeFinanceDocumentSubject(undefined)).toEqual({ ok: true, value: null });
    expect(normalizeFinanceDocumentSubject("")).toEqual({ ok: true, value: null });
    expect(normalizeFinanceDocumentSubject("   ")).toEqual({ ok: true, value: null });
  });

  it("trims a valid subject", () => {
    expect(normalizeFinanceDocumentSubject("  Hydraulikpresse  ")).toEqual({
      ok: true,
      value: "Hydraulikpresse",
    });
  });

  it("accepts exactly 200 characters", () => {
    const value = "x".repeat(FINANCE_DOCUMENT_SUBJECT_MAX_LEN);
    expect(normalizeFinanceDocumentSubject(value)).toEqual({ ok: true, value });
  });

  it("rejects 201 characters without truncating", () => {
    const raw = "x".repeat(FINANCE_DOCUMENT_SUBJECT_MAX_LEN + 1);
    expect(normalizeFinanceDocumentSubject(raw)).toEqual({ ok: false, error: "too_long" });
  });
});

describe("formatFinanceDocumentLinkLabel", () => {
  it("returns only the number without subject", () => {
    expect(formatFinanceDocumentLinkLabel("O-260306-15", null)).toBe("O-260306-15");
    expect(formatFinanceDocumentLinkLabel("O-260306-15", "")).toBe("O-260306-15");
  });

  it("joins number and subject", () => {
    expect(formatFinanceDocumentLinkLabel("O-260306-15", "Hydraulikpresse")).toBe(
      "O-260306-15 · Hydraulikpresse",
    );
  });
});

describe("filterFinanceLinkOptions", () => {
  it("returns empty without customer and without selection", () => {
    expect(filterFinanceLinkOptions(opts, "", "")).toEqual([]);
  });

  it("keeps only the selected option without customer", () => {
    expect(filterFinanceLinkOptions(opts, "", "o2")).toEqual([opts[1]]);
  });

  it("returns only options for the customer", () => {
    expect(filterFinanceLinkOptions(opts, "c1", "")).toEqual([opts[0], opts[2]]);
  });

  it("keeps a selected option that belongs to another customer", () => {
    expect(filterFinanceLinkOptions(opts, "c1", "o2")).toEqual([opts[0], opts[2], opts[1]]);
  });
});

describe("nextFinanceLinkIdAfterCustomerChange", () => {
  it("clears the link when the new customer does not own it", () => {
    expect(nextFinanceLinkIdAfterCustomerChange(opts, "c1", "o2")).toBe("");
  });

  it("keeps the link when it belongs to the new customer", () => {
    expect(nextFinanceLinkIdAfterCustomerChange(opts, "c1", "o1")).toBe("o1");
  });

  it("clears the link when the customer is cleared", () => {
    expect(nextFinanceLinkIdAfterCustomerChange(opts, "", "o1")).toBe("");
  });
});

describe("invoiceExportPdfSubjectLine", () => {
  it("returns a Subject line only when filled", () => {
    expect(invoiceExportPdfSubjectLine(null)).toBeNull();
    expect(invoiceExportPdfSubjectLine("  ")).toBeNull();
    expect(invoiceExportPdfSubjectLine("Hydraulikpresse")).toBe("Subject: Hydraulikpresse");
  });
});
