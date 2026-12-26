import type { ShellHubId } from "@/lib/navigation/shell-hub-definitions";
import {
  SETTINGS_NAV_APP_ORDER,
  SETTINGS_NAV_COMPANY_TAB_ORDER,
  SETTINGS_NAV_SEQUENCES_ORDER,
  settingsAppNavSubitemLabelKey,
  settingsCompanyNavSubitemLabelKey,
  settingsSequencesNavTabLabelKey,
} from "@/lib/settings/settings-nav";

export type SettingsClusterTabItem = {
  href: string;
  labelKey: string;
};

export type SettingsClusterTabbar = {
  hubId: ShellHubId;
  titleKey: string;
  items: readonly SettingsClusterTabItem[];
  memberRoutes: readonly string[];
};

function pathMatchesClusterRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

function pathInCluster(pathname: string, routes: readonly string[]): boolean {
  return routes.some((route) => pathMatchesClusterRoute(pathname, route));
}

function tabItems(
  routes: readonly string[],
  labelKey: (href: string) => string,
): SettingsClusterTabItem[] {
  return routes.map((href) => ({ href, labelKey: labelKey(href) }));
}

/**
 * Header-Tabbar für die drei Settings-Cluster.
 * Mail-Signatur, Firmen verwalten, Funktionen und Systemstatus liefern `null`.
 */
export function resolveSettingsClusterTabbar(
  pathname: string | null | undefined,
): SettingsClusterTabbar | null {
  if (!pathname) return null;

  if (pathInCluster(pathname, SETTINGS_NAV_APP_ORDER)) {
    return {
      hubId: "settings.app",
      titleKey: "nav.settingsGeneral",
      items: tabItems(SETTINGS_NAV_APP_ORDER, settingsAppNavSubitemLabelKey),
      memberRoutes: SETTINGS_NAV_APP_ORDER,
    };
  }

  if (pathInCluster(pathname, SETTINGS_NAV_COMPANY_TAB_ORDER)) {
    return {
      hubId: "company",
      titleKey: "nav.settingsCompany",
      items: tabItems(SETTINGS_NAV_COMPANY_TAB_ORDER, settingsCompanyNavSubitemLabelKey),
      memberRoutes: SETTINGS_NAV_COMPANY_TAB_ORDER,
    };
  }

  if (pathInCluster(pathname, SETTINGS_NAV_SEQUENCES_ORDER)) {
    return {
      hubId: "settings.sequences",
      titleKey: "nav.sequences",
      items: tabItems(SETTINGS_NAV_SEQUENCES_ORDER, settingsSequencesNavTabLabelKey),
      memberRoutes: SETTINGS_NAV_SEQUENCES_ORDER,
    };
  }

  return null;
}
