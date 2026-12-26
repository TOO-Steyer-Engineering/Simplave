import type { CountryCode } from "@/lib/i18n/country-codes";

export type CountryDefaultLanguageOption = { code: string; name: string };

/** Eurozone — ISO 4217 EUR ohne Einzeleintrag. */
const EUROZONE = new Set<CountryCode>([
  "AD", "AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT",
  "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK", "SM", "VA", "XK",
]);

/**
 * ISO 3166-1 alpha-2 → ISO 4217 (nicht-Eurozone und Sonderfaelle).
 * Fehlende Codes: Eurozone → EUR, sonst USD als letzter Fallback.
 */
const COUNTRY_CURRENCY: Partial<Record<CountryCode, string>> = {
  AE: "AED", AF: "AFN", AL: "ALL", AM: "AMD", AR: "ARS", AU: "AUD", AZ: "AZN",
  BA: "BAM", BD: "BDT", BG: "BGN", BH: "BHD", BN: "BND", BO: "BOB", BR: "BRL",
  BW: "BWP", BY: "BYN", BZ: "BZD", CA: "CAD", CH: "CHF", CL: "CLP", CN: "CNY",
  CO: "COP", CR: "CRC", CU: "CUP", CV: "CVE", CZ: "CZK", DK: "DKK", DO: "DOP",
  DZ: "DZD", EG: "EGP", GB: "GBP", GE: "GEL", GH: "GHS", HK: "HKD", HN: "HNL",
  HU: "HUF", ID: "IDR", IL: "ILS", IN: "INR", IQ: "IQD", IR: "IRR", IS: "ISK",
  JM: "JMD", JO: "JOD", JP: "JPY", KE: "KES", KG: "KGS", KH: "KHR", KR: "KRW",
  KW: "KWD", KY: "KYD", KZ: "KZT", LA: "LAK", LB: "LBP", LK: "LKR", MA: "MAD",
  MD: "MDL", MK: "MKD", MM: "MMK", MN: "MNT", MO: "MOP", MU: "MUR", MV: "MVR",
  MX: "MXN", MY: "MYR", NG: "NGN", NO: "NOK", NP: "NPR", NZ: "NZD", OM: "OMR",
  PE: "PEN", PH: "PHP", PK: "PKR", PL: "PLN", PY: "PYG", QA: "QAR", RO: "RON",
  RS: "RSD", RU: "RUB", RW: "RWF", SA: "SAR", SE: "SEK", SG: "SGD", TH: "THB",
  TJ: "TJS", TM: "TMT", TN: "TND", TR: "TRY", TW: "TWD", TZ: "TZS", UA: "UAH",
  UG: "UGX", US: "USD", UY: "UYU", UZ: "UZS", VE: "VES", VN: "VND", ZA: "ZAR",
  ZM: "ZMW",
};

/** Bevorzugte BCP-47-Codes je Land (Reihenfolge = Prioritaet). */
const COUNTRY_LOCALE_CANDIDATES: Partial<Record<CountryCode, string[]>> = {
  AT: ["de-AT", "de-DE"],
  BE: ["nl-NL", "fr-FR", "de-DE"],
  CH: ["de-CH", "fr-FR", "it-IT", "de-DE"],
  CZ: ["cs-CZ", "de-DE"],
  DE: ["de-DE"],
  DK: ["da-DK", "de-DE"],
  ES: ["es-ES"],
  FI: ["fi-FI", "de-DE"],
  FR: ["fr-FR"],
  GB: ["en-GB", "en-US"],
  IT: ["it-IT"],
  KZ: ["ru-RU", "en-US", "de-DE"],
  NL: ["nl-NL"],
  NO: ["nb-NO", "no-NO", "de-DE"],
  PL: ["pl-PL"],
  PT: ["pt-PT", "es-ES"],
  RU: ["ru-RU"],
  SE: ["sv-SE", "de-DE"],
  US: ["en-US", "en-GB"],
};

const SHORT_LANGUAGE_TO_LOCALE: Record<string, string> = {
  de: "de-DE",
  en: "en-GB",
  es: "es-ES",
  fr: "fr-FR",
  it: "it-IT",
  nl: "nl-NL",
  pl: "pl-PL",
  ru: "ru-RU",
};

