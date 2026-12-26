import { describe, expect, it } from "vitest";
import {
  buildBasicSteeringKpiStripReadModel,
  FINANCE_STEERING_BASIC_KPI_STRIP_IDS,
} from "../finance-steering-foundation-basic";
import type { CentralSteeringData } from "../finance-central-steering-service";

function minimalCentralSteeringData(): CentralSteeringData {
  return {
    query: {
      asOf: "2026-03-01",
      processFrom: "2026-03-01",
      processTo: "2026-03-31",
    },
    ar: {
      openCount: 2,
      openTotal: {
        byCurrency: [{ currencyCode: "EUR", sumMinor: 500 }],
        unifiedSumMinor: 500,
        unifiedCurrencyCode: "EUR",
        valuationMode: "per_currency_split",
      },
      dueTodayCount: 0,
      dueToday: { byCurrency: [], unifiedSumMinor: 0, unifiedCurrencyCode: null, valuationMode: "per_currency_split" },
      overdueCount: 0,
      overdue: { byCurrency: [], unifiedSumMinor: 0, unifiedCurrencyCode: null, valuationMode: "per_currency_split" },
      notDueYetCount: 0,
      notDueYet: { byCurrency: [], unifiedSumMinor: 0, unifiedCurrencyCode: null, valuationMode: "per_currency_split" },
      openNoDueDateCount: 0,
      openNoDueDate: { byCurrency: [], unifiedSumMinor: 0, unifiedCurrencyCode: null, valuationMode: "per_currency_split" },
    },
    ap: {
      query: {
        asOf: "2026-03-01",
        processFrom: "2026-03-01",
        processTo: "2026-03-31",
      },
      stock: {
        totalOpenMinor: 1200,
        aggregates: {} as CentralSteeringData["ap"]["stock"]["aggregates"],
        aging: [],
      },
      plannedOutflow: { sumMinor: 0, currencyCode: "EUR", rowCount: 0 },
      executedOutflow: { sumMinor: 300, currencyCode: "EUR", rowCount: 1 },
      expensesRecorded: { sumMinor: 0, currencyCode: "EUR", rowCount: 0 },
    },
    cashIn: {
      paymentCount: 3,
      byCurrency: [{ currencyCode: "EUR", sumMinor: 900, count: 3 }],
      unifiedTotalMinor: 900,
      unifiedTotalCurrencyCode: "EUR",
      valuationMode: "per_currency_split",
    },
  };
}

describe("finance-steering-foundation-basic", () => {
  it("exposes exactly four Basic KPI ids", () => {
    expect(FINANCE_STEERING_BASIC_KPI_STRIP_IDS).toHaveLength(4);
    expect(new Set(FINANCE_STEERING_BASIC_KPI_STRIP_IDS).size).toBe(4);
  });

  it("buildBasicSteeringKpiStripReadModel projects the four KPI domains without altering amounts", () => {
    const data = minimalCentralSteeringData();
    const strip = buildBasicSteeringKpiStripReadModel(data);
    expect(strip.arOpen.openCount).toBe(2);
    expect(strip.arOpen.aggregate).toBe(data.ar.openTotal);
    expect(strip.apOpenStockMinor).toBe(1200);
    expect(strip.cashInWindow).toBe(data.cashIn);
    expect(strip.cashOutExecutedWindow).toBe(data.ap.executedOutflow);
  });
});
