import type { BudgetVsActualActualMode } from "@/lib/finance/budget-vs-actual-service";
import {
  BVA_ACTUAL_MODE_PARAMS,
  type BvaActualModeParam,
} from "@/lib/finance/budget-vs-actual-ui-patterns";
import { isValidYearMonth, normalizeMonthRange } from "@/lib/finance/finance-month-range";
import { Routes } from "@/lib/routes";
import { isValidUuid } from "@/lib/finance/plan-budget-lines-validation";

export type BudgetVsActualBrowseQuery = {
  month: string;
  monthTo: string;
  legalEntityId: string;
  projectId: string;
  scenarioId: string;
  actualMode: BvaActualModeParam;
  vendorId: string;
  employeeId: string;
};

export function parseBvaActualModeParam(raw: string | undefined): BvaActualModeParam {
  const v = raw?.trim().toLowerCase();
  if (BVA_ACTUAL_MODE_PARAMS.includes(v as BvaActualModeParam)) {
    return v as BvaActualModeParam;
  }
  return "invoice";
}

export function bvaActualModeToService(mode: BvaActualModeParam): BudgetVsActualActualMode {
  if (mode === "cash") return "cash_payment";
  if (mode === "ap") return "vendor_ap_cost";
  if (mode === "fepr") return "employee_payment_run";
  return "invoice_issued";
}

export function parseBudgetVsActualBrowseQuery(
  sp: Record<string, string | undefined>,
  defaultMonth: string,
  defaultScenarioId: string,
): BudgetVsActualBrowseQuery {
  const monthRaw = sp.month?.trim() || defaultMonth;
  const month = isValidYearMonth(monthRaw) ? monthRaw : defaultMonth;
  const monthToRaw = sp.monthTo?.trim() ?? "";
  const monthRange = normalizeMonthRange(month, monthToRaw || month);
  const monthTo = monthRange?.monthTo ?? month;
  const scenarioParam = sp.scenarioId?.trim() ?? "";
  return {
    month: monthRange?.monthFrom ?? month,
    monthTo,
    legalEntityId: sp.legalEntityId?.trim() ?? "",
    projectId:
      sp.projectId?.trim() && isValidUuid(sp.projectId.trim()) ? sp.projectId.trim() : "",
    scenarioId: scenarioParam || defaultScenarioId,
    actualMode: parseBvaActualModeParam(sp.actualMode),
    vendorId:
      sp.vendorId?.trim() && isValidUuid(sp.vendorId.trim()) ? sp.vendorId.trim() : "",
    employeeId:
      sp.employeeId?.trim() && isValidUuid(sp.employeeId.trim()) ? sp.employeeId.trim() : "",
  };
}

export function budgetVsActualFiltersActive(
  query: BudgetVsActualBrowseQuery,
  defaultMonth: string,
  defaultScenarioId: string,
): boolean {
  return Boolean(
    query.month !== defaultMonth ||
      query.monthTo !== query.month ||
      query.legalEntityId ||
      query.projectId ||
      (query.scenarioId && query.scenarioId !== defaultScenarioId) ||
      query.actualMode !== "invoice" ||
      query.vendorId ||
      query.employeeId,
  );
}

export type BudgetVsActualSortColumn =
  | "project"
  | "currency"
  | "vendor"
  | "employee"
  | "planRevenue"
  | "planExpense"
  | "actual"
  | "variance"
  | "variancePct";

export type BudgetVsActualSortOrder = "asc" | "desc";

export function sortBudgetVsActualRows<
  T extends {
    project_label: string;
    currency_code: string;
    vendor_label: string;
    employee_label: string;
    plan_revenue_minor: bigint;
    plan_expense_minor: bigint;
    actual_minor: bigint;
    variance_minor: bigint;
    variance_pct: number | null;
  },
>(rows: T[], sort: BudgetVsActualSortColumn, order: BudgetVsActualSortOrder): T[] {
  const dir = order === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    switch (sort) {
      case "project":
        return (
          dir *
          a.project_label.localeCompare(b.project_label, undefined, { sensitivity: "base" }) ||
          a.currency_code.localeCompare(b.currency_code, undefined, { sensitivity: "base" })
        );
      case "currency":
        return dir * a.currency_code.localeCompare(b.currency_code, undefined, { sensitivity: "base" });
      case "vendor":
        return (
          dir *
          a.vendor_label.localeCompare(b.vendor_label, undefined, { sensitivity: "base" }) ||
          a.project_label.localeCompare(b.project_label, undefined, { sensitivity: "base" })
        );
      case "employee":
        return (
          dir *
          a.employee_label.localeCompare(b.employee_label, undefined, { sensitivity: "base" }) ||
          a.project_label.localeCompare(b.project_label, undefined, { sensitivity: "base" })
        );
      case "planRevenue":
        return dir * (Number(a.plan_revenue_minor) - Number(b.plan_revenue_minor));
      case "planExpense":
        return dir * (Number(a.plan_expense_minor) - Number(b.plan_expense_minor));
      case "actual":
        return dir * (Number(a.actual_minor) - Number(b.actual_minor));
      case "variance":
        return dir * (Number(a.variance_minor) - Number(b.variance_minor));
      case "variancePct": {
        const av = a.variance_pct ?? (order === "asc" ? Infinity : -Infinity);
        const bv = b.variance_pct ?? (order === "asc" ? Infinity : -Infinity);
        return dir * (av - bv);
      }
      default:
        return 0;
    }
  });
}

export function buildBudgetVsActualHref(query: BudgetVsActualBrowseQuery): string {
  const params = new URLSearchParams();
  if (query.month) params.set("month", query.month);
  if (query.monthTo && query.monthTo !== query.month) params.set("monthTo", query.monthTo);
  if (query.legalEntityId) params.set("legalEntityId", query.legalEntityId);
  if (query.projectId) params.set("projectId", query.projectId);
  if (query.scenarioId) params.set("scenarioId", query.scenarioId);
  if (query.actualMode && query.actualMode !== "invoice") {
    params.set("actualMode", query.actualMode);
  }
  if (query.vendorId) params.set("vendorId", query.vendorId);
  if (query.employeeId) params.set("employeeId", query.employeeId);
  const qs = params.toString();
  return qs ? `${Routes.finance.budgetVsActual}?${qs}` : Routes.finance.budgetVsActual;
}
