/**
 * Handy-Sidebar: Verwaltungs- und Desktop-Punkte ausblenden.
 * Routen bleiben per URL erreichbar (wie hidden-sidebar-items.ts).
 */
import { FAVORITES_SECTION_ID } from "@/lib/nav/sidebar-favorites";
import {
  getActiveItemHrefInSection,
  isSidebarDialogItem,
  type SidebarItem,
  type SidebarSection,
} from "@/lib/nav/sidebar-nav-utils";
import { Routes } from "@/lib/routes";

export const MOBILE_HIDDEN_SECTION_IDS = new Set(["automations", "settings"]);

export const MOBILE_HIDDEN_NAV_HREFS = new Set<string>([
  Routes.crm.dashboard,
  Routes.projects.root,
  Routes.org.chart,
  Routes.projects.reportsStatus,
  Routes.projects.reportsMilestones,
  Routes.projects.reportsKpi,
  Routes.projects.reportsHeatmaps,
  Routes.projects.reportsSnapshots,
  Routes.finance.partners,
  Routes.finance.vendors,
  Routes.finance.creditNotes,
  Routes.finance.dunning,
  Routes.finance.root,
  Routes.finance.steering,
  Routes.finance.planBudget,
  Routes.finance.payments,
  Routes.finance.accountsPayable,
  Routes.finance.datevExport,
  Routes.inventory.root,
  Routes.inventory.movements,
  Routes.inventory.transfers,
  Routes.inventory.reservations,
  Routes.hr.root,
  Routes.hr.payrollPeriods,
  Routes.hr.payrollMonthlyData,
  Routes.hr.payrollAllowances,
  Routes.hr.payrollExport,
  Routes.hr.reports,
  Routes.hr.audit,
  Routes.settings.integrations.automations,
  Routes.settings.integrations.automationsRuns,
  Routes.settings.integrations.automationsExpert,
]);

function navPathKey(href: string): string {
  const q = href.indexOf("?");
  return q >= 0 ? href.slice(0, q) : href;
}

function isAlwaysHiddenOnMobile(href: string): boolean {
  return href === Routes.company.overview
    || href === Routes.settings.overview
    || href === Routes.settings.integrations.automations
    || href.startsWith(`${Routes.settings.integrations.automations}/`);
}

function itemIsCurrent(item: SidebarItem, activeHref: string | null): boolean {
  if (!activeHref) return false;
  if (item.href === activeHref) return true;
  return Boolean(item.subItems?.some((sub) => sub.href === activeHref));
}

function keepItem(
  item: SidebarItem,
  opts: { hideSection: boolean; activeHref: string | null },
): boolean {
  if (isAlwaysHiddenOnMobile(item.href)) return false;
  if (itemIsCurrent(item, opts.activeHref)) return true;
  if (opts.hideSection) return false;
  return !MOBILE_HIDDEN_NAV_HREFS.has(item.href);
}

export function filterSidebarForMobile(
  sections: SidebarSection[],
  opts: { isMobile: boolean; pathname: string },
): SidebarSection[] {
  if (!opts.isMobile) return sections;

  const out: SidebarSection[] = [];
  for (const section of sections) {
    if (section.id === FAVORITES_SECTION_ID) {
      out.push(section);
      continue;
    }

    const activeHref = opts.pathname
      ? getActiveItemHrefInSection(section, opts.pathname)
      : null;
    const hideSection = MOBILE_HIDDEN_SECTION_IDS.has(section.id);
    const items = section.items
      .filter((item) => keepItem(item, { hideSection, activeHref }))
      .map((item) => {
        if (!item.subItems?.length) return item;
        return {
          ...item,
          subItems: item.subItems.filter((sub) => {
            if (isAlwaysHiddenOnMobile(sub.href)) return false;
            if (activeHref && sub.href === activeHref) return true;
            if (hideSection) return false;
            return !MOBILE_HIDDEN_NAV_HREFS.has(sub.href);
          }),
        };
      });

    if (items.length === 0) continue;
    out.push({ ...section, items });
  }
  return out;
}

export const MOBILE_TAB_ACTIONS = ["modules", "search", "create", "favorite", "atlas"] as const;
export type MobileTabAction = (typeof MOBILE_TAB_ACTIONS)[number];

export const MOBILE_HUB_EXCLUDED_HREFS = new Set<string>([
  Routes.projects.root,
  Routes.company.overview,
  Routes.settings.overview,
  Routes.settings.integrations.automations,
  Routes.settings.integrations.automationsRuns,
  Routes.settings.integrations.automationsExpert,
]);

export function resolveMobileTabActions(opts: {
  chatEnabled: boolean;
  atlasEnabled: boolean;
  createEnabled: boolean;
}): MobileTabAction[] {
  void opts;
  return [...MOBILE_TAB_ACTIONS];
}

function tileLabel(node: { href: string; label: SidebarItem["label"] }): string {
  return typeof node.label === "string" ? node.label : node.href;
}

export type MobileNavTileOption = { href: string; label: string };

export type MobileNavTile = {
  href: string;
  label: string;
  options?: MobileNavTileOption[];
};

/** Kacheln für das Mobile-Hub: keine Projekte (die sitzen in der Fußleiste), keine Duplikate. */
export function buildMobileNavTiles(sections: SidebarSection[]): MobileNavTile[] {
  const tiles: MobileNavTile[] = [];
  const seen = new Set<string>();
  for (const section of sections) {
    for (const item of section.items) {
      if (isSidebarDialogItem(item)) continue;
      if (isAlwaysHiddenOnMobile(item.href) || MOBILE_HUB_EXCLUDED_HREFS.has(item.href)) continue;
      const key = navPathKey(item.href);
      if (seen.has(key)) continue;
      seen.add(key);
      const options = (item.subItems ?? [])
        .filter(
          (sub) =>
            !isAlwaysHiddenOnMobile(sub.href) && !MOBILE_HUB_EXCLUDED_HREFS.has(sub.href),
        )
        .map((sub) => ({ href: sub.href, label: tileLabel(sub) }));
      tiles.push({
        href: item.href,
        label: tileLabel(item),
        ...(options.length > 0 ? { options } : {}),
      });
    }
  }
  return tiles;
}
