/**
 * PLCA1 P9 — FX-Lookup und Umrechnung Minor→Minor über explizite Kurse (keine stille Quelle).
 */

import { currencyMinorExponent } from "@/lib/projects/pcar1-rate-per-hour-validation";
import type { TenantForecastExchangeRateRow } from "@/lib/projects/tenant-forecast-exchange-rates-read-model";

export type ResolvedFxRate = {
  rate_major_to_per_from_major: number;
  valid_from: string;
  source: string;
};

/** Wählt den neuesten Satz mit valid_from <= asOf (ISO Datum). */
export function pickTenantFxRate(
  rows: readonly TenantForecastExchangeRateRow[],
  fromCurrency: string,
  toCurrency: string,
  asOfIsoDate: string
): ResolvedFxRate | null {
  const f = fromCurrency.trim().toUpperCase();
  const t = toCurrency.trim().toUpperCase();
  if (f === t) {
    return { rate_major_to_per_from_major: 1, valid_from: asOfIsoDate, source: "identity_same_currency" };
  }

  let best: TenantForecastExchangeRateRow | null = null;
  for (const r of rows) {
    if (r.from_currency !== f || r.to_currency !== t) continue;
    if (r.valid_from > asOfIsoDate) continue;
    if (best == null || r.valid_from > best.valid_from) best = r;
  }
  if (best == null) return null;
  const n = Number(best.rate);
  if (!Number.isFinite(n) || n <= 0) return null;
  return { rate_major_to_per_from_major: n, valid_from: best.valid_from, source: best.source };
}

/**
 * FROM-Minor → TO-Minor; `rate` = TO-Major pro 1 FROM-Major.
 * Gleiche Währung: Identität (explizit, kein DB-Satz nötig).
 */
export function convertMinorUsingMajorRate(
  fromMinor: bigint,
  fromCurrency: string,
  toCurrency: string,
  rateMajorToPerFromMajor: number
): bigint {
  const f = fromCurrency.trim().toUpperCase();
  const t = toCurrency.trim().toUpperCase();
  if (f === t) return fromMinor;

  const fromExp = currencyMinorExponent(f);
  const toExp = currencyMinorExponent(t);
  const fromMaj = Number(fromMinor) / 10 ** fromExp;
  const toMaj = fromMaj * rateMajorToPerFromMajor;
  const toMinorNum = Math.round(toMaj * 10 ** toExp);
  if (!Number.isFinite(toMinorNum)) return BigInt(0);
  return BigInt(toMinorNum);
}
