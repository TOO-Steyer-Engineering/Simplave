import { describe, expect, it } from "vitest";
import type { OpenItemRow } from "../open-items-service";
import { aggregateDunningEligibleFromItems } from "../open-items-service";
import { computeArSnapshotFromItems } from "../finance-central-steering-service";

function row(partial: Partial<OpenItemRow> & Pick<OpenItemRow, "id" | "open_amount_cents">): OpenItemRow {
  return {
    invoice_number: null,
    customer_id: "c1",
    customer_name: null,
    due_date: null,
    total_cents: partial.open_amount_cents,
    currency_code: "EUR",
    issue_date: null,
    receivables_status: "open",
    aging_bucket: "current",
    days_overdue: 0,
    is_dunning_eligible: false,
    ...partial,
  } as OpenItemRow;
}

describe("A3b AR snapshot & dunning currency hardening", () => {
  const asOf = "2026-03-15";

  it("computeArSnapshotFromItems: single currency keeps unified totals per bucket", () => {
    const items: OpenItemRow[] = [
      row({
        id: "1",
        open_amount_cents: 100,
        due_date: asOf,
        is_overdue: false,
        currency_code: "EUR",
      }),
      row({
        id: "2",
        open_amount_cents: 200,
        due_date: "2026-03-01",
        is_overdue: true,
        receivables_status: "overdue",
        currency_code: "EUR",
      }),
    ];
    const s = computeArSnapshotFromItems(items, asOf);
    expect(s.openTotal.valuationMode).toBe("per_currency_split");
    expect(s.openTotal.unifiedSumMinor).toBe(300);
    expect(s.openTotal.unifiedCurrencyCode).toBe("EUR");
    expect(s.overdue.unifiedSumMinor).toBe(200);
    expect(s.dueToday.unifiedSumMinor).toBe(100);
  });

  it("computeArSnapshotFromItems: mixed currency → mixed_without_total on open total, no unified sum", () => {
    const items: OpenItemRow[] = [
      row({
        id: "1",
        open_amount_cents: 100,
        due_date: asOf,
        is_overdue: false,
        currency_code: "EUR",
      }),
      row({
        id: "2",
        open_amount_cents: 5000,
        due_date: asOf,
        is_overdue: false,
        currency_code: "USD",
      }),
    ];
    const s = computeArSnapshotFromItems(items, asOf);
    expect(s.openTotal.valuationMode).toBe("mixed_without_total");
    expect(s.openTotal.unifiedSumMinor).toBeNull();
    expect(s.openTotal.unifiedCurrencyCode).toBeNull();
    expect(s.dueToday.valuationMode).toBe("mixed_without_total");
    expect(s.dueToday.byCurrency.map((x) => x.currencyCode).sort()).toEqual(["EUR", "USD"]);
  });

  it("computeArSnapshotFromItems: empty list → zero unified open, no mixed mode", () => {
    const s = computeArSnapshotFromItems([], asOf);
    expect(s.openCount).toBe(0);
    expect(s.openTotal.unifiedSumMinor).toBe(0);
    expect(s.openTotal.valuationMode).toBe("per_currency_split");
  });

  it("aggregateDunningEligibleFromItems: single currency unified", () => {
    const items: OpenItemRow[] = [
      row({
        id: "a",
        open_amount_cents: 300,
        is_overdue: true,
        is_dunning_eligible: true,
        receivables_status: "overdue",
        currency_code: "CHF",
      }),
    ];
    const d = aggregateDunningEligibleFromItems(items);
    expect(d.eligibleCount).toBe(1);
    expect(d.valuationMode).toBe("per_currency_split");
    expect(d.unifiedSumMinor).toBe(300);
    expect(d.unifiedCurrencyCode).toBe("CHF");
  });

  it("aggregateDunningEligibleFromItems: mixed currency → mixed_without_total", () => {
    const items: OpenItemRow[] = [
      row({
        id: "a",
        open_amount_cents: 100,
        is_overdue: true,
        is_dunning_eligible: true,
        receivables_status: "overdue",
        currency_code: "EUR",
      }),
      row({
        id: "b",
        open_amount_cents: 200,
        is_overdue: true,
        is_dunning_eligible: true,
        receivables_status: "overdue",
        currency_code: "USD",
      }),
    ];
    const d = aggregateDunningEligibleFromItems(items);
    expect(d.eligibleCount).toBe(2);
    expect(d.valuationMode).toBe("mixed_without_total");
    expect(d.unifiedSumMinor).toBeNull();
    expect(d.byCurrency.find((x) => x.currencyCode === "EUR")!.sumMinor).toBe(100);
    expect(d.byCurrency.find((x) => x.currencyCode === "USD")!.sumMinor).toBe(200);
  });

  it("aggregateDunningEligibleFromItems: no eligible rows → empty monetary slice", () => {
    const d = aggregateDunningEligibleFromItems([]);
    expect(d.eligibleCount).toBe(0);
    expect(d.unifiedSumMinor).toBe(0);
    expect(d.byCurrency.length).toBe(0);
  });
});
