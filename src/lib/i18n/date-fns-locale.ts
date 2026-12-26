import { de, enUS, es, fr, it, nl, pl, ru, type Locale } from "date-fns/locale";

const LOCALE_MAP: Record<string, Locale> = {
  de,
  en: enUS,
  fr,
  es,
  it,
  nl,
  pl,
  ru,
};

/** Maps app locale (e.g. `de-DE`, `en`) to a date-fns `Locale`. */
export function getDateFnsLocale(appLocale: string): Locale {
  const lang = (appLocale || "de").split("-")[0].toLowerCase();
  return LOCALE_MAP[lang] ?? enUS;
}