/** Dominante Sprache(n) je Land fuer Locale-Fallbacks. */
const COUNTRY_LANGUAGES: Partial<Record<CountryCode, string[]>> = {
  AT: ["de"], BE: ["nl", "fr", "de"], BR: ["pt"], CA: ["en", "fr"], CH: ["de", "fr", "it"],
  CN: ["zh"], CZ: ["cs"], DE: ["de"], DK: ["da"], ES: ["es"], FI: ["fi"], FR: ["fr"],
  GB: ["en"], GR: ["el"], HU: ["hu"], IT: ["it"], JP: ["ja"], KZ: ["ru", "kk"],
  MX: ["es"], NL: ["nl"], NO: ["no"], PL: ["pl"], PT: ["pt"], RO: ["ro"], RU: ["ru"],
  SE: ["sv"], TR: ["tr"], UA: ["uk"], US: ["en"],
};

export function getDefaultCurrencyForCountry(countryCode: string): string {
  const cc = countryCode.toUpperCase() as CountryCode;
  if (COUNTRY_CURRENCY[cc]) return COUNTRY_CURRENCY[cc]!;
  if (EUROZONE.has(cc)) return "EUR";
  return "USD";
}

const FALLBACK_TIMEZONE = "Europe/Berlin";

/**
 * ISO 3166-1 → kuratierte IANA-Zone (Vertreter für den üblichen Offset).
 * Jeder Wert muss in CURATED_TIMEZONES stehen.
 */
const COUNTRY_TIMEZONE: Partial<Record<CountryCode, string>> = {
  AD: "Europe/Berlin", AE: "Asia/Dubai", AF: "Asia/Dubai", AL: "Europe/Berlin",
  AM: "Asia/Dubai", AR: "America/Sao_Paulo", AT: "Europe/Berlin", AU: "Australia/Sydney",
  AZ: "Asia/Dubai", BA: "Europe/Berlin", BD: "Asia/Dhaka", BE: "Europe/Berlin",
  BG: "Europe/Athens", BH: "Asia/Dubai", BN: "Asia/Shanghai", BO: "America/Santiago",
  BR: "America/Sao_Paulo", BW: "Europe/Athens", BY: "Europe/Moscow", BZ: "America/Chicago",
  CA: "America/New_York", CH: "Europe/Berlin", CL: "America/Santiago", CN: "Asia/Shanghai",
  CO: "America/New_York", CR: "America/Chicago", CU: "America/New_York", CV: "Atlantic/Azores",
  CY: "Europe/Athens", CZ: "Europe/Berlin", DE: "Europe/Berlin", DK: "Europe/Berlin",
  DO: "America/New_York", DZ: "Europe/Berlin", EE: "Europe/Athens", EG: "Europe/Athens",
  ES: "Europe/Berlin", FI: "Europe/Athens", FR: "Europe/Berlin", GB: "Europe/London",
  GE: "Asia/Dubai", GH: "Europe/London", GR: "Europe/Athens", HK: "Asia/Shanghai",
  HN: "America/Chicago", HR: "Europe/Berlin", HU: "Europe/Berlin", ID: "Asia/Bangkok",
  IE: "Europe/London", IL: "Europe/Athens", IN: "Asia/Kolkata", IQ: "Europe/Moscow",
  IR: "Europe/Moscow", IS: "Europe/London", IT: "Europe/Berlin", JM: "America/New_York",
  JO: "Europe/Moscow", JP: "Asia/Tokyo", KE: "Europe/Moscow", KG: "Asia/Dhaka",
  KH: "Asia/Bangkok", KR: "Asia/Tokyo", KW: "Europe/Moscow", KY: "America/New_York",
  KZ: "Asia/Almaty", LA: "Asia/Bangkok", LB: "Europe/Athens", LK: "Asia/Kolkata",
  LT: "Europe/Athens", LU: "Europe/Berlin", LV: "Europe/Athens", MA: "Europe/London",
  MD: "Europe/Athens", MK: "Europe/Berlin", MM: "Asia/Dhaka", MN: "Asia/Shanghai",
  MO: "Asia/Shanghai", MT: "Europe/Berlin", MU: "Asia/Dubai", MV: "Asia/Almaty",
  MX: "America/Chicago", MY: "Asia/Shanghai", NG: "Europe/Berlin", NL: "Europe/Berlin",
  NO: "Europe/Berlin", NP: "Asia/Kolkata", NZ: "Pacific/Auckland", OM: "Asia/Dubai",
  PE: "America/New_York", PH: "Asia/Shanghai", PK: "Asia/Almaty", PL: "Europe/Berlin",
  PT: "Europe/London", PY: "America/Sao_Paulo", QA: "Europe/Moscow", RO: "Europe/Athens",
  RS: "Europe/Berlin", RU: "Europe/Moscow", RW: "Europe/Athens", SA: "Europe/Moscow",
  SE: "Europe/Berlin", SG: "Asia/Shanghai", SI: "Europe/Berlin", SK: "Europe/Berlin",
  SM: "Europe/Berlin", TH: "Asia/Bangkok", TJ: "Asia/Almaty", TM: "Asia/Almaty",
  TN: "Europe/Berlin", TR: "Europe/Moscow", TW: "Asia/Shanghai", TZ: "Europe/Moscow",
  UA: "Europe/Athens", UG: "Europe/Moscow", US: "America/New_York", UY: "America/Sao_Paulo",
  UZ: "Asia/Almaty", VA: "Europe/Berlin", VE: "America/Santiago", VN: "Asia/Bangkok",
  XK: "Europe/Berlin", ZA: "Europe/Athens", ZM: "Europe/Athens",
};

