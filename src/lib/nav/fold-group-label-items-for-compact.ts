import { chunkSidebarItemsByGroupLabel, type SidebarItem, type SidebarSection } from "@/lib/nav/sidebar-nav-utils";

function pathPrefixesOf(item: SidebarItem): string[] {
  const extra = item.pathPrefix
    ? Array.isArray(item.pathPrefix)
      ? item.pathPrefix
      : [item.pathPrefix]
    : [];
  return [item.href, ...extra].filter((p) => Boolean(p) && p !== "/");
}

export function foldGroupLabelItemsForCompact(items: readonly SidebarItem[]): SidebarItem[] {
  const out: SidebarItem[] = [];
  for (const chunk of chunkSidebarItemsByGroupLabel(items)) {
    if (chunk.kind === "loose" || chunk.items.length < 2) {
      out.push(...chunk.items);
      continue;
    }
    const first = chunk.items[0]!;
    out.push({
      href: first.href,
      label: chunk.label,
      pathPrefix: chunk.items.flatMap(pathPrefixesOf),
      subItems: chunk.items.map((item) => ({
        href: item.href,
        label: item.label,
        pathPrefix: item.pathPrefix,
        hoverCard: item.hoverCard,
        subItems: item.subItems,
      })),
    });
  }
  return out;
}

export function foldSectionsForCompact(sections: readonly SidebarSection[]): SidebarSection[] {
  return sections.map((section) => ({
    ...section,
    items: foldGroupLabelItemsForCompact(section.items),
  }));
}

/** Eine Hub-Zeile pro Modul; Blätter bleiben als einklappbare subItems. */
export function foldSectionsToCompactRows(sections: readonly SidebarSection[]): SidebarSection[] {
  return foldSectionsForCompact(sections).map((section) => {
    if (section.id === "favorites") return section;
    const items = section.items;
    if (items.length <= 1 && !items[0]?.subItems?.length) return section;
    const href = section.baseHref || items[0]!.href;
    return {
      ...section,
      items: [
        {
          href,
          label: section.label,
          pathPrefix: items.flatMap(pathPrefixesOf),
          subItems: items.map((item) => ({
            href: item.href,
            label: item.label,
            pathPrefix: item.pathPrefix,
            hoverCard: item.hoverCard,
            subItems: item.subItems,
          })),
        },
      ],
    };
  });
}

/** Hub-Zeile auflösen: Section-Header bleibt, Kinder direkt darunter. */
export function unwrapCompactHubSection(section: SidebarSection): SidebarSection {
  const hub = section.items.length === 1 ? section.items[0] : null;
  if (!hub?.subItems?.length) return section;
  return {
    ...section,
    items: hub.subItems.map((sub) => ({
      href: sub.href,
      label: sub.label,
      pathPrefix: sub.pathPrefix,
      hoverCard: sub.hoverCard,
      subItems: sub.subItems,
    })),
  };
}
