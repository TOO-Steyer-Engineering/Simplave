/** Canonical sort order for legal admin jurisdiction pickers and document lists. */
export const LEGAL_JURISDICTION_ORDER = [
  "DE",
  "AT",
  "CH",
  "GB",
  "ES",
  "FR",
  "IT",
  "NL",
  "PL",
  "RU",
] as const;

export type LegalJurisdictionCode = (typeof LEGAL_JURISDICTION_ORDER)[number];

export function legalJurisdictionLabelKey(code: string): string {
  return `legal.settings.jurisdictionLabels.${code}`;
}
