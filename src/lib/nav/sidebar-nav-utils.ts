export type SidebarDialogKind =
  | "mail"
  | "receiptScan"
  | "timetracking"
  | "internalAnnouncement";

export function isSidebarDialogItem(item: {
  sidebarDialog?: SidebarDialogKind;
}): item is { sidebarDialog: SidebarDialogKind } {
  return (
    item.sidebarDialog === "mail" ||
    item.sidebarDialog === "receiptScan" ||
    item.sidebarDialog === "timetracking" ||
    item.sidebarDialog === "internalAnnouncement"
  );
}

export type SidebarSubItem = {
  href: string;
  label: React.ReactNode;
  hoverCard?: { title: string; body: string };
  /** Optionaler Routen-Bereich: Unterpunkt ist aktiv für alle Pfade unter diesen Präfixen (Gruppen-Repräsentant im In-Page-Umschalter-Muster). */
  pathPrefix?: string | string[];
  /** Verschachtelte Unterpunkte (z. B. Menüleisten-Tabs unter einem Hub in der Sidebar). */
  subItems?: SidebarSubItem[];
};

export type SidebarItem = {
  href: string;
  label: React.ReactNode;
  /** Sidebar-Eintrag oeffnet ein Dialog-Fenster statt zu navigieren. */
  sidebarDialog?: SidebarDialogKind;
  /** Pfad-Präfix(e): Wenn gesetzt, ist das Item aktiv für alle pathname unter diesen Präfixen (VT-03, Vertical Tree / Hub). Unterstützt mehrere Präfixe für Routen mit unterschiedlichen Pfadstrukturen (z. B. /company und /settings/company). */
  pathPrefix?: string | string[];
  /** Wenn true, ist das Item nur bei exakter Pfadübereinstimmung aktiv (kein Prefix-Match). Nötig für Hub-Roots wie /dashboard, die Präfix vieler Untermodule sind. */
  exact?: boolean;
  subItems?: SidebarSubItem[];
  /** Unterpunkte immer sichtbar; Eltern-Klick navigiert statt erst aufzuklappen. */
  alwaysShowSubItems?: boolean;
  /** Optional HoverCard on the nav link (e.g. IA hints for finance entries). */
  hoverCard?: { title: string; body: string };
  /** Nicht klickbare Gruppenüberschrift vor diesem Blatt, wenn sie sich zum Vorgänger ändert. */
  groupLabel?: string;
  /** Dezente Trennlinie vor diesem Eintrag (z. B. aktuelles Projekt unter Favoriten). */
  sidebarDividerBefore?: boolean;
  /** SSR-Slot für openProject — wird clientseitig per URL ersetzt. */
  sidebarOpenProjectSlot?: boolean;
};

/** Gruppenwechsel in einer flachen Item-Liste (Überschrift ohne eigenes href). */
export function sidebarGroupLabelBreaks(
  items: ReadonlyArray<{ groupLabel?: string }>,
): Array<{ index: number; label: string }> {
  const breaks: Array<{ index: number; label: string }> = [];
  for (let i = 0; i < items.length; i++) {
    const label = items[i]?.groupLabel;
    if (!label) continue;
    if (label !== items[i - 1]?.groupLabel) {
      breaks.push({ index: i, label });
    }
  }
  return breaks;
}

/** Hub mit subItems → flache Blätter unter groupLabel. Der Hub-href entfällt (wie Auftrag/Steuerung). */
export function flattenHubSubItemsToGroupLeaves(hub: SidebarItem): SidebarItem[] {
  if (!hub.subItems?.length) return [hub];
  const groupLabel = typeof hub.label === "string" ? hub.label : undefined;
  return hub.subItems.map((sub) => ({
    href: sub.href,
    label: sub.label,
    groupLabel,
    hoverCard: sub.hoverCard,
    pathPrefix: sub.pathPrefix,
  }));
}

