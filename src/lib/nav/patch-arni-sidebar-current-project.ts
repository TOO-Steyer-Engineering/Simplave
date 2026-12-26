import type { BuildArniSidebarProjectRef } from "@/lib/nav/build-arni-sidebar-sections";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

/**
 * Früher: openProject-Slot unter Projekte-L2.
 * Jetzt: Projekte ist flacher L1-Link → kein Unterpunkt mehr (No-Op).
 * Signatur bleibt für den Sidebar-Hook stabil.
 */
export function patchArniSidebarCurrentProject(
  sections: SidebarSection[],
  _pathname: string,
  _currentProject: BuildArniSidebarProjectRef | null,
): SidebarSection[] {
  return sections;
}
