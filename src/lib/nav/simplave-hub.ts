import { Routes } from "@/lib/routes";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import { AREA_CREATE_GROUP_LABEL_KEY } from "@/lib/shell/area-create-registry";
import { resolveAreaKey } from "@/lib/shell/resolve-area-key";

export type SimplaveHubTile = {
  href: string;
  label: string;
  count?: number;
  featured?: boolean;
};

export type SimplaveHubGroup = {
  id: "everyday" | "company";
  labelKey: string;
  columns: 2 | 3;
  tiles: SimplaveHubTile[];
};

/** ARNI-L2-Ziele (Meine Arbeit), nicht Legacy-Kalenderpfade. */
const EVERYDAY_HREFS = [
  Routes.tasks.root,
  Routes.mail.root,
  Routes.mail.calendar,
  Routes.planning.my,
  Routes.selfService.timetracking,
  Routes.files.root,
  Routes.notes.root,
] as const;

/**
 * ARNI-Unternehmen-Hrefs. Rechnungen/Personal liegen unter finance.root / hr.root,
 * nicht unter invoicesCore / hr.employees.
 */
const COMPANY_HREFS = [
  Routes.finance.sales,
  Routes.finance.root,
  Routes.inventory.root,
  Routes.hr.root,
  Routes.planning.root,
  Routes.finance.partners,
] as const;

const HUB_ALIASES: Record<string, readonly string[]> = {
  [Routes.finance.root]: [Routes.finance.invoicesCore, Routes.finance.invoices],
  [Routes.finance.sales]: [Routes.crm.dashboard, Routes.crm.root],
  [Routes.hr.root]: [Routes.hr.employees],
  [Routes.mail.calendar]: [Routes.planning.calendar],
};

function flattenNav(sections: SidebarSection[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const section of sections) {
    for (const item of section.items) {
      const label = typeof item.label === "string" ? item.label : item.href;
      map.set(item.href, label);
      for (const sub of item.subItems ?? []) {
        map.set(sub.href, typeof sub.label === "string" ? sub.label : sub.href);
      }
    }
  }
  return map;
}

function hrefCovered(href: string, allowed: Set<string>): boolean {
  if (allowed.has(href)) return true;
  for (const navHref of allowed) {
    if (navHref.startsWith(`${href}/`) || href.startsWith(`${navHref}/`)) return true;
  }
  return false;
}

function seedAllowed(href: string, allowed: Set<string>): boolean {
  if (allowed.has(href)) return true;
  return (HUB_ALIASES[href] ?? []).some((alias) => hrefCovered(alias, allowed));
}

function resolveTileHref(href: string, allowed: Set<string>): string {
  if (allowed.has(href)) return href;
  const aliasHit = (HUB_ALIASES[href] ?? []).find((alias) => allowed.has(alias));
  return aliasHit ?? href;
}

function resolveTileLabel(href: string, labels: Map<string, string>): string {
  const direct = labels.get(href);
  if (direct) return direct;
  let best: { href: string; label: string } | null = null;
  for (const [navHref, label] of labels) {
    if (href === navHref || href.startsWith(`${navHref}/`) || navHref.startsWith(`${href}/`)) {
      if (!best || navHref.length > best.href.length) best = { href: navHref, label };
    }
  }
  return best?.label ?? href;
}

function tilesForHrefs(
  hrefs: readonly string[],
  labels: Map<string, string>,
  allowed: Set<string>,
): SimplaveHubTile[] {
  return hrefs.filter((href) => seedAllowed(href, allowed)).map((href) => {
    const resolved = resolveTileHref(href, allowed);
    return {
      href: resolved,
      label: resolveTileLabel(resolved, labels),
    };
  });
}

