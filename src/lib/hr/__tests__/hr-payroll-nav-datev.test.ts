import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import {
  HR_PAYROLL_NAV_ORDER,
  hrPayrollTabFromSegment,
  hrPayrollRouteForTab,
} from "@/lib/hr/hr-payroll-nav";

describe("HR payroll sidebar after DATEV move", () => {
  it("does not list DATEV configuration among payroll work items", () => {
    expect([...HR_PAYROLL_NAV_ORDER]).toEqual([
      Routes.hr.payrollPeriods,
      Routes.hr.payrollMonthlyData,
      Routes.hr.payrollAllowances,
      Routes.hr.payrollExport,
    ]);
    expect(HR_PAYROLL_NAV_ORDER).not.toContain(Routes.hr.payrollDatev);
  });

  it("still recognizes the legacy datev segment so the page can redirect", () => {
    expect(hrPayrollTabFromSegment("datev")).toBe("datev");
    expect(hrPayrollRouteForTab("datev")).toBe(Routes.hr.payrollDatev);
  });
});