export function getDefaultTimezoneForCountry(countryCode: string): string {
  const cc = countryCode.trim().toUpperCase() as CountryCode;
  if (!cc) return FALLBACK_TIMEZONE;
  return COUNTRY_TIMEZONE[cc] ?? FALLBACK_TIMEZONE;
}

function buildLocaleCandidates(countryCode: string): string[] {
  const cc = countryCode.toUpperCase() as CountryCode;
  const out: string[] = [];

  const explicit = COUNTRY_LOCALE_CANDIDATES[cc];
  if (explicit) out.push(...explicit);

  for (const lang of COUNTRY_LANGUAGES[cc] ?? []) {
    out.push(`${lang}-${cc}`);
    const fromShort = SHORT_LANGUAGE_TO_LOCALE[lang];
    if (fromShort) out.push(fromShort);
  }

  out.push("en-US", "en-GB", "de-DE");
  return [...new Set(out.map((c) => c.trim()).filter(Boolean))];
}

export function resolveDefaultLocaleForCountry(
  countryCode: string,
  availableLanguages: CountryDefaultLanguageOption[],
): string {
  const available = new Set(availableLanguages.map((l) => l.code));
  if (available.size === 0) return "de-DE";

  for (const candidate of buildLocaleCandidates(countryCode)) {
    if (available.has(candidate)) return candidate;
  }

  const cc = countryCode.toUpperCase();
  const regional = availableLanguages.find((l) => l.code.toUpperCase().endsWith(`-${cc}`));
  if (regional) return regional.code;

  const dominant = COUNTRY_LANGUAGES[cc as CountryCode]?.[0];
  if (dominant) {
    const byPrefix = availableLanguages.find((l) =>
      l.code.toLowerCase().startsWith(`${dominant.toLowerCase()}-`),
    );
    if (byPrefix) return byPrefix.code;
  }

  return availableLanguages[0]?.code ?? "de-DE";
}

export function resolveCountryDefaults(
  countryCode: string,
  availableLanguages: CountryDefaultLanguageOption[],
): { currencyCode: string; locale: string; timezone: string } {
  return {
    currencyCode: getDefaultCurrencyForCountry(countryCode),
    locale: resolveDefaultLocaleForCountry(countryCode, availableLanguages),
    timezone: getDefaultTimezoneForCountry(countryCode),
  };
}

/** Beim Onboarding-Start: Währung muss zum (gespeicherten) Land passen — verhindert DE + KZT. */
export function resolveInitialCurrencyForCountry(
  countryCode: string,
  storedCurrency?: string | null,
): string {
  const expected = getDefaultCurrencyForCountry(countryCode);
  const stored = storedCurrency?.trim().toUpperCase();
  if (!stored) return expected;
  return stored === expected ? stored : expected;
}

/** Nur Währungen aus core.currencies (FK tenants.default_currency_code). */
export function resolveCatalogCurrency(
  preferred: string,
  catalogCurrencies?: string[],
  fallback = "EUR",
): string {
  const catalog = new Set((catalogCurrencies ?? []).map((c) => c.toUpperCase()));
  const code = preferred.trim().toUpperCase();
  if (catalog.has(code)) return code;
  if (catalog.has(fallback)) return fallback;
  return catalog.values().next().value ?? fallback;
}