export function buildSimplaveHubGroups(
  sections: SidebarSection[],
  opts: {
    chatEnabled?: boolean;
    chatLabel?: string;
    heuteLabel?: string;
    dashboardLabel?: string;
    siteLabel?: string;
  } = {},
): SimplaveHubGroup[] {
  const labels = flattenNav(sections);
  const allowed = new Set(labels.keys());

  const everyday = tilesForHrefs(EVERYDAY_HREFS, labels, allowed);
  if (opts.chatEnabled) {
    everyday.unshift({ href: "#chat", label: opts.chatLabel ?? "Chat" });
  }

  const landing: SimplaveHubTile[] = [
    {
      href: Routes.heute,
      label: opts.heuteLabel ?? "Heute",
      featured: true,
    },
    {
      href: Routes.dashboard,
      label: opts.dashboardLabel ?? "Leitstand",
      featured: true,
    },
    {
      href: Routes.site,
      label: opts.siteLabel ?? "Baustelle",
      featured: true,
    },
  ];

  const groups: SimplaveHubGroup[] = [
    {
      id: "everyday",
      labelKey: "nav.simplave.everyday",
      columns: 3,
      tiles: [...landing, ...everyday],
    },
    {
      id: "company",
      labelKey: "nav.simplave.company",
      columns: 3,
      tiles: tilesForHrefs(COMPANY_HREFS, labels, allowed),
    },
  ];
  return groups.filter((group) => group.tiles.length > 0);
}

export type SimplaveLauncherTile = {
  href: string;
  labelKey: string;
  noteKey: string;
};

export const SIMPLAVE_LAUNCHER_EVERYDAY_TILES: SimplaveLauncherTile[] = [
  { href: Routes.site, labelKey: "siteField.title", noteKey: "nav.simplave.siteNote" },
  { href: Routes.mail.root, labelKey: "nav.mail", noteKey: "nav.simplave.mailNote" },
  { href: Routes.mail.calendar, labelKey: "nav.mailCalendar", noteKey: "nav.simplave.calendarNote" },
  { href: Routes.tasks.root, labelKey: "nav.tasks", noteKey: "nav.simplave.tasksNote" },
  { href: Routes.files.root, labelKey: "nav.filesHub", noteKey: "nav.simplave.filesNote" },
  { href: Routes.notes.root, labelKey: "nav.notesHub", noteKey: "nav.simplave.notesNote" },
  { href: Routes.planning.my, labelKey: "nav.myPlanning", noteKey: "nav.simplave.myPlanningNote" },
];

export const SIMPLAVE_LAUNCHER_TILES: SimplaveLauncherTile[] = [
  { href: Routes.dashboard, labelKey: "nav.simplave.leitstand", noteKey: "nav.simplave.leitstandNote" },
  { href: Routes.projects.root, labelKey: "nav.simplave.projects", noteKey: "nav.simplave.projectsNote" },
  { href: Routes.selfService.timetracking, labelKey: "nav.timeTracking", noteKey: "nav.simplave.timeNote" },
  { href: Routes.finance.root, labelKey: "nav.simplave.finance", noteKey: "nav.simplave.financeNote" },
  { href: Routes.hr.root, labelKey: "nav.simplave.hr", noteKey: "nav.simplave.hrNote" },
  { href: Routes.inventory.root, labelKey: "nav.simplave.inventory", noteKey: "nav.simplave.inventoryNote" },
  { href: Routes.planning.root, labelKey: "nav.simplave.ops", noteKey: "nav.simplave.opsNote" },
  { href: Routes.finance.sales, labelKey: "nav.crm", noteKey: "nav.simplave.crmNote" },
  { href: Routes.settings.overview, labelKey: "nav.settings.label", noteKey: "nav.simplave.settingsNote" },
];

export type SimplaveRailItem = {
  href: string;
  labelKey: string;
  search?: boolean;
  chat?: boolean;
  atlas?: boolean;
  dayColumn?: boolean;
  exact?: boolean;
};

