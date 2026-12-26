import { describe, expect, it } from "vitest";

import { resolveInvoiceByNumber } from "../resolvers/entity-resolvers";

function mockFinanceInvoiceClient(captured: { schema?: string; table?: string }) {
  const result = {
    data: [{ id: "pub-1", invoice_number: "I-260813-14", customer_id: "c1" }],
    error: null,
  };
  const chain = {
    select: () => chain,
    eq: () => chain,
    ilike: () => chain,
    order: () => chain,
    limit: () => Promise.resolve(result),
  };
  return {
    from(table: string) {
      captured.schema = captured.schema ?? "public";
      captured.table = table;
      return chain;
    },
    schema(name: string) {
      captured.schema = name;
      return {
        from(table: string) {
          captured.table = table;
          return chain;
        },
      };
    },
  };
}

describe("resolveInvoiceByNumber", () => {
  it("liest die kanonische public.finance_invoices-Tabelle", async () => {
    const captured: { schema?: string; table?: string } = {};
    const supabase = mockFinanceInvoiceClient(captured);
    const resolved = await resolveInvoiceByNumber(
      supabase as never,
      "tenant-1",
      undefined,
      "I-260813-14",
    );
    expect(captured).toEqual({ schema: "public", table: "finance_invoices" });
    expect(resolved).toEqual({
      status: "resolved",
      id: "pub-1",
      label: "I-260813-14",
    });
  });
});
