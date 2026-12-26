import { describe, expect, it } from "vitest";
import {
  parseOpenItemsSortMode,
  sortOpenItemRows,
  summarizeOpenItemsMonetaryTotals,
  type OpenItemRow,
} from "../open-items-service";

function row(p: Partial<OpenItemRow> & Pick<OpenItemRow, "id">): OpenItemRow {
  return {
    invoice_number: null,
    customer_id: "c",
    customer_name: null,
    due_date: null,
    currency_code: "EUR",
    total_cents: 10000,
    open_amount_cents: 0,
    issue_date: null,
    receivables_status: "overdue",
    aging_bucket: "1_30",
    days_overdue: 0,
    is_overdue: false,
    is_dunning_eligible: true,
    legacy_dunning_bridge: undefined,
    ...p,
  };
}

describe("open-items sort (FARW2)", () => {
  it("parseOpenItemsSortMode accepts canonical modes only", () => {
    expect(parseOpenItemsSortMode(undefined)).toBeUndefined();
    expect(parseOpenItemsSortMode("priority")).toBe("priority");
    expect(parseOpenItemsSortMode("oldest_due")).toBe("oldest_due");
    expect(parseOpenItemsSortMode("largest_open")).toBe("largest_open");
    expect(parseOpenItemsSortMode("bogus")).toBeUndefined();
  });

  it("sortOpenItemRows oldest_due orders by due_date ascending, nulls last", () => {
    const a = row({
      id: "a",
      due_date: "2025-01-01",
      days_overdue: 10,
      open_amount_cents: 100,
      is_overdue: true,
    });
    const b = row({
      id: "b",
      due_date: "2024-06-01",
      days_overdue: 100,
      open_amount_cents: 50,
      is_overdue: true,
    });
    const c = row({
      id: "c",
      due_date: null,
      days_overdue: 0,
      open_amount_cents: 999,
      is_overdue: false,
    });
    const sorted = sortOpenItemRows([a, b, c], "oldest_due");
    expect(sorted.map((r) => r.id)).toEqual(["b", "a", "c"]);
  });

  it("sortOpenItemRows largest_open orders by open_amount_cents descending", () => {
    const a = row({ id: "a", due_date: "2025-01-01", days_overdue: 5, open_amount_cents: 100 });
    const b = row({ id: "b", due_date: "2025-01-01", days_overdue: 5, open_amount_cents: 500 });
    const sorted = sortOpenItemRows([a, b], "largest_open");
    expect(sorted.map((r) => r.id)).toEqual(["b", "a"]);
  });

  it("summarizeOpenItemsMonetaryTotals detects mixed currency", () => {
    const a = row({ id: "a", due_date: null, days_overdue: 0, open_amount_cents: 100, currency_code: "EUR" });
    const b = row({ id: "b", due_date: null, days_overdue: 0, open_amount_cents: 200, currency_code: "USD" });
    const s = summarizeOpenItemsMonetaryTotals([a, b]);
    expect(s.mixedCurrency).toBe(true);
    expect(s.sumOpenCents).toBeNull();
  });

  it("summarizeOpenItemsMonetaryTotals sums when single currency", () => {
    const a = row({ id: "a", due_date: null, days_overdue: 0, open_amount_cents: 100, currency_code: "EUR" });
    const b = row({ id: "b", due_date: null, days_overdue: 0, open_amount_cents: 200, currency_code: "EUR" });
    const s = summarizeOpenItemsMonetaryTotals([a, b]);
    expect(s.mixedCurrency).toBe(false);
    expect(s.sumOpenCents).toBe(300);
    expect(s.currencyCode).toBe("EUR");
  });
});
