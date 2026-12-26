import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";

describe("finance documents / viewer / registry closure (08)", () => {
  it("exposes stable finance routes used by the documents hub", () => {
    expect(Routes.finance.documents).toBe("/dashboard/finance/documents");
    expect(Routes.finance.documentRegistry).toBe("/dashboard/finance/document-registry");
    expect(Routes.finance.expenseReceipts).toContain("expense-receipts");
    expect(Routes.finance.receipts).toContain("receipts");
    expect(Routes.finance.paymentConfirmations).toContain("payment-confirmations");
    expect(Routes.finance.proformaInvoices).toContain("proforma");
    expect(Routes.finance.deliveryNotes).toContain("delivery-notes");
  });
});
