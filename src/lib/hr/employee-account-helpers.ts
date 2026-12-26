export function resolveEmployeeAccountEmail(
  workEmail: string | null,
  email: string | null,
): string {
  return (workEmail ?? email ?? "").trim();
}

export function resolveEmployeeAccountDisplayName(
  firstName: string,
  lastName: string,
  fallback?: string | null,
): string {
  const first = firstName.trim();
  const last = lastName.trim();
  const fromName = [first, last].filter(Boolean).join(" ").trim();
  if (fromName) return fromName;
  return (fallback ?? "").trim();
}

export function defaultEmployeeRoleIds(
  roles: Array<{ id: string; name: string }>,
): string[] {
  const employeeRole = roles.find((role) => role.name.toLowerCase() === "employee");
  return employeeRole ? [employeeRole.id] : [];
}
