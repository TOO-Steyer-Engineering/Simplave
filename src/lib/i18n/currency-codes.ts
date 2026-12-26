/**
 * ISO 4217 Währungscodes für Picker/Combobox.
 * Namen und Symbole kommen aus `Intl` (lokalisiert).
 */

export type CurrencyEntry = {
  code: string;
  name: string;
  symbol: string | null;
  searchKey: string;
};

const FALLBACK_CURRENCY_CODES = [
  "EUR",
  "USD",
  "GBP",
  "CHF",
  "PLN",
  "CZK",
  "SEK",
  "NOK",
  "DKK",
  "HUF",
  "JPY",
  "CAD",
  "AUD",
  "CNY",
  "INR",
  "BRL",
  "MXN",
  "TRY",
  "ZAR",
  "KRW",
] as const;

let cachedCodes: string[] | null = null;

function normalize(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function listIso4217CurrencyCodes(): string[] {
  if (cachedCodes) return cachedCodes;

  try {
    cachedCodes = Intl.supportedValuesOf("currency")
      .map((code) => code.toUpperCase())
      .filter((code) => /^[A-Z]{3}$/.test(code))
      .sort((a, b) => a.localeCompare(b));
  } catch {
    cachedCodes = [...FALLBACK_CURRENCY_CODES];
  }

  if (cachedCodes.length === 0) {
    cachedCodes = [...FALLBACK_CURRENCY_CODES];
  }

  return cachedCodes;
}

function currencySymbol(code: string, locale: string): string | null {
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(1);
    const symbol = parts.find((part) => part.type === "currency")?.value?.trim();
    return symbol && symbol !== code ? symbol : null;
  } catch {
    return null;
  }
}

export function buildCurrencyEntries(locale: string): CurrencyEntry[] {
  let displayNames: Intl.DisplayNames | null = null;
  try {
    displayNames = new Intl.DisplayNames([locale, "en"], { type: "currency" });
  } catch {
    try {
      displayNames = new Intl.DisplayNames(["en"], { type: "currency" });
    } catch {
      displayNames = null;
    }
  }

  const entries: CurrencyEntry[] = listIso4217CurrencyCodes().map((code) => {
    const localized = displayNames?.of(code) ?? code;
    const name = localized && localized !== code ? localized : code;
    const symbol = currencySymbol(code, locale);
    return {
      code,
      name,
      symbol,
      searchKey: `${normalize(name)} ${code.toLowerCase()} ${symbol ? normalize(symbol) : ""}`.trim(),
    };
  });

  entries.sort((a, b) => a.name.localeCompare(b.name, locale, { sensitivity: "base" }));
  return entries;
}
