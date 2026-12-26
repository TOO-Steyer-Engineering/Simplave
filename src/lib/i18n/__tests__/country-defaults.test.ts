import { describe, expect, it } from "vitest";

import {
  getDefaultCurrencyForCountry,
  getDefaultTimezoneForCountry,
  resolveCountryDefaults,
  resolveDefaultLocaleForCountry,
  resolveInitialCurrencyForCountry,
} from "@/lib/i18n/country-defaults";
import { CURATED_TIMEZONES } from "@/lib/regional/timezone-options";

const LANGUAGES = [
  { code: "de-DE", name: "Deutsch (Deutschland)" },
  { code: "de-AT", name: "Deutsch (Österreich)" },
  { code: "en-US", name: "English (US)" },
  { code: "ru-RU", name: "Русский" },
];

describe("country-defaults", () => {
  it("maps Germany to EUR and de-DE", () => {
    expect(getDefaultCurrencyForCountry("DE")).toBe("EUR");
    expect(resolveDefaultLocaleForCountry("DE", LANGUAGES)).toBe("de-DE");
  });

  it("maps Kazakhstan to KZT and ru-RU when available", () => {
    expect(getDefaultCurrencyForCountry("KZ")).toBe("KZT");
    expect(resolveDefaultLocaleForCountry("KZ", LANGUAGES)).toBe("ru-RU");
  });

  it("falls back to en-US when regional locale is missing", () => {
    expect(resolveDefaultLocaleForCountry("KZ", LANGUAGES.filter((l) => l.code !== "ru-RU"))).toBe(
      "en-US",
    );
  });

  it("resolves combined defaults", () => {
    expect(resolveCountryDefaults("AT", LANGUAGES)).toEqual({
      currencyCode: "EUR",
      locale: "de-AT",
      timezone: "Europe/Berlin",
    });
  });

  it("maps Kazakhstan to KZT when catalog is narrow", () => {
    expect(resolveCountryDefaults("KZ", LANGUAGES)).toEqual({
      currencyCode: "KZT",
      locale: "ru-RU",
      timezone: "Asia/Almaty",
    });
  });

  it("maps country to curated timezone", () => {
    expect(getDefaultTimezoneForCountry("KZ")).toBe("Asia/Almaty");
    expect(getDefaultTimezoneForCountry("DE")).toBe("Europe/Berlin");
    expect(getDefaultTimezoneForCountry("US")).toBe("America/New_York");
    expect(getDefaultTimezoneForCountry("IN")).toBe("Asia/Kolkata");
    expect(getDefaultTimezoneForCountry("")).toBe("Europe/Berlin");
    expect(getDefaultTimezoneForCountry("XX")).toBe("Europe/Berlin");
  });

  it("maps known countries to a curated timezone", () => {
    const curated = new Set(CURATED_TIMEZONES.map((z) => z.id));
    for (const code of ["KZ", "DE", "US", "IN", "AT", "RU", "GB", "AE"]) {
      expect(curated.has(getDefaultTimezoneForCountry(code))).toBe(true);
    }
  });

  it("resolves initial currency from country when stored currency mismatches", () => {
    expect(resolveInitialCurrencyForCountry("DE", "KZT")).toBe("EUR");
    expect(resolveInitialCurrencyForCountry("DE", "EUR")).toBe("EUR");
    expect(resolveInitialCurrencyForCountry("KZ", "KZT")).toBe("KZT");
  });
});
