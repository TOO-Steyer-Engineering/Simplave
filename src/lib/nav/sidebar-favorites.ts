import type { SidebarItem, SidebarSection, SidebarSubItem } from "@/lib/nav/sidebar-nav-utils";

export const FAVORITES_SECTION_ID = "favorites";
export const SIDEBAR_FAVORITES_LIMIT = 20;
export const DASHBOARD_SECTION_ID = "dashboard";
export const OVERVIEW_SECTION_ID = "overview";
export const ALLTAG_SECTION_ID = "alltag";

const FAVORITES_ANCHOR_SECTION_IDS = [
  ALLTAG_SECTION_ID,
  OVERVIEW_SECTION_ID,
  DASHBOARD_SECTION_ID,
] as const;

function isPlausibleNavHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//") && href.length < 200 && !href.includes("\\");
}

function asNavNode(node: SidebarItem | SidebarSubItem): SidebarItem {
  return {
    href: node.href,
    label: node.label,
    hoverCard: node.hoverCard,
    sidebarDialog: "sidebarDialog" in node ? node.sidebarDialog : undefined,
    exact: "exact" in node ? node.exact : undefined,
    pathPrefix: node.pathPrefix,
  };
}

function walkNavNodes(
  nodes: Array<SidebarItem | SidebarSubItem>,
  into: Map<string, SidebarItem>,
): void {
  for (const node of nodes) {
    if (typeof node.href === "string" && node.href && !into.has(node.href)) {
      into.set(node.href, asNavNode(node));
    }
    if (node.subItems?.length) walkNavNodes(node.subItems, into);
  }
}

/** Flacher href-Index über alle Sektionen außer Favoriten. */
export function flattenVisibleNavHrefs(sections: SidebarSection[]): Map<string, SidebarItem> {
  const map = new Map<string, SidebarItem>();
  for (const section of sections) {
    if (section.id === FAVORITES_SECTION_ID) continue;
    walkNavNodes(section.items, map);
  }
  return map;
}

export function resolveFavoriteItems(
  storedHrefs: string[],
  sections: SidebarSection[],
): SidebarItem[] {
  const index = flattenVisibleNavHrefs(sections);
  const items: SidebarItem[] = [];
  for (const href of storedHrefs) {
    const found = index.get(href);
    if (found) items.push({ ...found, subItems: undefined });
  }
  return items;
}

export function composeSidebarWithFavorites(
  sections: SidebarSection[],
  storedHrefs: string[],
  meta: { label: string; icon?: SidebarSection["icon"] },
): SidebarSection[] {
  const rest = sections.filter((section) => section.id !== FAVORITES_SECTION_ID);
  return insertFavoritesSection(rest, resolveFavoriteItems(storedHrefs, rest), meta);
}

export function insertFavoritesSection(
  sections: SidebarSection[],
  items: SidebarItem[],
  meta: { label: string; icon?: SidebarSection["icon"] },
): SidebarSection[] {
  const favoriteSection: SidebarSection = {
    id: FAVORITES_SECTION_ID,
    label: meta.label,
    icon: meta.icon,
    items,
  };
  const anchorIndex = FAVORITES_ANCHOR_SECTION_IDS.reduce((found, id) => {
    if (found >= 0) return found;
    return sections.findIndex((section) => section.id === id);
  }, -1);
  if (anchorIndex < 0) return [favoriteSection, ...sections];
  return [
    ...sections.slice(0, anchorIndex + 1),
    favoriteSection,
    ...sections.slice(anchorIndex + 1),
  ];
}

export function parseFavoriteHrefs(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((value): value is string => typeof value === "string");
}

export function sanitizeFavoriteHrefs(input: {
  nextHrefs: unknown;
  visibleHrefs: Iterable<string>;
  storedHrefs: Iterable<string>;
  limit?: number;
}): string[] {
  const limit = input.limit ?? SIDEBAR_FAVORITES_LIMIT;
  const visible = new Set(input.visibleHrefs);
  const stored = new Set(input.storedHrefs);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of parseFavoriteHrefs(input.nextHrefs)) {
    if (!isPlausibleNavHref(value) || seen.has(value)) continue;
    if (!visible.has(value) && !stored.has(value)) continue;
    seen.add(value);
    result.push(value);
    if (result.length >= limit) break;
  }

  return result;
}

/** Ziehen ändert nur sichtbare Slots; unsichtbare hrefs behalten ihren Index. */
export function reorderVisibleFavorites(storedHrefs: string[], visibleOrder: string[]): string[] {
  const visibleSet = new Set(visibleOrder);
  const queue = [...visibleOrder];
  return storedHrefs.map((href) => {
    if (!visibleSet.has(href)) return href;
    return queue.shift() ?? href;
  });
}

export function toggleFavoriteHref(
  storedHrefs: string[],
  href: string,
  limit: number = SIDEBAR_FAVORITES_LIMIT,
): string[] {
  if (storedHrefs.includes(href)) return storedHrefs.filter((item) => item !== href);
  if (storedHrefs.length >= limit) return storedHrefs;
  return [...storedHrefs, href];
}

/** Erste vier Favoriten sind die iPhone-Tabs — nach vorn schieben ändert die Fußleiste. */
export function moveFavoriteHrefToFront(storedHrefs: string[], href: string): string[] {
  if (!storedHrefs.includes(href) || storedHrefs[0] === href) return storedHrefs;
  return [href, ...storedHrefs.filter((item) => item !== href)];
}
