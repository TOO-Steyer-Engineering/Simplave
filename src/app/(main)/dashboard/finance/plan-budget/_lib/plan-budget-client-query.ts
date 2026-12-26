import type { PlanBudgetLineWithLabels } from "@/lib/finance/plan-budget-lines-service";
import { isValidYearMonth, normalizeMonthRange } from "@/lib/finance/finance-month-range";
import {
  PLAN_BUDGET_BVA_MODE_VALUES,
  type PlanBudgetBvaMode,
} from "@/lib/finance/plan-budget-ui-patterns";

export type PlanBudgetBrowseQuery = {
  scenarioId: string;
  projectId: string;
  monthFrom: string;
  monthTo: string;
  bvaMode: PlanBudgetBvaMode | "";
  sort: "period" | "legalEntity" | "amount";
  order: "asc" | "desc";
};

export const PLAN_BUDGET_DEFAULT_QUERY: PlanBudgetBrowseQuery = {
  scenarioId: "",
  projectId: "",
  monthFrom: "",
  monthTo: "",
  bvaMode: "invoice",
  sort: "period",
  order: "desc",
};

export function parsePlanBudgetBrowseQuery(
  sp: Record<string, string | undefined>,
  defaultScenarioId: string,
): PlanBudgetBrowseQuery {
  const sortRaw = sp.sort ?? "period";
  const sort =
    sortRaw === "legalEntity" || sortRaw === "amount" ? sortRaw : "period";
  const bvaRaw = sp.bvaMode?.trim().toLowerCase() ?? sp.actualMode?.trim().toLowerCase() ?? "";
  const bvaMode = PLAN_BUDGET_BVA_MODE_VALUES.includes(bvaRaw as PlanBudgetBvaMode)
    ? (bvaRaw as PlanBudgetBvaMode)
    : bvaRaw === ""
      ? ""
      : "invoice";
  const scenarioParam = sp.scenarioId?.trim() ?? "";
  const monthFromRaw = sp.monthFrom?.trim() ?? sp.month?.trim() ?? "";
  const monthToRaw = sp.monthTo?.trim() ?? "";
  const monthRange =
    monthFromRaw && isValidYearMonth(monthFromRaw)
      ? normalizeMonthRange(monthFromRaw, monthToRaw || monthFromRaw)
      : null;
  return {
    scenarioId: scenarioParam || defaultScenarioId,
    projectId: sp.projectId?.trim() ?? "",
    monthFrom: monthRange?.monthFrom ?? "",
    monthTo: monthRange?.monthTo ?? "",
    bvaMode,
    sort,
    order: sp.order === "asc" ? "asc" : "desc",
  };
}

export function planBudgetFiltersActive(
  query: PlanBudgetBrowseQuery,
  defaultScenarioId: string,
): boolean {
  return Boolean(
    query.projectId ||
      (query.scenarioId && query.scenarioId !== defaultScenarioId) ||
      query.monthFrom ||
      query.bvaMode !== "invoice" ||
      query.sort !== "period" ||
      query.order !== "desc",
  );
}

export function filterPlanBudgetRows(
  rows: PlanBudgetLineWithLabels[],
  query: string,
): PlanBudgetLineWithLabels[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((row) => {
    const haystack = [
      row.scenario_name ?? "",
      row.period_start,
      row.legal_entity_name ?? "",
      row.project_label ?? "",
      row.cost_center_label ?? "",
      row.currency_code,
      String(row.plan_amount_minor),
      row.notes ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function sortPlanBudgetRows(
  rows: PlanBudgetLineWithLabels[],
  sort: PlanBudgetBrowseQuery["sort"],
  order: PlanBudgetBrowseQuery["order"],
): PlanBudgetLineWithLabels[] {
  const dir = order === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    let cmp = 0;
    if (sort === "legalEntity") {
      cmp = (a.legal_entity_name ?? "").localeCompare(b.legal_entity_name ?? "", undefined, {
        sensitivity: "base",
      });
    } else if (sort === "amount") {
      cmp = a.plan_amount_minor - b.plan_amount_minor;
    } else {
      cmp = a.period_start.localeCompare(b.period_start);
    }
    return cmp * dir;
  });
}
