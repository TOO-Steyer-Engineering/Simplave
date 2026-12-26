import {
  DEFAULT_PROJECT_L3_TAB,
  mapProjectPathToTab,
  projectCanonicalHref,
} from "@/lib/nav/arni-menu-ia";

export function legacyProjectPathToCanonical(pathname: string, projectId: string): string {
  const mapped = mapProjectPathToTab(pathname, projectId);

  if (mapped === null || "redirectToOverview" in mapped) {
    return projectCanonicalHref(projectId, DEFAULT_PROJECT_L3_TAB);
  }

  return projectCanonicalHref(projectId, mapped.tab);
}
