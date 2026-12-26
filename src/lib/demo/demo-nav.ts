import type { SidebarItem, SidebarSection, SidebarSubItem } from "@/lib/nav/sidebar-nav-utils";

/**
 * Demo-Modus: es soll ALLES Relevante gezeigt werden (alle Funktionen), nur
 * echte Admin-/Technik-Bereiche werden ausgeblendet. Die Nur-Ansicht (read-only)
 * wird an anderer Stelle erzwungen, nicht durch Wegsperren der Navigation.
 *
 * Denylist statt Allowlist → neue Module tauchen automatisch in der Demo auf.
 * Außerhalb des Demo-Modus reiner No-Op (kein Einfluss auf den Normalbetrieb).
 *
 * Arni-IA: Admin sitzt als L2 unter `unternehmen` (kein L1 `settings` mehr).
 */
const DEMO_HIDDEN_SECTION_IDS = new Set(["settings"]);

function isDemoHiddenHref(href: string): boolean {
  return (
    href.startsWith("/settings") ||
    href.startsWith("/company") ||
    href.includes("/integrations/automations")
  );
}

function filterDemoItems<T extends SidebarItem | SidebarSubItem>(items: T[]): T[] {
  return items
    .filter((item) => !isDemoHiddenHref(item.href))
    .map((item) =>
      item.subItems?.length ? { ...item, subItems: filterDemoItems(item.subItems) } : item,
    );
}

export function filterSidebarForDemo(
  sections: SidebarSection[],
  demoMode: boolean,
): SidebarSection[] {
  if (!demoMode || !Array.isArray(sections)) return sections;
  return sections
    .filter((section) => section && !DEMO_HIDDEN_SECTION_IDS.has(section.id))
    .map((section) => ({
      ...section,
      items: filterDemoItems(section.items),
    }));
}
