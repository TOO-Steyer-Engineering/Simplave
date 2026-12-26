/** Rollen, die Personalakten und HR-Uploads sehen/ändern dürfen (wie hr_core_can_manage). */
const HR_CORE_MANAGE = new Set(["admin", "it/admin", "office", "hr"]);

/** Qualifikations-Dokumente: enger als Core — ohne Rolle office. */
const HR_PLUS_STAFF = new Set(["admin", "it/admin", "hr"]);

function normalizedRoleSet(roleNames: string[]): Set<string> {
  return new Set(roleNames.map((name) => name.trim().toLowerCase()).filter(Boolean));
}

export function hasHrCoreManageRole(roleNames: string[]): boolean {
  const roles = normalizedRoleSet(roleNames);
  for (const role of roles) {
    if (HR_CORE_MANAGE.has(role)) return true;
  }
  return false;
}

export function hasHrPlusStaffRole(roleNames: string[]): boolean {
  const roles = normalizedRoleSet(roleNames);
  for (const role of roles) {
    if (HR_PLUS_STAFF.has(role)) return true;
  }
  return false;
}
