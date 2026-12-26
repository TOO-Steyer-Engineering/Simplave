/**
 * A5 — Curated starter presets (code-shipped). Not user-editable; no DB row.
 * Each preset uses only the canonical single-view query contract; invalid compare combos are excluded.
 */

import { defaultSteeringDateRange, steeringRangeFromPreset } from "./finance-steering";
import type { FinanceSteeringSingleViewQuery } from "./finance-steering-single-view-query";
import {
  FINANCE_STEERING_SINGLE_VIEW_DEFAULTS,
  normalizeFinanceSteeringSingleViewQuery,
  resolveFinanceSteeringSingleViewComparison,
} from "./finance-steering-single-view-query";

export type FinanceSteeringStarterPresetId =
  | "open_receivables_current"
  | "cash_in_vs_outflow_30d"
  | "project_forecast_focus"
  | "overdue_receivables";

export type FinanceSteeringStarterPresetDefinition = {
  id: FinanceSteeringStarterPresetId;
  /** i18n key under finance.steeringSingleView.savedViews.presets */
  labelKey: string;
  query: FinanceSteeringSingleViewQuery;
};

function baseFromPreset(preset: "30d" | "90d"): Pick<FinanceSteeringSingleViewQuery, "dateFrom" | "dateTo" | "preset"> {
  const r = steeringRangeFromPreset(preset);
  return { dateFrom: r.from, dateTo: r.to, preset };
}

/** Default range when a fixed window is needed outside 30/90/12m/ytd helpers. */
function defaultWindow(): Pick<FinanceSteeringSingleViewQuery, "dateFrom" | "dateTo" | "preset"> {
  const r = defaultSteeringDateRange();
  return { dateFrom: r.from, dateTo: r.to, preset: FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.preset };
}

/**
 * Shipped starter set. Admin/tenant extension: add future rows or feature flags elsewhere — not in this static list.
 */
export const FINANCE_STEERING_STARTER_PRESETS: readonly FinanceSteeringStarterPresetDefinition[] = [
  {
    id: "open_receivables_current",
    labelKey: "finance.steeringSingleView.savedViews.presets.openReceivablesCurrent",
    query: normalizeFinanceSteeringSingleViewQuery({
      ...baseFromPreset("90d"),
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
      status: "open",
    }),
  },
  {
    id: "cash_in_vs_outflow_30d",
    labelKey: "finance.steeringSingleView.savedViews.presets.cashInVsOutflow30d",
    query: normalizeFinanceSteeringSingleViewQuery({
      ...baseFromPreset("30d"),
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "cash_out_executed",
      compareMode: "metric_vs_metric",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    }),
  },
  {
    id: "project_forecast_focus",
    labelKey: "finance.steeringSingleView.savedViews.presets.projectForecastFocus",
    query: normalizeFinanceSteeringSingleViewQuery({
      ...defaultWindow(),
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
      // project intentionally unset — user selects project in filter bar (module contract).
    }),
  },
  {
    id: "overdue_receivables",
    labelKey: "finance.steeringSingleView.savedViews.presets.overdueReceivables",
    query: normalizeFinanceSteeringSingleViewQuery({
      ...baseFromPreset("90d"),
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
      status: "overdue",
    }),
  },
];

export function financeSteeringStarterPresetById(
  id: FinanceSteeringStarterPresetId
): FinanceSteeringStarterPresetDefinition | undefined {
  return FINANCE_STEERING_STARTER_PRESETS.find((p) => p.id === id);
}

/** Query-level check: preset must not use a comparison mode that is immediately blocked by A4 rules. */
export function financeSteeringPresetQueryIsAllowedAtContractLevel(query: FinanceSteeringSingleViewQuery): boolean {
  const res = resolveFinanceSteeringSingleViewComparison(query);
  return res.blockedReasonKey === undefined;
}
