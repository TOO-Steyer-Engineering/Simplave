import { describe, expect, it } from "vitest";
import {
  getExpectedMetricContract,
  evaluateExpectationMixedCurrencySum,
  FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION_DOC,
} from "../finance-expected-forecast-foundation";
import {
  deriveArDisplayForExpectedCashFlows,
  deriveApDisplayForExpectedCashFlows,
} from "../finance-expected-cash-flows-loader";
import { computeArSnapshotFromItems } from "../finance-central-steering-service";
import type { OpenItemRow } from "../open-items-service";
import type { AccountsPayableRow } from "../accounts-payable-types";
import { reduceAccountsPayableAggregates } from "../accounts-payable-service";

describe("finance-expected-cash-flows-loader contracts", () => {
  it("Phase-1 implementation doc path is stable", () => {
    expect(FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION_DOC).toContain(
      "FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md"
    );
  });

  it("expected AR/AP/planned contracts are foundation-typed", () => {
    expect(getExpectedMetricContract("expected_ar_due_window_open_amounts").foundationTier).toBe("expected_candidate");
    expect(getExpectedMetricContract("expected_ap_due_window_open_amounts").foundationTier).toBe("expected_candidate");
    expect(getExpectedMetricContract("expected_planned_outflow_process_window").foundationTier).toBe("expected_limited");
  });

  it("observed reference contracts are forecast_not_supported (not sold as expected engine)", () => {
    expect(getExpectedMetricContract("observed_cash_in_reference").foundationTier).toBe("forecast_not_supported");
    expect(getExpectedMetricContract("observed_executed_outflow_reference").foundationTier).toBe("forecast_not_supported");
  });

  it("mixed currency guard matches expectation policy", () => {
    expect(evaluateExpectationMixedCurrencySum(["EUR", "USD"]).allowed).toBe(false);
    expect(evaluateExpectationMixedCurrencySum(["EUR", "EUR"]).allowed).toBe(true);
  });
});

describe("deriveArDisplayForExpectedCashFlows", () => {
  const asOf = "2026-01-15";

  function baseRow(
    overrides: Partial<OpenItemRow> & Pick<OpenItemRow, "currency_code" | "open_amount_cents" | "id">
  ): OpenItemRow {
    const { id, currency_code, open_amount_cents, ...rest } = overrides;
    return {
      id: id ?? "1",
      invoice_number: "INV-1",
      customer_id: "c1",
      due_date: asOf,
      total_cents: 100,
      currency_code,
      issue_date: "2026-01-01",
      open_amount_cents,
      is_overdue: false,
      customer_name: null,
      receivables_status: "open",
      aging_bucket: "current",
      days_overdue: 0,
      is_dunning_eligible: false,
      ...rest,
    };
  }

  it("single currency: full snapshot and no dominant note", () => {
    const items = [
      baseRow({ currency_code: "EUR", open_amount_cents: 100, id: "a" }),
      baseRow({ currency_code: "EUR", open_amount_cents: 200, id: "b" }),
    ];
    const full = computeArSnapshotFromItems(items, asOf);
    const d = deriveArDisplayForExpectedCashFlows(items, asOf, full, "EUR");
    expect(d.showDominantOnlyNote).toBe(false);
    expect(d.currencyCode).toBe("EUR");
    expect(d.snapshot.openTotal.unifiedSumMinor).toBe(full.openTotal.unifiedSumMinor);
  });

  it("mixed currency: dominant partition and note", () => {
    const items = [
      baseRow({
        currency_code: "EUR",
        open_amount_cents: 100,
        id: "a",
        due_date: asOf,
      }),
      baseRow({
        currency_code: "USD",
        open_amount_cents: 5000,
        id: "b",
        due_date: asOf,
      }),
    ];
    const full = computeArSnapshotFromItems(items, asOf);
    const d = deriveArDisplayForExpectedCashFlows(items, asOf, full, "EUR");
    expect(d.showDominantOnlyNote).toBe(true);
    expect(d.currencyCode).toBe("USD");
    expect(d.snapshot.openTotal.unifiedSumMinor).toBe(5000);
  });

  it("no open items uses tenant default display code for label", () => {
    const items: OpenItemRow[] = [];
    const full = computeArSnapshotFromItems(items, asOf);
    const d = deriveArDisplayForExpectedCashFlows(items, asOf, full, "CHF");
    expect(d.currencyCode).toBe("CHF");
  });
});

describe("deriveApDisplayForExpectedCashFlows", () => {
  const asOf = "2026-01-15";

  function apRow(
    overrides: Partial<AccountsPayableRow> & Pick<AccountsPayableRow, "currencyCode" | "remainingMinor">
  ): AccountsPayableRow {
    const { currencyCode, remainingMinor, ...rest } = overrides;
    return {
      id: "x",
      tenantId: "t",
      legalEntityId: null,
      vendorId: "v",
      vendorInvoiceNumber: "INV",
      issueDate: "2026-01-01",
      dueDate: asOf,
      currencyCode,
      subtotalMinor: 0,
      taxMinor: 0,
      totalMinor: 0,
      paidMinor: 0,
      remainingMinor,
      status: "open",
      sourceType: null,
      sourceDocumentId: null,
      notes: null,
      createdAt: "",
      updatedAt: "",
      vendorName: null,
      vendorNumber: null,
      projectId: null,
      ...rest,
    };
  }

  it("single currency: full aggregates and no dominant note", () => {
    const rows = [
      apRow({ id: "1", currencyCode: "EUR", remainingMinor: 100 }),
      apRow({ id: "2", currencyCode: "EUR", remainingMinor: 200 }),
    ];
    const full = reduceAccountsPayableAggregates(rows, asOf);
    const d = deriveApDisplayForExpectedCashFlows(rows, asOf, full, "EUR");
    expect(d.showDominantOnlyNote).toBe(false);
    expect(d.currencyCode).toBe("EUR");
    expect(d.aggregates.openTotalMinor + d.aggregates.dueTodayTotalMinor).toBe(
      full.openTotalMinor + full.dueTodayTotalMinor
    );
  });

  it("mixed currency: dominant partition and note", () => {
    const rows = [
      apRow({ id: "1", currencyCode: "EUR", remainingMinor: 100, dueDate: "2026-02-01" }),
      apRow({ id: "2", currencyCode: "USD", remainingMinor: 9000, dueDate: "2026-02-01" }),
    ];
    const full = reduceAccountsPayableAggregates(rows, asOf);
    const d = deriveApDisplayForExpectedCashFlows(rows, asOf, full, "EUR");
    expect(d.showDominantOnlyNote).toBe(true);
    expect(d.currencyCode).toBe("USD");
    expect(d.aggregates.openTotalMinor).toBe(9000);
    expect(d.aggregates.openCount).toBe(1);
  });

  it("empty open-liability set uses tenant default display code for label", () => {
    const rows: AccountsPayableRow[] = [];
    const full = reduceAccountsPayableAggregates(rows, asOf);
    const d = deriveApDisplayForExpectedCashFlows(rows, asOf, full, "CHF");
    expect(d.currencyCode).toBe("CHF");
  });
});