/** Erstes Blatt nach einer groupLabel-Gruppe — z. B. Berichte nach Payroll. */
export function sidebarItemStartsAfterGroup(
  items: ReadonlyArray<{ groupLabel?: string }>,
  index: number,
): boolean {
  const prev = items[index - 1]?.groupLabel;
  const current = items[index]?.groupLabel;
  return Boolean(prev) && !current;
}

export type SidebarGroupChunk<T extends { groupLabel?: string }> =
  | { kind: "loose"; items: T[] }
  | { kind: "group"; label: string; items: T[] };

/** Aufeinanderfolgende Blätter mit gleichem groupLabel als Block, Rest lose. */
export function chunkSidebarItemsByGroupLabel<T extends { groupLabel?: string }>(
  items: ReadonlyArray<T>,
): Array<SidebarGroupChunk<T>> {
  const chunks: Array<SidebarGroupChunk<T>> = [];
  for (const item of items) {
    const label = item.groupLabel;
    const last = chunks.at(-1);
    if (label) {
      if (last?.kind === "group" && last.label === label) {
        last.items.push(item);
      } else {
        chunks.push({ kind: "group", label, items: [item] });
      }
    } else if (last?.kind === "loose") {
      last.items.push(item);
    } else {
      chunks.push({ kind: "loose", items: [item] });
    }
  }
  return chunks;
}

export type SidebarSection = {
  id: string;
  label: string;
  baseHref?: string;
  /** Sektion aktiv für diese Pfade, auch wenn kein Unterpunkt matcht (z. B. Hub-Root). */
  pathPrefix?: string | string[];
  icon?: React.ReactNode;
  items: SidebarItem[];
};

/** Path ohne Query; optional `ctx` aus dem href. */
export function parseSidebarNavHref(href: string): { path: string; ctx: string | null } {
  const q = href.indexOf("?");
  if (q < 0) return { path: href, ctx: null };
  const path = href.slice(0, q);
  const params = new URLSearchParams(href.slice(q + 1));
  return { path, ctx: params.get("ctx") };
}

export function readSidebarNavCtx(
  search?: string | URLSearchParams | null,
): string | null {
  if (search == null || search === "") return null;
  const params =
    typeof search === "string"
      ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
      : search;
  return params.get("ctx");
}

function hrefMatchesPath(href: string, pathname: string): boolean {
  const { path } = parseSidebarNavHref(href);
  if (pathname === path) return true;
  if (path === "/") return false;
  return pathname.startsWith(path + "/");
}

/** Prüft ob pathname zu einem der pathPrefix(e) gehört (für Vertical Trees / Hub-Seiten, VT-03) */
function pathPrefixMatches(pathPrefix: string | string[] | undefined, pathname: string): boolean {
  if (!pathPrefix) return false;
  const prefixes = Array.isArray(pathPrefix) ? pathPrefix : [pathPrefix];
  for (const p of prefixes) {
    if (!p || p === "/") continue;
    const { path } = parseSidebarNavHref(p);
    if (pathname === path || pathname.startsWith(path + "/")) return true;
  }
  return false;
}

function itemCompatibleWithPageCtx(
  sectionId: string,
  itemCtx: string | null,
  pageCtx: string | null,
): boolean {
  if (itemCtx != null) return itemCtx === pageCtx;
  // Geteilte Alltagspfade ohne ctx gehören nicht zu Meine Arbeit, wenn ctx=unternehmen gesetzt ist.
  if (pageCtx === "unternehmen" && sectionId === "meine-arbeit") return false;
  return true;
}

/**
 * Ermittelt die längste (spezifischste) übereinstimmende href in einer Sektion.
 * Berücksichtigt: exact match, prefix match, pathPrefix (VT-03: Child-/Hub-/Detail-Routen)
 * und optionales `?ctx=` zur Disambiguierung Meine Arbeit vs. Unternehmen.
 */
