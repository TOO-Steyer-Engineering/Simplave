import { employeesHubUrl } from "@/lib/hr/employees-hub-url";
import {
  DEFAULT_EMPLOYEE_DETAIL_TAB,
  EMPLOYEE_DETAIL_TABS,
  type EmployeeDetailTab,
  isEmployeeDetailTab,
} from "@/lib/hr/employee-detail-tabs";

export {
  DEFAULT_EMPLOYEE_DETAIL_TAB,
  EMPLOYEE_DETAIL_TABS,
  type EmployeeDetailTab,
  isEmployeeDetailTab,
} from "@/lib/hr/employee-detail-tabs";

const EMPLOYEE_TAB_FORM_IDS: Partial<Record<EmployeeDetailTab, string>> = {
  core: "employee-detail-form-core",
  org: "employee-detail-form-org",
  profile: "employee-detail-form-profile",
};

export function employeeDetailTabFormId(tab: EmployeeDetailTab): string | null {
  return EMPLOYEE_TAB_FORM_IDS[tab] ?? null;
}

/** Kanonische Mitarbeiter-Hub-URL (Master–Detail) inkl. Tab. */
export function employeeDetailHref(
  employeeId: string,
  tab: string = DEFAULT_EMPLOYEE_DETAIL_TAB,
  extra?: { ok?: string; error?: string },
): string {
  const safeTab = isEmployeeDetailTab(tab) ? tab : DEFAULT_EMPLOYEE_DETAIL_TAB;
  return employeesHubUrl({
    employee: employeeId,
    tab: safeTab,
    ok: extra?.ok,
    error: extra?.error,
  });
}
