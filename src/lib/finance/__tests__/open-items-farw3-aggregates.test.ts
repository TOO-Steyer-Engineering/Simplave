import { describe, expect, it } from "vitest";
import {
  summarizeOpenItemsByAgingBucket,
  topCustomerOpenExposures,
  type OpenItemRow,
} from "@/lib/finance/open-items-service";

function row(p: Partial<OpenItemRow> & Pick<OpenItemRow, "id" | "customer_id" | "open_amount_cents" | "currency_code" | "aging_bucket">): OpenItemRow {
  return {
    invoice_number: null,
    customer_name: null,
    due_date: null,
    total_cents: p.open_amount_cents,
    is_overdue: false,
    issue_date: null,
    receivables_status: "open",
    days_overdue: 0,
    is_dunning_eligible: false,
    ...p,
  };
}

describe("FARW3 open-items aggregates", () => {
  it("summarizeOpenItemsByAgingBucket groups and detects mixed currency per bucket", () => {
    const rows: OpenItemRow[] = [
      row({
        id: "a",
        customer_id: "c1",
        open_amount_cents: 100,
        currency_code: "EUR",
        aging_bucket: "1_30",
      }),
      row({
        id: "b",
        customer_id: "c1",
        open_amount_cents: 200,
        currency_code: "USD",
        aging_bucket: "1_30",
      }),
      row({
        id: "c",
        customer_id: "c2",
        open_amount_cents: 50,
        currency_code: "EUR",
        aging_bucket: "current",
      }),
    ];
    const s = summarizeOpenItemsByAgingBucket(rows);
    const one30 = s.find((x) => x.bucket === "1_30")!;
    expect(one30.invoiceCount).toBe(2);
    expect(one30.mixedCurrency).toBe(true);
    expect(one30.sumOpenCents).toBeNull();
    const cur = s.find((x) => x.bucket === "current")!;
    expect(cur.invoiceCount).toBe(1);
    expect(cur.mixedCurrency).toBe(false);
    expect(cur.sumOpenCents).toBe(50);
    expect(cur.currencyCode).toBe("EUR");
  });

  it("topCustomerOpenExposures splits by currency and sorts by sum", () => {
    const rows: OpenItemRow[] = [
      row({
        id: "a",
        customer_id: "c1",
        customer_name: "Alpha",
        open_amount_cents: 100,
        currency_code: "EUR",
        aging_bucket: "current",
      }),
      row({
        id: "b",
        customer_id: "c1",
        open_amount_cents: 200,
        currency_code: "EUR",
        aging_bucket: "current",
      }),
      row({
        id: "c",
        customer_id: "c2",
        open_amount_cents: 500,
        currency_code: "EUR",
        aging_bucket: "current",
      }),
    ];
    const top = topCustomerOpenExposures(rows, 10);
    expect(top).toHaveLength(2);
    expect(top[0]!.customerId).toBe("c2");
    expect(top[0]!.sumOpenCents).toBe(500);
    expect(top[1]!.customerId).toBe("c1");
    expect(top[1]!.sumOpenCents).toBe(300);
    expect(top[1]!.invoiceCount).toBe(2);
  });
});
