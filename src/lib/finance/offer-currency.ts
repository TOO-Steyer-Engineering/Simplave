const ISO_CURRENCY = /^[A-Z]{3}$/;

/** Dokumentwährung für Angebote: expliziter ISO-Code, sonst Mandanten-Default. */
export function resolveOfferCurrencyCode(
  raw: string | null | undefined,
  tenantDefault: string,
): string {
  const code = (raw ?? "").trim().toUpperCase();
  if (ISO_CURRENCY.test(code)) return code;
  const fallback = tenantDefault.trim().toUpperCase();
  return ISO_CURRENCY.test(fallback) ? fallback : "EUR";
}
