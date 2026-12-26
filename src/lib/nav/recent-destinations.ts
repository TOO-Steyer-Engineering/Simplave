import { moduleForHref, type ModuleArea, type ModuleIconId, type NavLink } from "@/lib/nav/module-areas";

/** Zuletzt geöffnete Ziele für das Modul-Menü (nur in diesem Browser). */

const STORAGE_KEY = "simplave.recentDestinations";
const MAX_STORED = 12;

export type RecentDestination = { href: string; label: string; moduleLabelKey: string; moduleId: ModuleIconId };

export function readRecentPaths(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

/** Pfad vorne einreihen (ohne Doppelte). */
export function pushRecentPath(paths: readonly string[], pathname: string): string[] {
  return [pathname, ...paths.filter((p) => p !== pathname)].slice(0, MAX_STORED);
}

export function trackRecentPath(pathname: string): void {
  if (!pathname || pathname === "/") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pushRecentPath(readRecentPaths(), pathname)));
  } catch {
    /* privater Modus: dann eben ohne Zuletzt */
  }
}

/**
 * Wie gut ein Navigationsziel zu einem besuchten Pfad passt (-1 = gar nicht). Längerer Pfad gewinnt;
 * Ziele mit `?tab=` passen nur zum selben Reiter und schlagen dann den reinen Pfad.
 */
export function linkMatchScore(linkHref: string, visited: string): number {
  const [linkPath, linkQuery = ""] = linkHref.split("?");
  const [visitedPath, visitedQuery = ""] = visited.split("?");
  if (!(visitedPath === linkPath || visitedPath.startsWith(`${linkPath}/`))) return -1;
  const tab = new URLSearchParams(linkQuery).get("tab");
  if (!tab) return linkPath.length;
  return new URLSearchParams(visitedQuery).get("tab") === tab && visitedPath === linkPath ? linkPath.length + 1000 : -1;
}

/**
 * Gemerkte Pfade in anzeigbare Ziele: nächste Seite der Navigation (z. B. „Angebote“),
 * sonst das Modul. Nur Ziele in sichtbaren Modulen, jedes nur einmal.
 */
export function resolveRecentDestinations(
  paths: readonly string[],
  input: { areas: readonly ModuleArea[]; navLinks: readonly NavLink[]; t: (key: string) => string; limit?: number },
): RecentDestination[] {
  const out: RecentDestination[] = [];
  const seen = new Set<string>();
  for (const path of paths) {
    const owner = moduleForHref(path, input.areas);
    if (!owner) continue;
    let best: NavLink | null = null;
    let bestScore = -1;
    for (const link of input.navLinks) {
      const score = linkMatchScore(link.href, path);
      if (score > bestScore) {
        best = link;
        bestScore = score;
      }
    }
    const moduleLabel = input.t(owner.module.labelKey);
    const target = best && bestScore > owner.module.href.length ? best : null;
    const href = target?.href ?? owner.module.href;
    if (seen.has(href)) continue;
    seen.add(href);
    out.push({
      href,
      label: target && target.label !== moduleLabel ? `${moduleLabel} › ${target.label}` : moduleLabel,
      moduleLabelKey: owner.module.labelKey,
      moduleId: owner.module.id,
    });
    if (out.length >= (input.limit ?? 4)) break;
  }
  return out;
}
