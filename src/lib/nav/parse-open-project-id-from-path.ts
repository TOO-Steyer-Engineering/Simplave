const PROJECT_HUB_SEGMENTS = new Set([
  "list",
  "favorites",
  "recent",
  "site-logs",
  "members",
  "reports",
  "portfolio",
  "compliance",
]);

const PROJECT_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.replace(/\/+$/, "");
  }
  return pathname;
}

/** Projekt-UUID aus `/dashboard/projects/{id}` (nicht Hub-Routen wie list/reports). */
export function parseOpenProjectIdFromPath(pathname: string): string | null {
  const pathOnly = pathname.split("?")[0] ?? pathname;
  const normalized = normalizePathname(pathOnly);
  const match = normalized.match(/^\/dashboard\/projects\/([^/]+)/);
  if (!match) return null;

  const segment = match[1];
  if (PROJECT_HUB_SEGMENTS.has(segment)) return null;
  if (!PROJECT_ID_RE.test(segment)) return null;

  return segment;
}
