/** Maps create/update query `error=` codes to employee-form i18n suffixes. */
export function employeeFormErrorMessageKey(
  error: string | null | undefined,
): "form.duplicateEmployeeNumber" | "form.deleteBlocked" | "form.deleteFailed" | null {
  if (error === "duplicate_employee_number") return "form.duplicateEmployeeNumber";
  if (error === "delete_blocked") return "form.deleteBlocked";
  if (error === "delete_failed") return "form.deleteFailed";
  return null;
}