export const SIMPLAVE_TABLET_RAIL: SimplaveRailItem[] = [
  { href: Routes.heute, labelKey: "nav.simplave.heute", dayColumn: true },
  { href: Routes.dashboard, labelKey: "nav.simplave.leitstand", exact: true },
  { href: "#search", labelKey: "nav.simplave.search", search: true },
  { href: "#chat", labelKey: "nav.simplave.chat", chat: true },
  { href: "#atlas", labelKey: "nav.simplave.atlas", atlas: true },
  { href: Routes.mail.root, labelKey: "nav.mail" },
  { href: Routes.mail.calendar, labelKey: "nav.mailCalendar" },
  { href: Routes.tasks.root, labelKey: "nav.tasks" },
  { href: Routes.selfService.timetracking, labelKey: "nav.timeTracking" },
  { href: Routes.files.root, labelKey: "nav.filesHub" },
  { href: Routes.notes.root, labelKey: "nav.notesHub" },
  { href: Routes.planning.my, labelKey: "nav.myPlanning" },
  { href: Routes.projects.root, labelKey: "nav.projects" },
  { href: Routes.finance.invoicesCore, labelKey: "nav.simplave.finance" },
  { href: Routes.hr.employees, labelKey: "nav.simplave.hr" },
];

export function isSimplaveRailPathActive(
  href: string,
  pathname: string,
  items: readonly Pick<SimplaveRailItem, "href" | "exact">[],
  exact?: boolean,
): boolean {
  if (exact) return pathname === href;
  if (pathname !== href && !pathname.startsWith(`${href}/`)) return false;
  return !items.some(
    (other) =>
      other.href !== href &&
      other.href.startsWith(`${href}/`) &&
      (pathname === other.href || pathname.startsWith(`${other.href}/`)),
  );
}

export function isProjectWorkspacePath(pathname: string): boolean {
  return pathname === Routes.projects.root || pathname.startsWith(`${Routes.projects.root}/`);
}

export function isHeutePath(pathname: string): boolean {
  return (
    pathname === Routes.heute ||
    pathname.startsWith(`${Routes.heute}/`) ||
    pathname === "/heute" ||
    pathname.startsWith("/heute/")
  );
}

function normalizeSimplavePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.replace(/\/+$/, "");
  }
  return pathname;
}

function hubTileMatchPrefixes(href: string): string[] {
  if (href === Routes.dashboard || href === Routes.heute || href === "#chat") return [href];
  return [href, ...(HUB_ALIASES[href] ?? [])];
}

/** Gleiche Hub-Kachel wie Ziel-Route (inkl. Aliase wie finance.root ↔ invoicesCore). */
export function simplaveHubTileMatchesHref(tileHref: string, targetHref: string): boolean {
  if (tileHref === targetHref) return true;
  if (tileHref === "#chat" || targetHref === "#chat") return false;
  const tileKeys = new Set(hubTileMatchPrefixes(tileHref));
  return hubTileMatchPrefixes(targetHref).some((prefix) => tileKeys.has(prefix));
}

const LAUNCHER_PROJECTS_TILE = SIMPLAVE_LAUNCHER_TILES.find(
  (tile) => tile.href === Routes.projects.root,
);

/** Launcher-Kachel zum Kopfzeilen-Kurzbefehl (Standard: Projekte). */
export function launcherTileForHref(href: string): SimplaveLauncherTile | undefined {
  return [...SIMPLAVE_LAUNCHER_EVERYDAY_TILES, ...SIMPLAVE_LAUNCHER_TILES].find((tile) =>
    simplaveHubTileMatchesHref(tile.href, href),
  );
}

/**
 * Kopfzeilen-Kurzbefehl verlässt das Raster; Projekte rückt an diese Stelle.
 * Die feste Projekte-Kachel entfällt in allen Gruppen, damit sie nicht doppelt steht.
 */
export function applyLauncherGroupsHeaderShortcutSwap<T extends { tiles: readonly SimplaveLauncherTile[] }>(
  groups: readonly T[],
  shortcutHref: string,
): T[] {
  const copy = () => groups.map((group) => ({ ...group, tiles: [...group.tiles] }));
  if (!LAUNCHER_PROJECTS_TILE || shortcutHref === Routes.projects.root) return copy();
  const found = groups.some((group) =>
    group.tiles.some((tile) => simplaveHubTileMatchesHref(tile.href, shortcutHref)),
  );
  if (!found) return copy();

  let replaced = false;
  return groups.map((group) => ({
    ...group,
    tiles: group.tiles.flatMap((tile) => {
      if (tile.href === Routes.projects.root) return [];
      if (!replaced && simplaveHubTileMatchesHref(tile.href, shortcutHref)) {
        replaced = true;
        return [LAUNCHER_PROJECTS_TILE];
      }
      return [tile];
    }),
  }));
}

