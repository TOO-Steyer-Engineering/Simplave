/**
 * Verlauf für den Zurück-Knopf im Seitenkopf: besuchte Adressen dieser Sitzung (Tab), damit
 * „‹ Vertrieb › Aufträge“ zur letzten Stelle zurückführt, mit Reiter und Filtern in der Adresse.
 */

const STORAGE_KEY = "simplave.backStack";
const STAMP_KEY = "simplave.backStackAt";
const MAX = 40;
/**
 * Kommt die nächste Adresse schneller als das, war die vorige Seite nur eine Weiterleitung
 * (z. B. Einstellungen → erste Unterseite). Sie zählt dann nicht als eigene Station, sonst führt
 * „Zurück“ auf die Weiterleitung und von dort sofort wieder hierher.
 */
export const REDIRECT_WINDOW_MS = 1200;

function read(): string[] {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

function write(stack: string[]): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stack.slice(-MAX)));
  } catch {
    /* privater Modus: dann ohne Zurück-Knopf */
  }
}

/** Nur der Pfad zählt als „andere Seite“; Reiter- oder Filterwechsel ersetzen den Eintrag. */
function pathOf(url: string): string {
  return url.split("?")[0] ?? url;
}

/**
 * Nächsten Stand des Verlaufs berechnen (rein, testbar). Zurück auf die vorletzte Seite nimmt
 * die letzte heraus; dieselbe Seite mit anderem Reiter ersetzt die letzte; sonst anhängen.
 */
export function nextBackStack(
  stack: readonly string[],
  url: string,
  options: { previousWasRedirect?: boolean } = {},
): string[] {
  const last = stack[stack.length - 1];
  if (last === url) return [...stack];
  if (options.previousWasRedirect && last !== undefined) {
    return nextBackStack(stack.slice(0, -1), url);
  }
  const beforeLast = stack[stack.length - 2];
  if (beforeLast !== undefined && pathOf(beforeLast) === pathOf(url)) return [...stack.slice(0, -2), url];
  if (last !== undefined && pathOf(last) === pathOf(url)) return [...stack.slice(0, -1), url];
  return [...stack, url];
}

/** Besuch merken und die vorherige Seite (oder null) liefern. */
export function recordBackVisit(url: string): string | null {
  if (!url || url === "/") return null;
  const now = Date.now();
  let previousAt = 0;
  try {
    previousAt = Number(window.sessionStorage.getItem(STAMP_KEY)) || 0;
    window.sessionStorage.setItem(STAMP_KEY, String(now));
  } catch {
    /* ohne Zeitstempel: Weiterleitungen bleiben eigene Einträge */
  }
  const previousWasRedirect = previousAt > 0 && now - previousAt < REDIRECT_WINDOW_MS;
  const stack = nextBackStack(read(), url, { previousWasRedirect });
  write(stack);
  return stack.length >= 2 ? (stack[stack.length - 2] ?? null) : null;
}

/**
 * Nach dem Löschen einer Seite: sie aus dem Verlauf nehmen und die Seite davor liefern
 * (oder null), damit man nicht auf einer Adresse landet, die es nicht mehr gibt.
 */
export function forgetBackPath(path: string): string | null {
  const target = pathOf(path);
  const stack = read().filter((entry) => pathOf(entry) !== target);
  write(stack);
  return stack[stack.length - 1] ?? null;
}
