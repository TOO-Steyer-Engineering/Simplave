import { Routes } from "@/lib/routes";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

/**
 * Modul-Menü auf Rechner und Telefon: drei Arbeitsbereiche, gleiche Namen und Reihenfolge.
 * Die kaufmännische Spalte folgt dem Weg vom Auftrag zur Rechnung.
 */

export type ModuleAreaId = "collab" | "field" | "office";

export type ModuleIconId =
  | "mail"
  | "calendar"
  | "tasks"
  | "notes"
  | "files"
  | "projects"
  | "site"
  | "time"
  | "ops"
  | "myPlanning"
  | "crm"
  | "finance"
  | "partners"
  | "inventory"
  | "hr"
  | "dashboard"
  | "settings"
  | "heute"
  | "chat";

export type ModuleEntry = {
  id: ModuleIconId;
  href: string;
  labelKey: string;
  noteKey: string;
  /** Weitere Pfade, die zu diesem Modul gehören (für Suche, Zuletzt, aktive Markierung). */
  aliases?: readonly string[];
  /** Nur zeigen, wenn die Navigation des Nutzers diesen Pfad kennt (Rechte, Module). */
  gated?: boolean;
};

export type ModuleArea = {
  id: ModuleAreaId;
  labelKey: string;
  hintKey: string;
  modules: ModuleEntry[];
};

export const MODULE_AREAS: readonly ModuleArea[] = [
  {
    id: "collab",
    labelKey: "nav.simplave.areas.collab",
    hintKey: "nav.simplave.areas.collabHint",
    modules: [
      { id: "mail", href: Routes.mail.root, labelKey: "nav.mail", noteKey: "nav.simplave.mailNote", gated: true },
      {
        id: "calendar",
        href: Routes.mail.calendar,
        labelKey: "nav.mailCalendar",
        noteKey: "nav.simplave.calendarNote",
        aliases: [Routes.planning.calendar],
        gated: true,
      },
      { id: "tasks", href: Routes.tasks.root, labelKey: "nav.tasks", noteKey: "nav.simplave.tasksNote", gated: true },
      { id: "notes", href: Routes.notes.root, labelKey: "nav.notesHub", noteKey: "nav.simplave.notesNote", gated: true },
      { id: "files", href: Routes.files.root, labelKey: "nav.filesHub", noteKey: "nav.simplave.filesNote", gated: true },
    ],
  },
  {
    id: "field",
    labelKey: "nav.simplave.areas.field",
    hintKey: "nav.simplave.areas.fieldHint",
    modules: [
      { id: "projects", href: Routes.projects.root, labelKey: "nav.simplave.projects", noteKey: "nav.simplave.projectsNote" },
      { id: "site", href: Routes.site, labelKey: "siteField.title", noteKey: "nav.simplave.siteNote" },
      {
        id: "time",
        href: Routes.selfService.timetracking,
        labelKey: "nav.timeTracking",
        noteKey: "nav.simplave.timeNote",
        gated: true,
      },
      { id: "ops", href: Routes.planning.root, labelKey: "nav.simplave.opsPlanning", noteKey: "nav.simplave.opsNote", gated: true },
      { id: "myPlanning", href: Routes.planning.my, labelKey: "nav.myPlanning", noteKey: "nav.simplave.myPlanningNote", gated: true },
    ],
  },
  {
    id: "office",
    labelKey: "nav.simplave.areas.office",
    hintKey: "nav.simplave.areas.officeHint",
    modules: [
      {
        id: "crm",
        href: Routes.finance.sales,
        labelKey: "nav.arni.vertrieb",
        noteKey: "nav.simplave.crmNote",
        aliases: [Routes.crm.dashboard, Routes.crm.root],
        gated: true,
      },
      {
        id: "finance",
        href: Routes.finance.root,
        labelKey: "nav.simplave.finance",
        noteKey: "nav.simplave.financeNote",
        aliases: [Routes.finance.invoicesCore, Routes.finance.invoices],
        gated: true,
      },
      { id: "partners", href: Routes.finance.partners, labelKey: "nav.simplave.partners", noteKey: "nav.simplave.partnersNote", gated: true },
      { id: "inventory", href: Routes.inventory.root, labelKey: "nav.simplave.inventory", noteKey: "nav.simplave.inventoryNote", gated: true },
      { id: "hr", href: Routes.hr.root, labelKey: "nav.simplave.hr", noteKey: "nav.simplave.hrNote", aliases: [Routes.hr.employees], gated: true },
      { id: "dashboard", href: Routes.dashboard, labelKey: "nav.simplave.leitstand", noteKey: "nav.simplave.leitstandNote" },
    ],
  },
];

export const SETTINGS_MODULE: ModuleEntry = {
  id: "settings",
  href: Routes.settings.overview,
  labelKey: "nav.settings.label",
  noteKey: "nav.simplave.settingsNote",
};

export function allModules(areas: readonly ModuleArea[] = MODULE_AREAS): ModuleEntry[] {
  return areas.flatMap((area) => area.modules);
}

