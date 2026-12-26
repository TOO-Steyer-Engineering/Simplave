import { Routes } from "@/lib/routes";
import type { SidebarItem, SidebarSection, SidebarSubItem } from "@/lib/nav/sidebar-nav-utils";

function isTimeTrackingHref(href: string): boolean {
  return href === Routes.selfService.timetracking;
}

function filterItemsRequiringEmployee<T extends SidebarItem | SidebarSubItem>(items: T[]): T[] {
  return items
    .filter((item) => !isTimeTrackingHref(item.href))
    .map((item) =>
      item.subItems?.length ? { ...item, subItems: filterItemsRequiringEmployee(item.subItems) } : item,
    );
}

/** Zeiterfassung braucht ein verknüpftes HR-Mitarbeiterkonto; ohne Profil aus der Sidebar nehmen. */
export function filterSidebarForEmployeeProfile(
  sections: SidebarSection[],
  hasEmployeeProfile: boolean,
): SidebarSection[] {
  if (hasEmployeeProfile) return sections;
  return sections.map((section) => ({
    ...section,
    items: filterItemsRequiringEmployee(section.items),
  }));
}
