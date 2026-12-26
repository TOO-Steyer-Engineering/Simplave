import { Routes } from "@/lib/routes";
import type { SimplaveHubGroup } from "@/lib/nav/simplave-hub";
import { simplaveHubTileMatchesHref } from "@/lib/nav/simplave-hub";

export const MOBILE_TAB_FAVORITE_STORAGE_KEY = "easyerp.mobile-tab-favorite";
export const MOBILE_TAB_FAVORITE_CHANGE_EVENT = "easyerp:mobile-tab-favorite-change";
export const MOBILE_TAB_FAVORITE_DEFAULT_HREF = Routes.projects.root;

export function readMobileTabFavoriteHref(): string {
  if (typeof window === "undefined") return MOBILE_TAB_FAVORITE_DEFAULT_HREF;
  try {
    const raw = window.localStorage.getItem(MOBILE_TAB_FAVORITE_STORAGE_KEY);
    return raw?.trim() ? raw : MOBILE_TAB_FAVORITE_DEFAULT_HREF;
  } catch {
    return MOBILE_TAB_FAVORITE_DEFAULT_HREF;
  }
}

export function writeMobileTabFavoriteHref(href: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MOBILE_TAB_FAVORITE_STORAGE_KEY, href);
  window.dispatchEvent(new Event(MOBILE_TAB_FAVORITE_CHANGE_EVENT));
}

export function isPinableMobileTabFavoriteHref(
  href: string,
  tiles: readonly { href: string }[],
): boolean {
  return tiles.some((tile) => simplaveHubTileMatchesHref(tile.href, href));
}

/**
 * Fußleisten-Favorit ersetzt seine Hub-Kachel; Projekte (Standard-Tab) rückt nach.
 */
export function applyMobileTabFavoriteHubSwap(
  groups: readonly SimplaveHubGroup[],
  favoriteHref: string,
  projectsLabel: string,
): SimplaveHubGroup[] {
  if (favoriteHref === MOBILE_TAB_FAVORITE_DEFAULT_HREF) {
    return groups.map((group) => ({ ...group, tiles: [...group.tiles] }));
  }

  return groups.map((group) => {
    let swapped = false;
    const tiles = group.tiles.flatMap((tile) => {
      if (!simplaveHubTileMatchesHref(tile.href, favoriteHref)) {
        return [tile];
      }
      if (swapped) return [];
      swapped = true;
      return [
        {
          href: MOBILE_TAB_FAVORITE_DEFAULT_HREF,
          label: projectsLabel,
        },
      ];
    });
    return { ...group, tiles };
  });
}
