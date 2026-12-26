import { describe, expect, it } from "vitest";
import { buildHoursMonetaryForecastCalculation } from "../project-cost-forecast-hours-monetary-calculation";
import { planningAssignmentRow } from "./project-cost-forecast-input-context-fixture";

describe("PCAF_HOURS_P6 — hours monetary calculation", () => {
  it("aggregates only monetary_resolved cells in primary currency", () => {
    const a = planningAssignmentRow({
      planning_entry_id: "e1",
      work_date: "2026-01-01",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: 2,
      type_default_hours: null,
      hours_monetary_resolution: {
        kind: "monetary_resolved",
        currency_code: "EUR",
        rate_per_hour_minor: BigInt(1000),
        cell_minor: BigInt(2000),
      },
    });
    const b = planningAssignmentRow({
      planning_entry_id: "e2",
      work_date: "2026-01-02",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: 1,
      type_default_hours: null,
      hours_monetary_resolution: {
        kind: "monetary_uncovered",
        reason: "no_mapping_hourly_rate",
      },
    });
    const r = buildHoursMonetaryForecastCalculation([a, b], "EUR");
    expect(r.foundation_id).toBe("PCAF_HOURS_P6");
    expect(r.total_monetized_minor).toBe(BigInt(2000));
    expect(r.monetized_cell_count).toBe(1);
    expect(r.monetary_uncovered_cell_count).toBe(1);
    expect(r.skipped_hours_uncovered_cell_count).toBe(0);
    expect(r.currency_contract.hourly_rate_minor_basis).toBe("pcar1_row_currency_code");
    expect(r.currency_contract.primary_display_currency_code).toBe("EUR");
    expect(r.currency_contract.exchange_basis.conversion_available).toBe(false);
    expect(r.currency_contract.exchange_basis.source).toBe("none_configured");
    expect(r.fx_layer.rate_lookup_source).toBe("none");
    expect(r.fx_layer.converted_foreign_cell_count).toBe(0);
  });

  it("P8P9: foreign-base cells excluded from primary sum; FX layer converts with explicit tenant rate only", () => {
    const ok = planningAssignmentRow({
      planning_entry_id: "e1",
      work_date: "2026-01-01",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: 2,
      type_default_hours: null,
      hours_monetary_resolution: {
        kind: "monetary_resolved",
        currency_code: "EUR",
        rate_per_hour_minor: BigInt(1000),
        cell_minor: BigInt(2000),
      },
    });
    const foreign = planningAssignmentRow({
      planning_entry_id: "e2",
      work_date: "2026-01-02",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: 5,
      type_default_hours: null,
      hours_monetary_resolution: {
        kind: "monetary_resolved",
        currency_code: "CHF",
        rate_per_hour_minor: BigInt(10000),
        cell_minor: BigInt(50000),
      },
    });
    const r = buildHoursMonetaryForecastCalculation([ok, foreign], "EUR", {
      fxRates: [
        {
          id: "1",
          tenant_id: "t",
          from_currency: "CHF",
          to_currency: "EUR",
          valid_from: "2026-01-01",
          rate: "1.05",
          source: "tenant_manual_entry",
        },
      ],
      fxValuationAsOf: "2026-01-31",
    });
    expect(r.total_monetized_minor).toBe(BigInt(2000));
    expect(r.monetized_cell_count).toBe(1);
    expect(r.wrong_currency_cell_count).toBe(1);
    expect(r.fx_layer.converted_foreign_cell_count).toBe(1);
    expect(r.fx_layer.fx_unavailable_foreign_cell_count).toBe(0);
    expect(r.fx_layer.total_converted_foreign_to_primary_minor).toBe(BigInt(52500));
    expect(r.currency_contract.exchange_basis.source).toBe("tenant_forecast_exchange_rates");
    expect(r.currency_contract.exchange_basis.conversion_available).toBe(true);
  });

  it("P8P9: missing FX pair is honestly marked unavailable (no silent conversion)", () => {
    const foreign = planningAssignmentRow({
      planning_entry_id: "e2",
      work_date: "2026-01-02",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: 1,
      type_default_hours: null,
      hours_monetary_resolution: {
        kind: "monetary_resolved",
        currency_code: "CHF",
        rate_per_hour_minor: BigInt(10000),
        cell_minor: BigInt(10000),
      },
    });
    const r = buildHoursMonetaryForecastCalculation([foreign], "EUR", {
      fxRates: [
        {
          id: "1",
          tenant_id: "t",
          from_currency: "USD",
          to_currency: "EUR",
          valid_from: "2026-01-01",
          rate: "0.9",
          source: "tenant_manual_entry",
        },
      ],
      fxValuationAsOf: "2026-01-31",
    });
    expect(r.total_monetized_minor).toBe(BigInt(0));
    expect(r.fx_layer.converted_foreign_cell_count).toBe(0);
    expect(r.fx_layer.fx_unavailable_foreign_cell_count).toBe(1);
  });
});
