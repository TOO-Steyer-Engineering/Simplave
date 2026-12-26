/**
 * Nach einem Deploy fordern offene Tabs Programmteile oder Server-Aktionen der
 * alten Version an. Statt einer Fehlerseite einmal neu laden; ein zweiter
 * Fehler innerhalb einer Minute zeigt die Fehlerseite, damit keine Schleife entsteht.
 */
const STALE_BUILD_PATTERN =
  /ChunkLoadError|Loading chunk [\w-]+ failed|Loading CSS chunk|Failed to fetch dynamically imported module|Failed to find Server Action|was not found on the server/i;

const RELOAD_STAMP_KEY = "simplave.staleBuildReloadAt";
const RELOAD_WINDOW_MS = 60_000;

export function isStaleBuildError(error: unknown): boolean {
  if (!error) return false;
  const text =
    typeof error === "string"
      ? error
      : `${(error as { name?: string }).name ?? ""} ${(error as { message?: string }).message ?? ""}`;
  return STALE_BUILD_PATTERN.test(text);
}

/** Lädt die Seite neu, wenn der Fehler von einer veralteten Version kommt. Gibt true zurück, wenn neu geladen wird. */
export function reloadOnceForStaleBuild(error: unknown, now: number = Date.now()): boolean {
  if (typeof window === "undefined" || !isStaleBuildError(error)) return false;
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_STAMP_KEY) ?? "0");
    if (Number.isFinite(last) && now - last < RELOAD_WINDOW_MS) return false;
    window.sessionStorage.setItem(RELOAD_STAMP_KEY, String(now));
  } catch {
    // sessionStorage gesperrt: trotzdem einmal neu laden.
  }
  window.location.reload();
  return true;
}
