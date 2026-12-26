/**
 * Postal code validation per country.
 * Returns { ok: true } if valid, { ok: false } if invalid.
 */
export function validatePostalCode(
  countryCode: string,
  postalCode: string
): { ok: boolean } {
  const code = (postalCode ?? "").trim();
  if (!code) return { ok: true };

  const upper = (countryCode ?? "").toUpperCase();
  if (upper === "DE") return { ok: /^\d{5}$/.test(code) };
  if (upper === "AT") return { ok: /^\d{4}$/.test(code) };
  if (upper === "CH") return { ok: /^\d{4}$/.test(code) };
  if (upper === "GB" || upper === "UK") return { ok: /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(code) };
  if (["ES", "FR", "IT", "NL", "PL", "BE"].includes(upper)) return { ok: code.length >= 4 && code.length <= 10 };
  return { ok: code.length >= 2 && code.length <= 15 };
}
