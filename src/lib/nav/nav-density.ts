export const NAV_DENSITY_STORAGE_KEY = "easyerp.nav-density.v1";

export type NavDensity = "tree" | "compact";

export const DEFAULT_NAV_DENSITY: NavDensity = "tree";

export function buildNavDensityStorageKey(userId: string): string {
  return `${NAV_DENSITY_STORAGE_KEY}:${userId}`;
}

export function parseNavDensity(value: string | null | undefined): NavDensity {
  return value === "compact" || value === "tree" ? value : DEFAULT_NAV_DENSITY;
}

export function readStoredNavDensity(userId: string): NavDensity | null {
  if (!userId || typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(buildNavDensityStorageKey(userId));
    if (stored === "compact" || stored === "tree") return stored;
    return null;
  } catch {
    return null;
  }
}

export function writeStoredNavDensity(userId: string, density: NavDensity): void {
  if (!userId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(buildNavDensityStorageKey(userId), density);
  } catch {
    /* private mode */
  }
}

export function resolveNavDensity(stored: NavDensity | null): NavDensity {
  return stored ?? DEFAULT_NAV_DENSITY;
}
