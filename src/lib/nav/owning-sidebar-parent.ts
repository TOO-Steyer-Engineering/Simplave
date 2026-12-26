import type { SidebarItem, SidebarSection, SidebarSubItem } from "@/lib/nav/sidebar-nav-utils";

function treeContains(nodes: SidebarSubItem[] | undefined, href: string): boolean {
  if (!nodes?.length) return false;
  return nodes.some((node) => node.href === href || treeContains(node.subItems, href));
}

export function owningSidebarParentHref(
  section: SidebarSection,
  activeHref: string | null,
): string | null {
  if (!activeHref) return null;
  for (const item of section.items) {
    if (item.href === activeHref) return item.href;
    if (treeContains(item.subItems, activeHref)) return item.href;
  }
  return activeHref;
}

export function compactHighlightHref(
  section: SidebarSection,
  pathname: string,
  getActive: (section: SidebarSection, pathname: string) => string | null,
): string | null {
  return owningSidebarParentHref(section, getActive(section, pathname));
}

export function itemHasVisibleSubItems(item: SidebarItem, _compact?: boolean): boolean {
  return Boolean(item.subItems?.length);
}

export function sidebarTopSubItemsExpanded(
  item: Pick<SidebarItem, "href" | "subItems" | "alwaysShowSubItems">,
  expandedTopParentHref: string | null,
): boolean {
  if (!item.subItems?.length) return false;
  if (item.alwaysShowSubItems) return true;
  return expandedTopParentHref === item.href;
}

export function sidebarParentClickExpandsOnly(
  item: Pick<SidebarItem, "subItems" | "alwaysShowSubItems">,
  subItemsExpanded: boolean,
): boolean {
  if (item.alwaysShowSubItems) return false;
  return Boolean(item.subItems?.length) && !subItemsExpanded;
}