function resolveActiveSimplaveHubTileHref(
  pathname: string,
  tiles: readonly { href: string }[],
): string | null {
  const path = normalizeSimplavePathname(pathname);
  let bestHref: string | null = null;
  let bestLen = -1;

  for (const { href } of tiles) {
    if (href === "#chat") continue;

    if (href === Routes.dashboard) {
      if (path === Routes.dashboard && Routes.dashboard.length > bestLen) {
        bestHref = href;
        bestLen = Routes.dashboard.length;
      }
      continue;
    }

    if (href === Routes.heute) {
      if (isHeutePath(path)) {
        const score = Routes.heute.length;
        if (score > bestLen) {
          bestHref = href;
          bestLen = score;
        }
      }
      continue;
    }

    for (const prefix of hubTileMatchPrefixes(href)) {
      if (path === prefix || path.startsWith(`${prefix}/`)) {
        if (prefix.length > bestLen) {
          bestHref = href;
          bestLen = prefix.length;
        }
      }
    }
  }

  return bestHref;
}

/** Aktive Hub-Kachel für die geöffnete Route (Mobile-Modul-Hub). */
export function isSimplaveHubTileActive(
  tileHref: string,
  pathname: string,
  tiles: readonly { href: string }[],
): boolean {
  if (tileHref === "#chat") return false;
  return resolveActiveSimplaveHubTileHref(pathname, tiles) === tileHref;
}

function pathMatchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/** i18n-Key für den aktuellen Modulkontext in der Simplave-Desktop-Topbar. */
export function resolveSimplaveActiveModuleLabelKey(pathname: string): string {
  const path = normalizeSimplavePathname(pathname);

  if (isHeutePath(path)) return "nav.simplave.heute";
  if (pathMatchesPrefix(path, Routes.site)) return "siteField.title";
  if (path === Routes.dashboard) return "nav.simplave.leitstand";
  if (path.startsWith("/settings")) return "nav.settings.label";
  if (path.startsWith("/company")) return "nav.settingsCompany";

  if (pathMatchesPrefix(path, Routes.planning.my)) return "nav.myPlanning";
  if (pathMatchesPrefix(path, Routes.selfService.timetracking)) return "nav.timeTracking";
  if (pathMatchesPrefix(path, Routes.selfService.root)) return "nav.selfService";
  if (pathMatchesPrefix(path, Routes.planning.root)) return "nav.simplave.ops";
  if (pathMatchesPrefix(path, Routes.crm.root)) return "nav.crm";
  if (pathMatchesPrefix(path, Routes.finance.sales)) return "nav.crm";
  if (pathMatchesPrefix(path, Routes.manager)) return "nav.manager";
  if (pathMatchesPrefix(path, Routes.documentsPlatform.root)) return "nav.documentsPlatformHub";

  const areaKey = resolveAreaKey(path);
  if (areaKey) return AREA_CREATE_GROUP_LABEL_KEY[areaKey];

  return "nav.simplave.modules";
}

/** Letzter Projektpfad für den Topbar-Sprung — nie die Startseite. */
export function resolveSimplaveLastProjectHref(
  stored: string | null | undefined,
  pathname: string,
): string {
  if (stored && isProjectWorkspacePath(stored)) return stored;
  if (isProjectWorkspacePath(pathname)) return pathname;
  return Routes.projects.root;
}

export type HubTileIconId =
  | "chat"
  | "heute"
  | "tasks"
  | "mail"
  | "calendar"
  | "time"
  | "files"
  | "notes"
  | "sales"
  | "finance"
  | "inventory"
  | "hr"
  | "ops"
  | "partners"
  | "projects"
  | "crm"
  | "dashboard"
  | "site"
  | "generic";

