/**
 * Foundation für spätere Receivables-vs-Liabilities-Vergleiche (kein Dashboard).
 * Regeln aus docs/finance/RECEIVABLES_VS_LIABILITIES_PHASE_2_AUDIT.md / Gap-Closure-JSON.
 */

const ISO_YYYY_MM_DD = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Kalenderdatum YYYY-MM-DD oder null — leere/ungültige Strings gelten als „kein Datum“.
 * Verhindert vergleichsverzerrende String-Vergleiche mit leerem `due_date` bei AP.
 */
export function parseIsoDateOrNull(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (!ISO_YYYY_MM_DD.test(s)) return null;
  return s;
}

export type CrossDomainMinorAggregationOutcome =
  | { kind: "allowed_single_currency"; currencyCode: string }
  | { kind: "forbidden_mixed_currency"; currencyCodes: readonly string[] };

/**
 * Domänenübergreifende Summen aus AR/AP nur belastbar bei **einer** Anzeigewährung (keine FX-Policy im Produkt).
 */
export function evaluateCrossDomainMinorAmountAggregation(
  currencyCodes: readonly string[]
): CrossDomainMinorAggregationOutcome {
  const normalized = currencyCodes.map((c) => (c?.trim() ? c.trim() : "EUR"));
  const uniq = [...new Set(normalized)];
  if (uniq.length <= 1) {
    return { kind: "allowed_single_currency", currencyCode: uniq[0] ?? "EUR" };
  }
  return { kind: "forbidden_mixed_currency", currencyCodes: uniq };
}