export type NavLink = { href: string; label: string };

/** Alle Ziele der Navigation des Nutzers (Hauptpunkte und Unterpunkte). */
export function flattenNavLinks(sections: readonly SidebarSection[]): NavLink[] {
  const out: NavLink[] = [];
  const seen = new Set<string>();
  const add = (href: string, label: unknown) => {
    if (!href || seen.has(href) || typeof label !== "string") return;
    seen.add(href);
    out.push({ href, label });
  };
  for (const section of sections) {
    for (const item of section.items) {
      add(item.href, item.label);
      for (const sub of item.subItems ?? []) add(sub.href, sub.label);
    }
  }
  return out;
}

function pathCovers(base: string, href: string): boolean {
  const path = href.split(/[?#]/)[0];
  return path === base || path.startsWith(`${base}/`);
}

/**
 * Module, die der Nutzer sehen darf. Ohne Navigation (noch nicht geladen) bleibt alles sichtbar;
 * Module ohne `gated` (Projekte, Baustelle, Leitstand) sind immer da.
 */
export function visibleModuleAreas(
  sections: readonly SidebarSection[] | undefined,
  areas: readonly ModuleArea[] = MODULE_AREAS,
): ModuleArea[] {
  const links = sections ? flattenNavLinks(sections) : [];
  if (links.length === 0) return areas.map((area) => ({ ...area, modules: [...area.modules] }));
  const allowed = (module: ModuleEntry) =>
    [module.href, ...(module.aliases ?? [])].some((base) =>
      links.some((link) => pathCovers(base, link.href)),
    );
  return areas
    .map((area) => ({ ...area, modules: area.modules.filter((module) => !module.gated || allowed(module)) }))
    .filter((area) => area.modules.length > 0);
}

/** Modul, zu dem ein Pfad gehört (längster passender Pfad gewinnt). */
export function moduleForHref(
  href: string,
  areas: readonly ModuleArea[] = MODULE_AREAS,
): { module: ModuleEntry; area: ModuleArea } | null {
  let best: { module: ModuleEntry; area: ModuleArea; length: number } | null = null;
  for (const area of areas) {
    for (const entry of area.modules) {
      for (const base of [entry.href, ...(entry.aliases ?? [])]) {
        if (pathCovers(base, href) && (!best || base.length > best.length)) {
          best = { module: entry, area, length: base.length };
        }
      }
    }
  }
  return best ? { module: best.module, area: best.area } : null;
}

export type ModuleSearchHit = {
  href: string;
  label: string;
  /** Bereich › Modul, zur Orientierung unter dem Treffer. */
  areaLabelKey: string;
  moduleLabelKey: string;
  moduleId: ModuleIconId;
};

function normalize(text: string): string {
  return text
    .toLocaleLowerCase("de")
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "");
}

/**
 * Suche über Module und alle Seiten der Navigation. Treffer am Wortanfang zuerst,
 * dann Module vor Unterseiten, dann kürzere Namen.
 */
export function searchModules(
  query: string,
  input: {
    areas: readonly ModuleArea[];
    navLinks: readonly NavLink[];
    t: (key: string) => string;
    limit?: number;
  },
): ModuleSearchHit[] {
  const q = normalize(query.trim());
  if (!q) return [];
  const hits = new Map<string, ModuleSearchHit & { score: number }>();
  const consider = (hit: ModuleSearchHit, isModule: boolean) => {
    const label = normalize(hit.label);
    const index = label.indexOf(q);
    if (index < 0) return;
    const wordStart = index === 0 || /[\s\-/(›]/.test(label[index - 1] ?? "");
    const score = (wordStart ? 0 : 100) + (isModule ? 0 : 10) + Math.min(label.length, 60) / 100;
    const existing = hits.get(hit.href);
    if (!existing || score < existing.score) hits.set(hit.href, { ...hit, score });
  };
  for (const area of input.areas) {
    for (const entry of area.modules) {
      consider(
        { href: entry.href, label: input.t(entry.labelKey), areaLabelKey: area.labelKey, moduleLabelKey: entry.labelKey, moduleId: entry.id },
        true,
      );
    }
  }
  for (const link of input.navLinks) {
    const owner = moduleForHref(link.href, input.areas);
    if (!owner) continue;
    consider(
      { href: link.href, label: link.label, areaLabelKey: owner.area.labelKey, moduleLabelKey: owner.module.labelKey, moduleId: owner.module.id },
      false,
    );
  }
  return [...hits.values()]
    .sort((a, b) => a.score - b.score || a.label.localeCompare(b.label, "de"))
    .slice(0, input.limit ?? 8)
    .map(({ score: _score, ...hit }) => hit);
}

/** Bereich, dessen Reiter beim Öffnen auf dem Telefon aktiv ist. */
export function areaForPath(pathname: string, areas: readonly ModuleArea[] = MODULE_AREAS): ModuleAreaId {
  return moduleForHref(pathname, areas)?.area.id ?? areas[0]?.id ?? "collab";
}
