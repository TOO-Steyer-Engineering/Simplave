import { Routes } from "@/lib/routes";
import { buildFinanceInvoicesListHrefForProject } from "@/lib/finance/finance-invoices-list-project-filter";
import type { ProjectHoursForecastCommercialsSnapshot } from "@/lib/projects/project-hours-forecast-commercials-read-model";

export function formatResolvedHoursDisplay(h: number): string {
  if (Number.isInteger(h)) return String(h);
  return h.toFixed(2).replace(/\.?0+$/, "");
}

export function pickPrimaryMinorAmount(
  rows: readonly { currency_code: string; amount: bigint }[],
  preferredCurrency: string | null,
): { currency_code: string; amount: bigint } | null {
  if (rows.length === 0) return null;
  const pref = preferredCurrency?.trim().toUpperCase() ?? "";
  if (pref) {
    const hit = rows.find((r) => r.currency_code.toUpperCase() === pref);
    if (hit) return { currency_code: hit.currency_code, amount: hit.amount };
  }
  const first = rows[0];
  return { currency_code: first.currency_code, amount: first.amount };
}

export function projectAdminHoursKpi(snapshot: ProjectHoursForecastCommercialsSnapshot | null) {
  if (snapshot == null) {
    return {
      resolvedHours: null as number | null,
      uncoveredCellCount: 0,
      monetaryMinor: null as bigint | null,
      monetaryCurrency: null as string | null,
      loadError: null as string | null,
    };
  }
  const s = snapshot.planning_hours_forecast_summary;
  const m = snapshot.load_error == null ? snapshot.hours_monetary_forecast : null;
  return {
    resolvedHours: s.total_resolved_hours,
    uncoveredCellCount: s.uncovered_cell_count,
    monetaryMinor: m != null ? m.total_monetized_minor : null,
    monetaryCurrency: m?.primary_currency_code ?? null,
    loadError: snapshot.load_error,
  };
}

export function buildProjectAdminDeepLinks(input: {
  projectId: string;
  scenarioId: string | null;
  yearMonth: string;
}) {
  const budgetForecast =
    input.scenarioId != null
      ? `/dashboard/projects/${input.projectId}/commercials/budget-forecast?scenarioId=${encodeURIComponent(input.scenarioId)}`
      : `/dashboard/projects/${input.projectId}/commercials/budget-forecast`;
  const bvaQs = new URLSearchParams();
  bvaQs.set("month", input.yearMonth);
  bvaQs.set("projectId", input.projectId);
  if (input.scenarioId) bvaQs.set("scenarioId", input.scenarioId);
  const planQs = new URLSearchParams();
  planQs.set("projectId", input.projectId);
  if (input.scenarioId) planQs.set("scenarioId", input.scenarioId);
  return {
    budgetForecast,
    financeBvA: `${Routes.finance.budgetVsActual}?${bvaQs.toString()}`,
    planBudget: `${Routes.finance.planBudget}?${planQs.toString()}`,
    invoices: buildFinanceInvoicesListHrefForProject(input.projectId),
  };
}
