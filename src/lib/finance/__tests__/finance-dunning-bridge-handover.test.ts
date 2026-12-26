import { describe, expect, it } from "vitest";
import { financeDunningNewHandover } from "@/lib/routes";

function queryParams(handoverUrl: string): URLSearchParams {
  const q = handoverUrl.split("?")[1] ?? "";
  return new URLSearchParams(q);
}

describe("financeDunningNewHandover (Receivables ↔ legacy dunning boundary)", () => {
  it("builds context-only URLs without invoice prefill query params", () => {
    expect(financeDunningNewHandover("open_items")).toBe(
      "/dashboard/finance/finance-core-dunning/new?context=open_items"
    );
    expect(financeDunningNewHandover("receivables")).toBe(
      "/dashboard/finance/finance-core-dunning/new?context=receivables"
    );
    expect(financeDunningNewHandover("open_items")).not.toMatch(/public_invoice/i);
  });

  it("query string has only context — no receivables invoice identifiers", () => {
    for (const ctx of ["open_items", "receivables"] as const) {
      const url = financeDunningNewHandover(ctx);
      const sp = queryParams(url);
      expect(sp.size).toBe(1);
      expect(sp.get("context")).toBe(ctx);
      expect(sp.has("invoice_id")).toBe(false);
      expect(sp.has("public_invoice_id")).toBe(false);
      expect(sp.has("invoiceId")).toBe(false);
    }
  });

  it("adds prefill_finance_invoice_id only for valid legacy UUID (Phase 3)", () => {
    const id = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
    const url = financeDunningNewHandover("open_items", { prefillFinanceInvoiceId: id });
    const sp = queryParams(url);
    expect(sp.get("context")).toBe("open_items");
    expect(sp.get("prefill_finance_invoice_id")).toBe(id);
    expect(sp.has("public_invoice_id")).toBe(false);
  });

  it("ignores invalid prefill UUID strings", () => {
    const url = financeDunningNewHandover("open_items", { prefillFinanceInvoiceId: "not-a-uuid" });
    expect(queryParams(url).size).toBe(1);
  });
});
