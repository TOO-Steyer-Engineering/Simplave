import { describe, expect, it } from "vitest";
import { aggregateArAgingFromOpenItems } from "../receivables-vs-liabilities-phase-2-service";
import type { OpenItemRow } from "../open-items-service";

function row(partial: Partial<OpenItemRow> & Pick<OpenItemRow, "id" | "open_amount_cents" | "aging_bucket">): OpenItemRow {
  return {
    invoice_number: null,
    customer_id: "c1",
    customer_name: null,
    due_date: null,
    total_cents: partial.open_amount_cents,
    currency_code: "EUR",
    issue_date: null,
    receivables_status: "open",
    days_overdue: 0,
    is_dunning_eligible: false,
    is_overdue: false,
    ...partial,
  } as OpenItemRow;
}

describe("receivables-vs-liabilities-phase-2-service", () => {
  it("aggregateArAgingFromOpenItems sums by aging_bucket", () => {
    const items: OpenItemRow[] = [
      row({ id: "1", open_amount_cents: 100, aging_bucket: "current" }),
      row({ id: "2", open_amount_cents: 200, aging_bucket: "1_30" }),
      row({ id: "3", open_amount_cents: 50, aging_bucket: "current" }),
    ];
    const agg = aggregateArAgingFromOpenItems(items);
    const cur = agg.find((a) => a.bucket === "current");
    const b130 = agg.find((a) => a.bucket === "1_30");
    expect(cur?.unifiedSumMinor).toBe(150);
    expect(cur?.unifiedCurrencyCode).toBe("EUR");
    expect(cur?.count).toBe(2);
    expect(b130?.unifiedSumMinor).toBe(200);
    expect(b130?.count).toBe(1);
  });
});
