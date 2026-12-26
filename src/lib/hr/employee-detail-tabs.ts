export const EMPLOYEE_DETAIL_TABS = [
  "core",
  "org",
  "profile",
  "employment",
  "documents",
  "pay",
  "assignments",
  "roles",
  "custom",
  "history",
] as const;

export type EmployeeDetailTab = (typeof EMPLOYEE_DETAIL_TABS)[number];

export const DEFAULT_EMPLOYEE_DETAIL_TAB: EmployeeDetailTab = "core";

export function isEmployeeDetailTab(value: string | null | undefined): value is EmployeeDetailTab {
  return Boolean(value && (EMPLOYEE_DETAIL_TABS as readonly string[]).includes(value));
}
