/**
 * PLCA1 P5/P6 — Read-Model-Snapshot für projektbezogene Stunden-Forecast- und Stunden-Monetarisierungssicht
 * auf der Commercials-Übersicht (gleicher Datenvertrag wie Budget/Forecast-Seite: PCAF_HOURS_P4 + PCAF_HOURS_P6).
 *
 * Zeitraum: `defaultInputDateRange()` (wie Budget/Forecast ohne URL-Parameter).
 * Projektbezug: `planning_entries.project_id` über `loadProjectCostForecastInputContext`.
 *
 * @see docs/projects/PLCA1_P5_PROJECTS_HOURS_REPORTING_AND_OPEN_POINTS.md
 * @see docs/projects/PLCA1_P6_HOURS_MONETIZATION_DECISION_AND_FOUNDATION.md
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  defaultInputDateRange,
  loadProjectCostForecastInputContext,
  type PlanningHoursForecastSummary,
} from "@/lib/projects/project-cost-forecast-input-read-model";
import {
  buildHoursMonetaryForecastCalculation,
  type HoursMonetaryForecastCalculationResult,
} from "@/lib/projects/project-cost-forecast-hours-monetary-calculation";
import { loadTenantForecastExchangeRates } from "@/lib/projects/tenant-forecast-exchange-rates-read-model";
import { loadProjectCostForecastFoundation } from "@/lib/projects/project-cost-forecast-read-model";
import { planningHoursForecastSummaryMatchesPcafHoursP4 } from "@/lib/projects/project-pcaf-hours-p4-reporting-contract";

export type ProjectHoursForecastCommercialsSnapshot = {
  date_from: string;
  date_to: string;
  active_plan_scenario_id: string | null;
  planning_hours_forecast_summary: PlanningHoursForecastSummary;
  /** PLCA1 P6: null bei load_error oder P4-Mismatch. */
  hours_monetary_forecast: HoursMonetaryForecastCalculationResult | null;
  load_error: string | null;
};

export async function loadProjectHoursForecastCommercialsSnapshot(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string
): Promise<ProjectHoursForecastCommercialsSnapshot> {
  const foundation = await loadProjectCostForecastFoundation(supabase, tenantId, projectId, undefined);
  const primaryCurrency =
    foundation.finance_context?.invoices[0]?.currency_code?.trim().toUpperCase() ?? "EUR";
  const { from, to } = defaultInputDateRange();
  const [inputCtx, tenantFx] = await Promise.all([
    loadProjectCostForecastInputContext(supabase, tenantId, projectId, {
      dateFrom: from,
      dateTo: to,
      planScenarioId: foundation.active_scenario_id,
      primaryCurrencyForHoursMonetary: primaryCurrency,
    }),
    loadTenantForecastExchangeRates(supabase, tenantId),
  ]);

  if (
    !inputCtx.load_error &&
    !planningHoursForecastSummaryMatchesPcafHoursP4(inputCtx.planning_assignments, inputCtx.planning_hours_forecast_summary)
  ) {
    return {
      date_from: inputCtx.date_from,
      date_to: inputCtx.date_to,
      active_plan_scenario_id: foundation.active_scenario_id,
      planning_hours_forecast_summary: inputCtx.planning_hours_forecast_summary,
      hours_monetary_forecast: null,
      load_error: "PCAF_HOURS_P4_SUMMARY_MISMATCH",
    };
  }

  const hours_monetary_forecast =
    inputCtx.load_error == null
      ? buildHoursMonetaryForecastCalculation(inputCtx.planning_assignments, primaryCurrency, {
          fxRates: tenantFx.rows,
          fxValuationAsOf: inputCtx.date_to,
        })
      : null;

  return {
    date_from: inputCtx.date_from,
    date_to: inputCtx.date_to,
    active_plan_scenario_id: foundation.active_scenario_id,
    planning_hours_forecast_summary: inputCtx.planning_hours_forecast_summary,
    hours_monetary_forecast,
    load_error: inputCtx.load_error,
  };
}
