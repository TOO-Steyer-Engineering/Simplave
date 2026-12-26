import { foldSectionsForCompact } from "@/lib/nav/fold-group-label-items-for-compact";
import {
  getActiveItemHrefInSection,
  type SidebarItem,
  type SidebarSection,
  type SidebarSubItem,
} from "@/lib/nav/sidebar-nav-utils";

export type NavSibling = { href: string; label: string };

export type NavSiblingGroup = {
  parentHref: string;
  siblings: NavSibling[];
  currentHref: string;
};

function hrefMatchesPath(href: string, pathname: string): boolean {
  if (pathname === href) return true;
  if (href === "/" || !href) return false;
  return pathname.startsWith(`${href}/`);
}

function pathPrefixMatches(pathPrefix: string | string[] | undefined, pathname: string): boolean {
  if (!pathPrefix) return false;
  const prefixes = Array.isArray(pathPrefix) ? pathPrefix : [pathPrefix];
  return prefixes.some((p) => p && p !== "/" && (pathname === p || pathname.startsWith(`${p}/`)));
}

function nodeMatches(node: { href: string; pathPrefix?: string | string[] }, pathname: string): boolean {
  return hrefMatchesPath(node.href, pathname) || pathPrefixMatches(node.pathPrefix, pathname);
}

function siblingLabel(label: SidebarSubItem["label"]): string {
  return typeof label === "string" ? label : "";
}

function toSiblings(subs: SidebarSubItem[]): NavSibling[] {
  return subs.map((sub) => ({ href: sub.href, label: siblingLabel(sub.label) }));
}

function pickCurrent(subs: SidebarSubItem[], pathname: string): string | null {
  let best: string | null = null;
  let bestLen = 0;
  for (const sub of subs) {
    if (!nodeMatches(sub, pathname)) continue;
    const spec = sub.href.length + (pathname === sub.href ? 1000 : 0);
    if (spec >= bestLen) {
      best = sub.href;
      bestLen = spec;
    }
  }
  return best;
}

function fromParent(
  parentHref: string,
  subs: SidebarSubItem[] | undefined,
  pathname: string,
): NavSiblingGroup | null {
  if (!subs || subs.length < 2) return null;
  const currentHref = pickCurrent(subs, pathname);
  if (!currentHref) return null;
  return { parentHref, siblings: toSiblings(subs), currentHref };
}

function walkSubs(subs: SidebarSubItem[], pathname: string): NavSiblingGroup | null {
  for (const sub of subs) {
    const nested = fromParent(sub.href, sub.subItems, pathname);
    if (nested) return nested;
    if (sub.subItems?.length) {
      const deeper = walkSubs(sub.subItems, pathname);
      if (deeper) return deeper;
    }
  }
  return null;
}

function walkItems(items: SidebarItem[], pathname: string): NavSiblingGroup | null {
  for (const item of items) {
    const atItem = fromParent(item.href, item.subItems, pathname);
    if (atItem) return atItem;
    if (item.subItems?.length) {
      const nested = walkSubs(item.subItems, pathname);
      if (nested) return nested;
    }
  }
  return null;
}

export function collectNavSiblings(
  sections: readonly SidebarSection[],
  pathname: string,
): NavSiblingGroup | null {
  if (!pathname) return null;
  for (const section of sections) {
    const found = walkItems(section.items, pathname);
    if (found) return found;
  }
  return null;
}

function itemToSibling(item: SidebarItem): NavSibling {
  return { href: item.href, label: typeof item.label === "string" ? item.label : "" };
}

function collectSectionSiblings(
  sections: readonly SidebarSection[],
  pathname: string,
): NavSiblingGroup | null {
  for (const section of sections) {
    if (!getActiveItemHrefInSection(section, pathname)) continue;
    if (section.items.length < 2) continue;
    const currentHref =
      pickCurrent(
        section.items.map((item) => ({ href: item.href, pathPrefix: item.pathPrefix, label: item.label })),
        pathname,
      ) ?? section.items[0]!.href;
    return {
      parentHref: section.baseHref || section.items[0]!.href,
      siblings: section.items.map(itemToSibling),
      currentHref,
    };
  }
  return null;
}

/** Kompakt: zuerst Gruppen-Geschwister, sonst alle Blätter der Sektion (Alltag, CRM, …). */
export function collectCompactNavSiblings(
  sections: readonly SidebarSection[],
  pathname: string,
): NavSiblingGroup | null {
  const folded = foldSectionsForCompact(sections);
  return collectNavSiblings(folded, pathname) ?? collectSectionSiblings(folded, pathname);
}
