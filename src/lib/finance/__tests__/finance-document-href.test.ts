import { describe, expect, it } from "vitest";
import { financeDocumentHref } from "../finance-document-href";
import { Routes } from "@/lib/routes";

describe("financeDocumentHref", () => {
  it("points invoices at the canonical detail route, not the list", () => {
    expect(financeDocumentHref("invoice", "abc")).toBe(Routes.finance.invoice("abc"));
    expect(financeDocumentHref("invoice", "abc")).not.toBe(Routes.finance.invoices);
    expect(financeDocumentHref("invoice", "abc")).not.toBe(Routes.finance.invoicesCore);
  });

  it("points offers, orders, credit notes and dunning at their detail pages", () => {
    expect(financeDocumentHref("offer", "o1")).toBe(`${Routes.finance.offers}/o1`);
    expect(financeDocumentHref("order", "ord1")).toBe(`${Routes.finance.orders}/ord1`);
    expect(financeDocumentHref("credit_note", "c1")).toBe(`${Routes.finance.creditNotes}/c1`);
    expect(financeDocumentHref("dunning", "d1")).toBe(`${Routes.finance.dunning}/d1`);
  });

  it("points delivery notes at the detail page", () => {
    expect(financeDocumentHref("delivery_note", "ls-1")).toBe(
      `${Routes.finance.deliveryNotes}/ls-1`,
    );
  });
});
