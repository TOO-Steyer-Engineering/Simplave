/**
 * Tenant-weite Regional-Formatierung (Währung, Datum, Zeit, Zahlen).
 *
 * Regel (siehe docs/internal/REGIONAL_FORMAT_ARCHITECTURE.md):
 * - UI-Sprache: Session-Override (Topbar) → tenant default_locale → Fallback.
 * - Zahlen/Datum/Zeit/Währungs-Default: immer Mandanten-Standard (kein Topbar-Override).
 * - Dokument-currency_code: fachlich führend für Beträge; fehlt/leer → Tenant-Standardwährung.
 */

export type RegionalDateStyle = "short" | "medium" | "long";
export type RegionalTimeStyle = "short" | "medium";

export type EffectiveRegionalSettings = {
  /** BCP-47 für Intl.* (aus tenant_settings.default_locale, normalisiert). */
  intlLocale: string;
  /** Tenant-Standardwährung (ISO 4217): tenant_settings.default_currency → tenants.default_currency_code → EUR. */
  defaultCurrencyCode: string;
  dateStyle: RegionalDateStyle;
  timeStyle: RegionalTimeStyle;
  /** IANA-Zeitzone des Mandanten (tenant_settings.timezone); bestimmt u. a. die Arbeitstag-Grenze der Stempeluhr. */
  timezone: string;
};

export const FALLBACK_EFFECTIVE_REGIONAL: EffectiveRegionalSettings = {
  intlLocale: "de-DE",
  defaultCurrencyCode: "EUR",
  dateStyle: "medium",
  timeStyle: "short",
  timezone: "Europe/Berlin",
};

/** Prüft einen IANA-Zeitzonen-Namen über die Intl-API (wirft nicht). */
export function isValidTimezone(tz: string): boolean {
  if (!tz || typeof tz !== "string") return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
