import { isValidUuid } from "@/lib/finance/plan-budget-lines-validation";
import { isValidYearMonth, normalizeMonthRange } from "@/lib/finance/finance-month-range";
import type { BvaActualModeParam } from "@/lib/finance/budget-vs-actual-ui-patterns";
import { Routes } from "@/lib/routes";
import { buildBudgetVsActualHref } from "@/app/(main)/dashboard/finance/budget-vs-actual/_lib/budget-vs-actual-client-query";

export type ActualFamiliesBrowseQuery = {
  month: string;
  monthTo: string;
  legalEntityId: string;
  projectId: string;
  scenarioId: string;
  vendorId: string;
  employeeId: string;
};

export function parseActualFamiliesBrowseQuery(
  sp: Record<string, string | undefined>,
  defaultMonth: string,
  defaultScenarioId: string,
): ActualFamiliesBrowseQuery {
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
    vendorId:
      sp.vendorId?.trim() && isValidUuid(sp.vendorId.trim()) ? sp.vendorId.trim() : "",
    employeeId:
      sp.employeeId?.trim() && isValidUuid(sp.employeeId.trim()) ? sp.employeeId.trim() : "",
  };
}

export function actualFamiliesFiltersActive(
  query: ActualFamiliesBrowseQuery,
  defaultMonth: string,
  defaultScenarioId: string,
): boolean {
  return Boolean(
    query.month !== defaultMonth ||
      query.monthTo !== query.month ||
      query.legalEntityId ||
      query.projectId ||
      (query.scenarioId && query.scenarioId !== defaultScenarioId) ||
      query.vendorId ||
      query.employeeId,
  );
}

export type ActualFamiliesSortColumn =
  | "project"
  | "currency"
  | "vendor"
  | "employee"
  | "plan"
  | "invoiceIssued"
  | "cashPayment"
  | "vendorAp"
  | "fepr";

export type ActualFamiliesSortOrder = "asc" | "desc";

export function sortActualFamiliesRows<
  T extends {
    project_label: string;
    currency_code: string;
    vendor_label: string;
    employee_label: string;
    plan_minor: bigint;
    invoice_issued_actual_minor: bigint;
    cash_payment_actual_minor: bigint;
    vendor_ap_cost_actual_minor: bigint;
    employee_payment_run_actual_minor: bigint;
  },
>(rows: T[], sort: ActualFamiliesSortColumn, order: ActualFamiliesSortOrder): T[] {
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
      case "plan":
        return dir * (Number(a.plan_minor) - Number(b.plan_minor));
      case "invoiceIssued":
        return dir * (Number(a.invoice_issued_actual_minor) - Number(b.invoice_issued_actual_minor));
      case "cashPayment":
        return dir * (Number(a.cash_payment_actual_minor) - Number(b.cash_payment_actual_minor));
      case "vendorAp":
        return dir * (Number(a.vendor_ap_cost_actual_minor) - Number(b.vendor_ap_cost_actual_minor));
      case "fepr":
        return dir * (Number(a.employee_payment_run_actual_minor) - Number(b.employee_payment_run_actual_minor));
      default:
        return 0;
    }
  });
}

export function buildActualFamiliesHref(query: ActualFamiliesBrowseQuery): string {
  const params = new URLSearchParams();
  if (query.month) params.set("month", query.month);
  if (query.monthTo && query.monthTo !== query.month) params.set("monthTo", query.monthTo);
  if (query.legalEntityId) params.set("legalEntityId", query.legalEntityId);
  if (query.projectId) params.set("projectId", query.projectId);
  if (query.scenarioId) params.set("scenarioId", query.scenarioId);
  if (query.vendorId) params.set("vendorId", query.vendorId);
  if (query.employeeId) params.set("employeeId", query.employeeId);
  const qs = params.toString();
  return qs ? `${Routes.finance.actualFamiliesComparison}?${qs}` : Routes.finance.actualFamiliesComparison;
}

export function buildBudgetVsActualHrefFromActualFamilies(
  query: ActualFamiliesBrowseQuery,
  actualMode: BvaActualModeParam,
): string {
  return buildBudgetVsActualHref({
    month: query.month,
    monthTo: query.monthTo,
    legalEntityId: query.legalEntityId,
    projectId: query.projectId,
    scenarioId: query.scenarioId,
    actualMode,
    vendorId: query.vendorId,
    employeeId: query.employeeId,
  });
}