function hrefStarts(href: string, root: string): boolean {
  return href === root || href.startsWith(`${root}/`);
}

/** i18n-Key für Mobile-Hub-Kacheln — unabhängig von Sidebar-Labels (Locale + ARNI-Wortlaut). */
export function resolveSimplaveHubTileLabelKey(href: string): string | null {
  if (href === "#chat") return "nav.simplave.chat";
  if (hrefStarts(href, Routes.heute)) return "nav.simplave.heute";
  if (hrefStarts(href, Routes.site)) return "siteField.title";
  if (href === Routes.dashboard) return "nav.simplave.leitstand";
  if (hrefStarts(href, Routes.tasks.root)) return "nav.arni.aufgaben";
  if (
    hrefStarts(href, Routes.mail.calendar) ||
    hrefStarts(href, Routes.planning.calendar) ||
    hrefStarts(href, Routes.planning.my)
  ) {
    return "nav.arni.kalender";
  }
  if (hrefStarts(href, Routes.mail.root)) return "nav.arni.email";
  if (hrefStarts(href, Routes.selfService.timetracking) || hrefStarts(href, Routes.hr.timetracking)) {
    return "nav.arni.zeiterfassung";
  }
  if (hrefStarts(href, Routes.files.root)) return "nav.arni.dateien";
  if (hrefStarts(href, Routes.notes.root)) return "nav.arni.wiki";
  if (hrefStarts(href, Routes.finance.sales) || hrefStarts(href, Routes.crm.root)) {
    return "nav.arni.vertrieb";
  }
  if (
    hrefStarts(href, Routes.finance.partners) ||
    hrefStarts(href, Routes.finance.customers) ||
    hrefStarts(href, Routes.finance.vendors)
  ) {
    return "nav.arni.partner";
  }
  if (
    hrefStarts(href, Routes.finance.root) ||
    hrefStarts(href, Routes.finance.invoicesCore) ||
    hrefStarts(href, Routes.finance.invoices)
  ) {
    return "nav.arni.finanzen";
  }
  if (hrefStarts(href, Routes.inventory.root)) return "nav.arni.lager";
  if (hrefStarts(href, Routes.hr.root) || hrefStarts(href, Routes.hr.employees)) {
    return "nav.arni.personal";
  }
  if (hrefStarts(href, Routes.planning.root)) return "nav.arni.einsatz";
  if (hrefStarts(href, Routes.projects.root)) return "nav.simplave.projects";
  return null;
}

export function hubTileIconId(href: string): HubTileIconId {
  if (href === "#chat") return "chat";
  if (hrefStarts(href, Routes.site)) return "site";
  if (hrefStarts(href, Routes.heute)) return "heute";
  if (hrefStarts(href, Routes.tasks.root)) return "tasks";
  if (hrefStarts(href, Routes.mail.calendar) || hrefStarts(href, Routes.planning.calendar) || hrefStarts(href, Routes.planning.my)) {
    return "calendar";
  }
  if (hrefStarts(href, Routes.mail.root)) return "mail";
  if (hrefStarts(href, Routes.selfService.timetracking) || hrefStarts(href, Routes.hr.timetracking)) {
    return "time";
  }
  if (hrefStarts(href, Routes.files.root)) return "files";
  if (hrefStarts(href, Routes.notes.root)) return "notes";
  if (hrefStarts(href, Routes.projects.root)) return "projects";
  if (hrefStarts(href, Routes.crm.root)) return "crm";
  if (hrefStarts(href, Routes.finance.sales)) return "sales";
  if (hrefStarts(href, Routes.finance.partners) || hrefStarts(href, Routes.finance.customers) || hrefStarts(href, Routes.finance.vendors)) {
    return "partners";
  }
  if (hrefStarts(href, Routes.finance.root)) return "finance";
  if (hrefStarts(href, Routes.inventory.root)) return "inventory";
  if (hrefStarts(href, Routes.hr.root)) return "hr";
  if (hrefStarts(href, Routes.planning.root)) return "ops";
  if (hrefStarts(href, Routes.dashboard)) return "dashboard";
  return "generic";
}
