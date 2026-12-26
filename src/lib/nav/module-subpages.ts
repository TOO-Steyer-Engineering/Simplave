import type { NavLink } from "@/lib/nav/module-areas";
import {
  EINSATZ_L3_TABS,
  EINSATZ_TAB_NAV_KEYS,
  FINANZEN_L3_TABS,
  FINANZEN_TAB_NAV_KEYS,
  LAGER_L3_TABS,
  LAGER_TAB_NAV_KEYS,
  moduleHubHref,
  PARTNER_L3_TABS,
  PARTNER_TAB_NAV_KEYS,
  PERSONAL_L3_TABS,
  PERSONAL_TAB_NAV_KEYS,
  VERTRIEB_L3_TABS,
  VERTRIEB_TAB_NAV_KEYS,
} from "@/lib/nav/module-hub-tabs";
import { Routes } from "@/lib/routes";

/** Reiter, die eigene Module im Menü sind (nicht doppelt in der Suche). */
const SKIP = new Set(["my", "timetracking"]);

const HUBS: { root: string; tabs: readonly string[]; keys: Record<string, string> }[] = [
  { root: Routes.finance.sales, tabs: VERTRIEB_L3_TABS, keys: VERTRIEB_TAB_NAV_KEYS },
  { root: Routes.finance.root, tabs: FINANZEN_L3_TABS, keys: FINANZEN_TAB_NAV_KEYS },
  { root: Routes.finance.partners, tabs: PARTNER_L3_TABS, keys: PARTNER_TAB_NAV_KEYS },
  { root: Routes.inventory.root, tabs: LAGER_L3_TABS, keys: LAGER_TAB_NAV_KEYS },
  { root: Routes.hr.root, tabs: PERSONAL_L3_TABS, keys: PERSONAL_TAB_NAV_KEYS },
  { root: Routes.planning.root, tabs: EINSATZ_L3_TABS, keys: EINSATZ_TAB_NAV_KEYS },
];

/** Unterseiten der Modul-Hubs (z. B. Vertrieb › Rechnungen) als Ziele für Suche und Zuletzt. */
export function moduleSubpageLinks(t: (key: string) => string): NavLink[] {
  return HUBS.flatMap((hub) =>
    hub.tabs
      .filter((tab) => !SKIP.has(tab) && hub.keys[tab])
      .map((tab) => ({ href: moduleHubHref(hub.root, tab), label: t(hub.keys[tab]) })),
  );
}
