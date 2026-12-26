export const EMPLOYEE_STATUS_VALUES = [
  "ACTIVE",
  "ONBOARDING",
  "OFFBOARDING",
  "INACTIVE",
] as const;

export type EmployeeStatusValue = (typeof EMPLOYEE_STATUS_VALUES)[number];

const BASE = "dashboard.personnel.hrCore.employees.status" as const;

export function normalizeEmployeeStatus(
  status: string | null | undefined,
): EmployeeStatusValue {
  const upper = (status ?? "ACTIVE").trim().toUpperCase();
  if ((EMPLOYEE_STATUS_VALUES as readonly string[]).includes(upper)) {
    return upper as EmployeeStatusValue;
  }
  return "ACTIVE";
}

export function employeeStatusI18nKey(status: string | null | undefined): string {
  return `${BASE}.${normalizeEmployeeStatus(status)}`;
}