export function getActiveItemHrefInSection(
  section: SidebarSection,
  pathname: string,
  search?: string | URLSearchParams | null,
): string | null {
  let bestHref: string | null = null;
  let bestLen = 0;
  const pageCtx = readSidebarNavCtx(search);

  for (const item of section.items) {
    const href = typeof item.href === "string" ? item.href : "";
    const { path: hrefPath, ctx: itemCtx } = parseSidebarNavHref(href);
    if (!itemCompatibleWithPageCtx(section.id, itemCtx, pageCtx)) continue;
    const prefix = item.pathPrefix;

    if (item.exact) {
      if (pathname === hrefPath && hrefPath.length > bestLen) {
        bestHref = href;
        bestLen = hrefPath.length;
      }
      continue;
    }

    if (pathname === hrefPath) {
      if (hrefPath.length > bestLen) {
        bestHref = href;
        bestLen = hrefPath.length;
      }
    } else if (hrefPath !== "/" && pathname.startsWith(hrefPath + "/") && hrefPath.length > bestLen) {
      bestHref = href;
      bestLen = hrefPath.length;
    } else if (prefix && pathPrefixMatches(prefix, pathname)) {
      const hrefIsPrefix = pathname === hrefPath || pathname.startsWith(hrefPath + "/");
      const prefixArr = Array.isArray(prefix) ? prefix : [prefix];
      const maxPrefixLen =
        prefixArr.length > 0
          ? Math.max(...prefixArr.map((p) => parseSidebarNavHref(p).path.length))
          : 0;
      const spec = maxPrefixLen + (hrefIsPrefix ? 10000 : 0);
      if (spec > bestLen) {
        bestHref = href;
        bestLen = spec;
      }
    }

    collectActiveFromSubItems(item.subItems ?? [], pathname, pageCtx, section.id, (matchedHref, spec) => {
      if (spec > bestLen) {
        bestHref = matchedHref;
        bestLen = spec;
      }
    });
  }
  return bestHref;
}

function collectActiveFromSubItems(
  subs: SidebarSubItem[],
  pathname: string,
  pageCtx: string | null,
  sectionId: string,
  onMatch: (href: string, specificity: number) => void,
  depth = 1,
): void {
  const depthBonus = 10000 + depth * 5000;
  for (const sub of subs) {
    const { path: subPath, ctx: subCtx } = parseSidebarNavHref(sub.href);
    if (!itemCompatibleWithPageCtx(sectionId, subCtx, pageCtx)) {
      collectActiveFromSubItems(sub.subItems ?? [], pathname, pageCtx, sectionId, onMatch, depth + 1);
      continue;
    }
    const subHrefMatch = hrefMatchesPath(sub.href, pathname);
    const subPrefixMatch = !subHrefMatch && pathPrefixMatches(sub.pathPrefix, pathname);
    if (subHrefMatch || subPrefixMatch) {
      onMatch(sub.href, subPath.length + depthBonus);
    }
    collectActiveFromSubItems(sub.subItems ?? [], pathname, pageCtx, sectionId, onMatch, depth + 1);
  }
}

/** Route-aware: ermittelt die Sektion, die den Pfad enthält (für Accordion initial open) */
export function getSectionContainingPath(
  sections: SidebarSection[],
  pathname: string,
  search?: string | URLSearchParams | null,
): string | null {
  const pageCtx = readSidebarNavCtx(search);
  if (pageCtx === "unternehmen") {
    const unternehmen = sections.find((s) => s.id === "unternehmen");
    if (
      unternehmen &&
      (getActiveItemHrefInSection(unternehmen, pathname, search) ||
        pathPrefixMatches(unternehmen.pathPrefix, pathname))
    ) {
      return "unternehmen";
    }
  }

  for (const section of sections) {
    if (section.id === "favorites") continue;
    if (getActiveItemHrefInSection(section, pathname, search)) return section.id;
    if (pathPrefixMatches(section.pathPrefix, pathname)) return section.id;
  }
  return null;
}
