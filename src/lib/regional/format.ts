import type { EffectiveRegionalSettings } from "./types";

/**
 * Betrag in Minoreinheiten (z. B. Cents). Währung: dokumenteigenes ISO-4217, sonst Tenant-Standard.
 */
export function formatCurrencyRegional(
  rs: EffectiveRegionalSettings,
  amountMinor: number,
  documentCurrencyCode: string | null | undefined
): string {
  const raw = (documentCurrencyCode ?? "").trim().toUpperCase();
  const cur = /^[A-Z]{3}$/.test(raw) ? raw : rs.defaultCurrencyCode;
  return new Intl.NumberFormat(rs.intlLocale, { style: "currency", currency: cur }).format(amountMinor / 100);
}

export function formatNumberRegional(
  rs: EffectiveRegionalSettings,
  value: number,
  options?: Intl.NumberFormatOptions
): string {
  return new Intl.NumberFormat(rs.intlLocale, options).format(value);
}

export function formatDateRegional(
  rs: EffectiveRegionalSettings,
  input: Date | string | null | undefined
): string {
  if (input == null || input === "") return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(rs.intlLocale, { dateStyle: rs.dateStyle }).format(d);
}

export function formatDateTimeRegional(
  rs: EffectiveRegionalSettings,
  input: Date | string | null | undefined
): string {
  if (input == null || input === "") return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(rs.intlLocale, {
    dateStyle: rs.dateStyle,
    timeStyle: rs.timeStyle,
  }).format(d);
}

export function formatTimeRegional(
  rs: EffectiveRegionalSettings,
  input: Date | string | null | undefined
): string {
  if (input == null || input === "") return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(rs.intlLocale, { timeStyle: rs.timeStyle }).format(d);
}

export function formatPercentRegional(
  rs: EffectiveRegionalSettings,
  ratio: number,
  fractionDigits = 1
): string {
  return new Intl.NumberFormat(rs.intlLocale, {
    style: "percent",
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
  }).format(ratio);
}

/** Gebundene Helfer für Server-Komponenten / PDF (gleiche Quelle wie UI). */
export function regionalFormatters(rs: EffectiveRegionalSettings) {
  return {
    currency: (amountMinor: number, documentCurrency?: string | null) =>
      formatCurrencyRegional(rs, amountMinor, documentCurrency),
    number: (n: number, o?: Intl.NumberFormatOptions) => formatNumberRegional(rs, n, o),
    date: (input: Date | string | null | undefined) => formatDateRegional(rs, input),
    dateTime: (input: Date | string | null | undefined) => formatDateTimeRegional(rs, input),
    time: (input: Date | string | null | undefined) => formatTimeRegional(rs, input),
    percent: (ratio: number, fd?: number) => formatPercentRegional(rs, ratio, fd),
    settings: rs,
  };
}

export type RegionalFormatters = ReturnType<typeof regionalFormatters>;
