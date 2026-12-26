import { Routes } from "@/lib/routes";

export const HR_PAYROLL_TAB_KEYS = ["periods", "data", "allowances", "datev", "export"] as const;
export type HrPayrollTabKey = (typeof HR_PAYROLL_TAB_KEYS)[number];

const TAB_SEGMENT: Record<HrPayrollTabKey, string> = {
  periods: "periods",
  data: "monthly-data",
  allowances: "allowances",
  datev: "datev",
  export: "export",
};

const SEGMENT_TAB: Record<string, HrPayrollTabKey> = Object.fromEntries(
  Object.entries(TAB_SEGMENT).map(([tab, segment]) => [segment, tab as HrPayrollTabKey])
) as Record<string, HrPayrollTabKey>;

export const HR_PAYROLL_NAV_ORDER = [
  Routes.hr.payrollPeriods,
  Routes.hr.payrollMonthlyData,
  Routes.hr.payrollAllowances,
  Routes.hr.payrollExport,
] as const;

export const HR_PAYROLL_PATH_PREFIX = [Routes.hr.payroll, ...HR_PAYROLL_NAV_ORDER] as const;

export function hrPayrollTabFromSegment(segment: string): HrPayrollTabKey | null {
  return SEGMENT_TAB[segment] ?? null;
}

/** Legacy `?tab=` keys from the old single-page tabs. */
export function hrPayrollTabFromLegacyQuery(tab: string): HrPayrollTabKey | null {
  if ((HR_PAYROLL_TAB_KEYS as readonly string[]).includes(tab)) {
    return tab as HrPayrollTabKey;
  }
  return null;
}

export function hrPayrollRouteForTab(tab: HrPayrollTabKey): string {
  switch (tab) {
    case "periods":
      return Routes.hr.payrollPeriods;
    case "data":
      return Routes.hr.payrollMonthlyData;
    case "allowances":
      return Routes.hr.payrollAllowances;
    case "datev":
      return Routes.hr.payrollDatev;
    case "export":
      return Routes.hr.payrollExport;
  }
}

export function hrPayrollNavSubitemLabelKey(href: string): string {
  const keys: Record<string, string> = {
    [Routes.hr.payrollPeriods]: "dashboard.personnel.hrCore.payroll.periods",
    [Routes.hr.payrollMonthlyData]: "dashboard.personnel.hrCore.payroll.tabs.monthlyData",
    [Routes.hr.payrollAllowances]: "dashboard.personnel.hrCore.payroll.tabs.allowancesBenefits",
    [Routes.hr.payrollDatev]: "dashboard.personnel.hrCore.payroll.datevConfig",
    [Routes.hr.payrollExport]: "dashboard.personnel.hrCore.payroll.export",
  };
  return keys[href] ?? href;
}
