import { EU_COUNTRY_CODES, type TaxCategoryCode } from "./tax-templates";

export type SuggestableTaxRate = {
  id: string;
  rateBp: number;
  category: TaxCategoryCode | string;
  isDefault: boolean;
  isActive?: boolean;
};

export type TaxSuggestionInput = {
  /** Land des Profils (Firmensitz). */
  sellerCountry: string | null;
  customerCountry: string | null;
  customerVatId: string | null;
  rates: SuggestableTaxRate[];
};

export type TaxSuggestionReason =
  | "domestic"
  | "eu_reverse_charge"
  | "eu_private"
  | "export"
  | "no_customer_country";

function norm(code: string | null | undefined): string | null {
  const value = code?.trim().toUpperCase();
  return value ? value : null;
}

/**
 * Schlägt den Satz für eine neue Position vor. Nur ein Vorschlag: die Position bleibt änderbar.
 *  - Kunde im Land des Profils: Standardsatz.
 *  - Verkäufer und Kunde in der EU, verschiedene Länder, Kunde mit USt-IdNr: Reverse Charge (AE).
 *  - … ohne USt-IdNr (Privatkunde): Standardsatz.
 *  - Sonst (Drittland): Ausfuhr (G), sonst Nullsatz (Z), sonst Standard.
 */
export function suggestTaxRate(input: TaxSuggestionInput): {
  rate: SuggestableTaxRate | null;
  reason: TaxSuggestionReason;
} {
  const rates = input.rates.filter((r) => r.isActive !== false);
  const standard = rates.find((r) => r.isDefault) ?? rates.find((r) => r.category === "S") ?? rates[0] ?? null;
  const byCategory = (category: string) => rates.find((r) => r.category === category) ?? null;

  const seller = norm(input.sellerCountry);
  const customer = norm(input.customerCountry);
  if (!customer || !seller) return { rate: standard, reason: "no_customer_country" };
  if (customer === seller) return { rate: standard, reason: "domestic" };

  if (EU_COUNTRY_CODES.has(seller) && EU_COUNTRY_CODES.has(customer)) {
    if (input.customerVatId?.trim()) {
      return { rate: byCategory("AE") ?? standard, reason: "eu_reverse_charge" };
    }
    return { rate: standard, reason: "eu_private" };
  }

  return { rate: byCategory("G") ?? byCategory("Z") ?? standard, reason: "export" };
}
