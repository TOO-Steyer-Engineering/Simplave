import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { buildFinanceInvoicesListHrefForProject } from "@/lib/finance/finance-invoices-list-project-filter";
import type { ProjectHoursForecastCommercialsSnapshot } from "@/lib/projects/project-hours-forecast-commercials-read-model";
import {
  buildProjectAdminDeepLinks,
  formatResolvedHoursDisplay,
  pickPrimaryMinorAmount,
  projectAdminHoursKpi,
} from "../project-admin-dashboard";

function hoursSnapshot(
  partial: Partial<ProjectHoursForecastCommercialsSnapshot> & {
    planning_hours_forecast_summary: ProjectHoursForecastCommercialsSnapshot["planning_hours_forecast_summary"];
  },
): ProjectHoursForecastCommercialsSnapshot {
  return {
    date_from: "2026-01-01",
    date_to: "2026-12-31",
    active_plan_scenario_id: "sc-1",
    hours_monetary_forecast: null,
    load_error: null,
    ...partial,
  };
}

describe("formatResolvedHoursDisplay", () => {
  it("lässt ganze Stunden ohne Nachkommastellen", () => {
    expect(formatResolvedHoursDisplay(12)).toBe("12");
  });

  it("kürzt trailing zeros", () => {
    expect(formatResolvedHoursDisplay(12.5)).toBe("12.5");
  });
});

describe("pickPrimaryMinorAmount", () => {
  it("nimmt die bevorzugte Währung, sonst die erste Zeile", () => {
    const rows = [
      { currency_code: "USD", amount: 100n },
      { currency_code: "EUR", amount: 200n },
    ];
    expect(pickPrimaryMinorAmount(rows, "EUR")).toEqual({ currency_code: "EUR", amount: 200n });
    expect(pickPrimaryMinorAmount(rows, "CHF")).toEqual({ currency_code: "USD", amount: 100n });
    expect(pickPrimaryMinorAmount([], "EUR")).toBeNull();
  });
});

describe("projectAdminHoursKpi", () => {
  it("liefert Stunden und Geld getrennt — kein Mix mit Rechnungsumsatz", () => {
    const kpi = projectAdminHoursKpi(
      hoursSnapshot({
        planning_hours_forecast_summary: {
          total_assignment_cells: 10,
          resolved_cell_count: 8,
          uncovered_cell_count: 2,
          total_resolved_hours: 40,
          resolved_from_planned_hours_count: 5,
          resolved_from_type_default_hours_count: 3,
        },
        hours_monetary_forecast: {
          foundation_id: "PCAF_HOURS_P6",
          primary_currency_code: "EUR",
          currency_contract: {
            hourly_rate_minor_basis: "pcar1_row_currency_code",
            primary_display_currency_code: "EUR",
            exchange_basis: { source: "none_configured", conversion_available: false },
          },
          fx_layer: {
            valuation_as_of: "2026-12-31",
            rate_lookup_source: "none",
            converted_foreign_cell_count: 0,
            fx_unavailable_foreign_cell_count: 0,
            total_converted_foreign_to_primary_minor: 0n,
          },
          total_monetized_minor: 12_500n,
          monetized_cell_count: 8,
          monetary_uncovered_cell_count: 2,
          skipped_hours_uncovered_cell_count: 0,
          wrong_currency_cell_count: 0,
        },
      }),
    );
    expect(kpi.resolvedHours).toBe(40);
    expect(kpi.uncoveredCellCount).toBe(2);
    expect(kpi.monetaryMinor).toBe(12_500n);
    expect(kpi.monetaryCurrency).toBe("EUR");
    expect(kpi.loadError).toBeNull();
  });

  it("setzt Geld auf null wenn PCAF fehlt oder Load-Error", () => {
    expect(projectAdminHoursKpi(null).resolvedHours).toBeNull();
    expect(
      projectAdminHoursKpi(
        hoursSnapshot({
          load_error: "PCAF_HOURS_P4_SUMMARY_MISMATCH",
          planning_hours_forecast_summary: {
            total_assignment_cells: 1,
            resolved_cell_count: 0,
            uncovered_cell_count: 1,
            total_resolved_hours: 0,
            resolved_from_planned_hours_count: 0,
            resolved_from_type_default_hours_count: 0,
          },
        }),
      ).monetaryMinor,
    ).toBeNull();
  });
});

describe("buildProjectAdminDeepLinks", () => {
  it("hängt Szenario und Monat an Finance- und Forecast-Links", () => {
    const links = buildProjectAdminDeepLinks({
      projectId: "proj-1",
      scenarioId: "sc-9",
      yearMonth: "2026-09",
    });
    expect(links.budgetForecast).toBe(
      `/dashboard/projects/proj-1/commercials/budget-forecast?scenarioId=sc-9`,
    );
    expect(links.financeBvA).toContain(Routes.finance.budgetVsActual);
    expect(links.financeBvA).toContain("projectId=proj-1");
    expect(links.financeBvA).toContain("month=2026-09");
    expect(links.financeBvA).toContain("scenarioId=sc-9");
    expect(links.planBudget).toContain(Routes.finance.planBudget);
    expect(links.planBudget).toContain("projectId=proj-1");
    expect(links.invoices).toBe(buildFinanceInvoicesListHrefForProject("proj-1"));
  });
});
