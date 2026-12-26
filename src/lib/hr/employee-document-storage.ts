import { sanitizeFolderKey } from "@/lib/files/cases-space";

/** Wurzel im Unternehmens-Space (oCIS) — ein Ordner pro Mitarbeiter darunter. */
export const EMPLOYEE_FILES_ROOT = "Personal";

export const EMPLOYEE_DOCUMENT_CATEGORIES = [
  "GENERAL",
  "CERTIFICATE",
  "CONTRACT",
  "TIMESHEET",
  "ID_DOC",
  "QUALIFICATION",
  "OTHER",
] as const;

export type EmployeeDocumentCategory = (typeof EMPLOYEE_DOCUMENT_CATEGORIES)[number];

export function isEmployeeDocumentCategory(value: string): value is EmployeeDocumentCategory {
  return (EMPLOYEE_DOCUMENT_CATEGORIES as readonly string[]).includes(value);
}

export type EmployeeFolderIdentity = {
  id: string;
  employee_number?: string | null;
  first_name?: string | null;
  last_name?: string | null;
};

/**
 * Ordnername: `{Personalnr|Kurz-ID}_{Nachname}_{Vorname}` — stabil pro Mitarbeiter.
 */
export function buildEmployeeFolderKey(employee: EmployeeFolderIdentity): string {
  const number = (employee.employee_number ?? "").trim() || employee.id.replace(/-/g, "").slice(0, 8);
  const last = sanitizeFolderKey((employee.last_name ?? "").trim() || "Mitarbeiter");
  const first = sanitizeFolderKey((employee.first_name ?? "").trim());
  const namePart = first !== "" && first !== "Mitarbeiter" ? `${last}_${first}` : last;
  return sanitizeFolderKey(`${number}_${namePart}`);
}

export function employeeDocumentStoragePath(employee: EmployeeFolderIdentity): string {
  return `${EMPLOYEE_FILES_ROOT}/${buildEmployeeFolderKey(employee)}`;
}

export function employeeDocumentCategoryI18nKey(
  category: string,
): `dashboard.personnel.hrCore.employees.form.documentCategories.${EmployeeDocumentCategory}` {
  const normalized = isEmployeeDocumentCategory(category) ? category : "OTHER";
  return `dashboard.personnel.hrCore.employees.form.documentCategories.${normalized}`;
}
