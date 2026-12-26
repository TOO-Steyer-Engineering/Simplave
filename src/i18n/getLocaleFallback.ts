/**
 * Shared locale fallback for content (docs, changelog).
 * de/at/ch → de; all others → en.
 * Used when content exists in de and en only.
 */
export function getContentLocale(locale: string): "de" | "en" {
  const lang = (locale || "en").toLowerCase().split("-")[0];
  if (lang === "de" || lang === "at" || lang === "ch") return "de";
  return "en";
}

/**
 * Returns [primary, fallback] for content loading (docs, changelog).
 * e.g. de → [de, en]; en → [en, de]; es → [en, de]
 * Alias for docs compatibility.
 */
export function getDocLocaleFallback(locale: string): string[] {
  const primary = getContentLocale(locale);
  const fallback = primary === "de" ? "en" : "de";
  return [primary, fallback];
}
