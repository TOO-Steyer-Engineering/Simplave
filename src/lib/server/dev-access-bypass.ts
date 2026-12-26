/**
 * Dev-only: gleiche Bedingungen wie früher `devForceFullSidebar` im Main-Layout.
 * Wenn die Sidebar Module zeigt, aber `has_permission` / RLS keine Rollen liefert,
 * verhindern diese Flags sonst unnötige Redirects auf `/dashboard`.
 *
 * – `DEV_FULL_SIDEBAR=1`: jeder eingeloggte User in development
 * – `DEV_FAST_LOGIN=1` + `DEV_FAST_LOGIN_ADMIN_EMAIL` = eingeloggte E-Mail
 *
 * Nicht in Produktion (`NODE_ENV` muss `development` sein).
 */

export function shouldBypassTenantPermissionChecksInDev(
  userEmail: string | null | undefined
): boolean {
  if (process.env.NODE_ENV !== "development") return false;
  if (process.env.DEV_FULL_SIDEBAR === "1") return true;
  if (process.env.DEV_FAST_LOGIN !== "1") return false;
  const expected = process.env.DEV_FAST_LOGIN_ADMIN_EMAIL?.trim().toLowerCase();
  const actual = userEmail?.trim().toLowerCase() ?? "";
  return Boolean(expected && actual && expected === actual);
}

/**
 * Für Server-Pages mit Rollencheck: true → caller soll `redirect("/dashboard")` ausführen.
 */
export function shouldRedirectToDashboardForRoleDenial(
  canAccess: boolean,
  userEmail: string | null | undefined
): boolean {
  if (canAccess) return false;
  if (shouldBypassTenantPermissionChecksInDev(userEmail)) return false;
  return true;
}
