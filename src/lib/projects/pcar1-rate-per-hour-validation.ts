/**
 * PLCA1 P7A — Serverseitige Validierung für PCAR1 `rate_per_hour_minor` (nullable, ≥ 0).
 */

const ZERO_DECIMAL_CURRENCIES = new Set([
  "BIF",
  "CLP",
  "DJF",
  "GNF",
  "ISK",
  "JPY",
  "KMF",
  "KRW",
  "MGA",
  "PYG",
  "RWF",
  "UGX",
  "UYI",
  "VND",
  "VUV",
  "XAF",
  "XOF",
  "XPF",
]);

/** Inklusives Maximum für Minor-Einheiten (Schutz vor Überlauf / absurden Eingaben). */
export const PCAR1_RATE_PER_HOUR_MINOR_MAX = BigInt("1000000000000000");

export type ParseRatePerHourMinorErrorCode =
  | "FORMAT"
  | "NEGATIVE"
  | "FRACTION_TOO_LONG"
  | "TOO_LARGE"
  | "NOT_INTEGER_FOR_CURRENCY";

export type ParseRatePerHourMinorResult =
  | { ok: true; value: bigint | null }
  | { ok: false; errorCode: ParseRatePerHourMinorErrorCode };

export function currencyMinorExponent(currencyCode: string): number {
  const c = currencyCode.trim().toUpperCase();
  return ZERO_DECIMAL_CURRENCIES.has(c) ? 0 : 2;
}

export function parseRatePerHourMinorInput(raw: string | null | undefined, currencyCode: string): ParseRatePerHourMinorResult {
  const exp = currencyMinorExponent(currencyCode);
  const s = String(raw ?? "")
    .trim()
    .replace(/\s/g, "");
  if (s === "") return { ok: true, value: null };

  const normalized = s.replace(",", ".");
  if (normalized.startsWith("-")) return { ok: false, errorCode: "NEGATIVE" };
  if (!/^\d+(\.\d+)?$/.test(normalized)) return { ok: false, errorCode: "FORMAT" };

  const [intPartRaw, fracRaw = ""] = normalized.split(".");
  const intPart = intPartRaw === "" ? "0" : intPartRaw;
  let frac = fracRaw;
  if (exp === 0) {
    if (frac.length > 0 && !/^0+$/.test(frac)) {
      return { ok: false, errorCode: "NOT_INTEGER_FOR_CURRENCY" };
    }
    frac = "";
  }
  if (frac.length > exp) return { ok: false, errorCode: "FRACTION_TOO_LONG" };

  const fracPadded = exp === 0 ? "" : frac.padEnd(exp, "0").slice(0, exp);
  const minorDigits = intPart + fracPadded;
  if (!/^\d+$/.test(minorDigits)) return { ok: false, errorCode: "FORMAT" };

  let minor: bigint;
  try {
    minor = BigInt(minorDigits);
  } catch {
    return { ok: false, errorCode: "FORMAT" };
  }

  if (minor < BigInt(0)) return { ok: false, errorCode: "NEGATIVE" };
  if (minor > PCAR1_RATE_PER_HOUR_MINOR_MAX) return { ok: false, errorCode: "TOO_LARGE" };

  return { ok: true, value: minor };
}

/** Anzeige eines Minor-Betrags als Dezimalstring für Eingabefelder (ohne Tausender-Trennzeichen). */
export function formatMinorAsRateInput(minor: bigint | null, currencyCode: string): string {
  if (minor == null) return "";
  const exp = currencyMinorExponent(currencyCode);
  const s = minor.toString(10);
  if (exp === 0) return s;
  const padded = s.padStart(exp + 1, "0");
  const intPart = padded.slice(0, -exp);
  const frac = padded.slice(-exp).replace(/0+$/, "");
  return frac.length > 0 ? `${intPart}.${frac}` : intPart;
}
