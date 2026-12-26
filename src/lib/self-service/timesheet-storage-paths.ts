const BUCKET = "hr-timesheets";

export function timesheetObjectPrefix(
  tenantId: string,
  employeeId: string,
  scopeKey: string,
  year: number,
  month: number,
): string {
  const monthPadded = String(month).padStart(2, "0");
  return `${tenantId}/${employeeId}/${scopeKey}/${year}-${monthPadded}`;
}

export function timesheetPdfPath(prefix: string, version: number): string {
  return `${prefix}/v${version}.pdf`;
}

export function timesheetCustomerSignaturePath(prefix: string, version: number): string {
  return `${prefix}/v${version}-customer.png`;
}

export function timesheetEmployeeSignaturePath(prefix: string, version: number): string {
  return `${prefix}/v${version}-employee.png`;
}

/** Hinterlegte Unterschrift des Mitarbeiters (für Stundenzettel, gilt für alle Monate). */
export function employeeStoredSignaturePath(tenantId: string, employeeId: string): string {
  return `${tenantId}/${employeeId}/_signature/employee.png`;
}

export { BUCKET as TIMESHEET_BUCKET };
