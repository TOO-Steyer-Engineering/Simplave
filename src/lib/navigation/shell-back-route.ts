/**
 * Shell-Zurück ist mit der Arni-Menü-IA abgeschaltet: Sidebar/L1–L3 ersetzen
 * die hierarchische Zurück-Navigation. Die Hilfsfunktion bleibt exportiert,
 * damit bestehende Aufrufer (Listen-Chrome) ohne Sonderpfad weiterlaufen.
 */
export function resolveShellBackHref(_pathname: string | null | undefined): string | null {
  return null;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MODULE_SLUG_PREFIX_RE = /^(finance-core|hr-core)-/i;

/** Erkennt dynamische URL-Segmente (UUID, numerische IDs, lange opaque IDs). */
export function isDynamicRouteSegment(segment: string): boolean {
  if (UUID_RE.test(segment)) return true;
  if (/^\d+$/.test(segment)) return true;
  if (/^[a-z0-9_-]{21,}$/i.test(segment)) {
    // Modul-Slugs (finance-core-*, hr-core-*) sind keine opaque Record-IDs.
    if (MODULE_SLUG_PREFIX_RE.test(segment)) return false;
    return true;
  }
  return false;
}
