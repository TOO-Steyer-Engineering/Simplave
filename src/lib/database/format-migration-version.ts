const SHORT_TO_INTL: Record<string, string> = {
  de: "de-DE",
  en: "en-GB",
  es: "es-ES",
  it: "it-IT",
  nl: "nl-NL",
  pl: "pl-PL",
  ru: "ru-RU",
  fr: "fr-FR",
};

function toIntlLocale(locale: string): string {
  const trimmed = locale.trim();
  if (SHORT_TO_INTL[trimmed]) return SHORT_TO_INTL[trimmed];
  if (trimmed.includes("-")) return trimmed;
  const short = trimmed.split("-")[0]?.toLowerCase() ?? "";
  return SHORT_TO_INTL[short] ?? "de-DE";
}

function migrationDigitsToDate(digits14: string): Date | null {
  if (digits14.length < 14) return null;
  const year = Number(digits14.slice(0, 4));
  const month = Number(digits14.slice(4, 6));
  const day = Number(digits14.slice(6, 8));
  const hour = Number(digits14.slice(8, 10));
  const minute = Number(digits14.slice(10, 12));
  const second = Number(digits14.slice(12, 14));
  if (
    !Number.isFinite(year) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }
  const date = new Date(year, month - 1, day, hour, minute, second);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Wandelt Migrations-Versionsprefixe (z. B. 20260624120000) in ein lesbares
 * Datums-/Zeitformat um. Nicht parsebare Werte (Fallback-Texte) bleiben unveraendert.
 */
export function formatMigrationVersionForDisplay(version: string, locale = "de"): string {
  const trimmed = version.trim();
  if (!trimmed) return trimmed;

  const match = /^(\d{8,14})\b/.exec(trimmed);
  if (!match) return trimmed;

  const digits = match[1];
  const intlLocale = toIntlLocale(locale);

  if (digits.length >= 14) {
    const date = migrationDigitsToDate(digits.slice(0, 14));
    if (!date) return trimmed;
    return new Intl.DateTimeFormat(intlLocale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  }

  // Kurzform YYYYMMDD (aeltere Migrationen)
  const year = Number(digits.slice(0, 4));
  const month = Number(digits.slice(4, 6));
  const day = Number(digits.slice(6, 8));
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return trimmed;

  return new Intl.DateTimeFormat(intlLocale, { dateStyle: "medium" }).format(date);
}
