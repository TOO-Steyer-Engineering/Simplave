import { LOCALE_LABEL_KEYS } from "@/i18n/localeLabels";

const SHORT_TO_FULL: Record<string, string> = {
  de: "de-DE",
  en: "en-GB",
  es: "es-ES",
  it: "it-IT",
  nl: "nl-NL",
  pl: "pl-PL",
  ru: "ru-RU",
  fr: "fr-FR",
};

/**
 * Maps tenant_settings.default_locale (BCP-47 or legacy short code) to a select value in LOCALE_LABEL_KEYS.
 */
export function normalizeTenantDefaultLocaleForSelect(raw: string | null | undefined): string {
  const keys = Object.keys(LOCALE_LABEL_KEYS);
  const s = (raw ?? "").trim();
  if (!s) return "de-DE";
  if (keys.includes(s)) return s;
  const short = s.toLowerCase();
  const fromShort = SHORT_TO_FULL[short];
  if (fromShort && keys.includes(fromShort)) return fromShort;
  const lang = s.split("-")[0]?.toLowerCase() ?? "";
  const byPrefix = keys.find((k) => k.toLowerCase().startsWith(lang));
  return byPrefix ?? "de-DE";
}
