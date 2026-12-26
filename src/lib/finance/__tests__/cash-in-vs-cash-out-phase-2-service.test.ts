import { describe, expect, it } from "vitest";
import type { CashInVsCashOutPhase2Data } from "../cash-in-vs-cash-out-phase-2-service";

describe("cash-in-vs-cash-out-phase-2-service (types)", () => {
  it("keeps cash-in, executed outflow, planned outflow and expenses in separate fields", () => {
    const sample: CashInVsCashOutPhase2Data = {
      query: {
        asOf: "2026-03-01",
        processFrom: "2026-03-01",
        processTo: "2026-03-31",
      },
      cashInExecuted: {
        paymentCount: 0,
        byCurrency: [],
        unifiedTotalMinor: 0,
        unifiedTotalCurrencyCode: null,
        valuationMode: "per_currency_split",
      },
      cashOutExecuted: {
        sumMinor: 0,
        currencyCode: "EUR",
        rowCount: 0,
        timeWindowAnchor: "executed_at",
      },
      plannedOutflow: {
        sumMinor: 0,
        currencyCode: "EUR",
        rowCount: 0,
        timeWindowAnchor: "vendor_payment_run_item_created_at",
      },
      expensesRecorded: {
        sumMinor: 0,
        currencyCode: "EUR",
        rowCount: 0,
        timeWindowAnchor: "expense_date",
      },
    };
    expect(sample.cashInExecuted).not.toBe(sample.cashOutExecuted);
    expect(sample.plannedOutflow.timeWindowAnchor).not.toBe(sample.cashOutExecuted.timeWindowAnchor);
    expect(sample.expensesRecorded.timeWindowAnchor).not.toBe(sample.cashOutExecuted.timeWindowAnchor);
  });
});
