/** Aktiver Hub-Tab: exakte Route oder Subpfad (VTG-07). */
export function isShellHubNavItemActive(href: string, pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname === href) return true;
  if (href !== "/" && pathname.startsWith(`${href}/`)) return true;
  return false;
}
