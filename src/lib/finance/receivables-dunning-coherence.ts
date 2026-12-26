/**
 * Einheitliche Semantik für kanonische Receivables vs. Legacy-Mahnung (FDRCF1).
 * Mahnfähigkeit im Operations-Sinn = abgeleitet aus Rechnung + Zahlungen, nicht aus finance.dunning_notices.
 *
 * @see docs/finance/DUNNING_RECEIVABLES_MAPPING.md
 * @see docs/finance/FDRCF1_FINANCE_DUNNING_RECEIVABLES_COHERENCE_FOUNDATION.md
 */

/**
 * Ob eine Zeile als „mahnfähig“ (dunning-eligible) gilt: überfällig und noch offener Betrag.
 * Entspricht DUNNING_ELIGIBILITY_V2 / Open-Items-Pfad (public.finance_invoices + Zahlungen).
 */
export function deriveCanonicalDunningEligibility(
  isOverdue: boolean,
  openAmountCents: number
): boolean {
  return isOverdue && openAmountCents > 0;
}
