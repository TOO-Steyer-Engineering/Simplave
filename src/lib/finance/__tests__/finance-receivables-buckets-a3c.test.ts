import { describe, expect, it } from "vitest";
import {
  aggregateAgingBucketsFromItems,
  aggregateReceivablesStatusFromItems,
  type OpenItemRow,
} from "../open-items-service";

function row(
  partial: Partial<OpenItemRow> &
    Pick<OpenItemRow, "id" | "open_amount_cents" | "aging_bucket" | "receivables_status" | "currency_code">
): OpenItemRow {
  return {
    invoice_number: null,
    customer_id: "c1",
    customer_name: null,
    due_date: null,
    total_cents: partial.open_amount_cents,
    issue_date: null,
    days_overdue: 0,
    is_dunning_eligible: false,
    is_overdue: partial.receivables_status === "overdue",
    ...partial,
  } as OpenItemRow;
}

describe("A3c receivables aging/status bucket currency", () => {
  it("aggregateAgingBucketsFromItems: single currency per bucket → unified minor", () => {
    const items: OpenItemRow[] = [
      row({
        id: "1",
        open_amount_cents: 100,
        aging_bucket: "current",
        receivables_status: "open",
        currency_code: "EUR",
      }),
      row({
        id: "2",
        open_amount_cents: 50,
        aging_bucket: "current",
        receivables_status: "open",
        currency_code: "EUR",
      }),
    ];
    const agg = aggregateAgingBucketsFromItems(items);
    const cur = agg.find((a) => a.bucket === "current")!;
    expect(cur.count).toBe(2);
    expect(cur.valuationMode).toBe("per_currency_split");
    expect(cur.unifiedSumMinor).toBe(150);
    expect(cur.unifiedCurrencyCode).toBe("EUR");
    const empty = agg.find((a) => a.bucket === "90_plus")!;
    expect(empty.count).toBe(0);
    expect(empty.unifiedSumMinor).toBe(0);
  });

  it("aggregateAgingBucketsFromItems: mixed currency in one bucket → mixed_without_total", () => {
    const items: OpenItemRow[] = [
      row({
        id: "a",
        open_amount_cents: 100,
        aging_bucket: "1_30",
        receivables_status: "open",
        currency_code: "EUR",
      }),
      row({
        id: "b",
        open_amount_cents: 200,
        aging_bucket: "1_30",
        receivables_status: "open",
        currency_code: "USD",
      }),
    ];
    const agg = aggregateAgingBucketsFromItems(items);
    const b = agg.find((a) => a.bucket === "1_30")!;
    expect(b.count).toBe(2);
    expect(b.valuationMode).toBe("mixed_without_total");
    expect(b.unifiedSumMinor).toBeNull();
    expect(b.byCurrency.find((x) => x.currencyCode === "EUR")!.sumMinor).toBe(100);
    expect(b.byCurrency.find((x) => x.currencyCode === "USD")!.sumMinor).toBe(200);
  });

  it("aggregateReceivablesStatusFromItems: single vs mixed", () => {
    const items: OpenItemRow[] = [
      row({
        id: "1",
        open_amount_cents: 100,
        aging_bucket: "current",
        receivables_status: "open",
        currency_code: "CHF",
      }),
      row({
        id: "2",
        open_amount_cents: 200,
        aging_bucket: "current",
        receivables_status: "overdue",
        currency_code: "CHF",
      }),
      row({
        id: "3",
        open_amount_cents: 50,
        aging_bucket: "current",
        receivables_status: "overdue",
        currency_code: "EUR",
      }),
    ];
    const agg = aggregateReceivablesStatusFromItems(items);
    const open = agg.find((s) => s.status === "open")!;
    expect(open.unifiedSumMinor).toBe(100);
    expect(open.unifiedCurrencyCode).toBe("CHF");
    const overdue = agg.find((s) => s.status === "overdue")!;
    expect(overdue.valuationMode).toBe("mixed_without_total");
    expect(overdue.unifiedSumMinor).toBeNull();
    expect(overdue.count).toBe(2);
  });

  it("aggregateReceivablesStatusFromItems: empty tenant → zero unified, no mix", () => {
    const agg = aggregateReceivablesStatusFromItems([]);
    for (const s of agg) {
      expect(s.count).toBe(0);
      expect(s.unifiedSumMinor).toBe(0);
      expect(s.valuationMode).toBe("per_currency_split");
    }
  });
});
