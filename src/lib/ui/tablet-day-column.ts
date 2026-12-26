export const TABLET_DAY_COLUMN_STORAGE_KEY = "simplave.tablet-day-column";

export function parseTabletDayColumnOpen(value: string | null | undefined): boolean | null {
  if (value === "open") return true;
  if (value === "closed") return false;
  return null;
}

export function readStoredTabletDayColumnOpen(): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    return parseTabletDayColumnOpen(window.localStorage.getItem(TABLET_DAY_COLUMN_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeStoredTabletDayColumnOpen(open: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TABLET_DAY_COLUMN_STORAGE_KEY, open ? "open" : "closed");
  } catch {
    /* private mode */
  }
}

export function resolveTabletDayColumnOpen(stored: boolean | null, defaultOpen: boolean): boolean {
  return stored ?? defaultOpen;
}
