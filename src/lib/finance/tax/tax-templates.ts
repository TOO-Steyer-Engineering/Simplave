/**
 * Ländervorlagen für Steuerprofile (Einstellungen → Finanzen → Steuern).
 * Stand: Oktober 2026. Sätze ändern sich; jede Vorlage ist nach dem Anlegen frei änderbar.
 * Quellen: EU-Tabelle 2026 (Eurofiscalis/Taxenlight), KZ Steuergesetzbuch 2026 (16 %),
 * RU Gesetz 425-FZ (22 % ab 1.1.2026).
 *
 * Kategorie = UNTDID 5305 (E-Rechnung): S Regelsatz, AA ermäßigt, E steuerfrei,
 * AE Reverse Charge, K innergemeinschaftliche Lieferung, G Ausfuhr, Z Nullsatz.
 */

export type TaxCategoryCode = "S" | "AA" | "E" | "AE" | "K" | "G" | "O" | "Z" | "L" | "M";

export type TaxRateTemplate = {
  category: TaxCategoryCode;
  rateBp: number;
  isDefault?: boolean;
  /** Pflichthinweis auf der Rechnung, in der Landessprache. */
  invoiceNote?: string;
};

export type TaxProfileTemplate = {
  countryCode: string;
  rates: TaxRateTemplate[];
  smallBusinessNote: string;
};

export const EU_COUNTRY_CODES: ReadonlySet<string> = new Set([
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU",
  "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
]);

export const TAX_PROFILE_TEMPLATES: readonly TaxProfileTemplate[] = [
  {
    countryCode: "DE",
    rates: [
      { category: "S", rateBp: 1900, isDefault: true },
      { category: "AA", rateBp: 700 },
      { category: "E", rateBp: 0, invoiceNote: "Steuerfreie Leistung nach § 4 UStG." },
      { category: "AE", rateBp: 0, invoiceNote: "Steuerschuldnerschaft des Leistungsempfängers." },
      { category: "K", rateBp: 0, invoiceNote: "Steuerfreie innergemeinschaftliche Lieferung (§ 4 Nr. 1b UStG)." },
      { category: "G", rateBp: 0, invoiceNote: "Steuerfreie Ausfuhr bzw. nicht im Inland steuerbare Leistung." },
    ],
    smallBusinessNote: "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.",
  },
  {
    countryCode: "AT",
    rates: [
      { category: "S", rateBp: 2000, isDefault: true },
      { category: "AA", rateBp: 1300 },
      { category: "AA", rateBp: 1000 },
      { category: "AE", rateBp: 0, invoiceNote: "Übergang der Steuerschuld auf den Leistungsempfänger." },
      { category: "K", rateBp: 0, invoiceNote: "Steuerfreie innergemeinschaftliche Lieferung." },
      { category: "G", rateBp: 0, invoiceNote: "Steuerfreie Ausfuhrlieferung." },
    ],
    smallBusinessNote: "Umsatzsteuerbefreit – Kleinunternehmer gem. § 6 Abs. 1 Z 27 UStG.",
  },
  {
    countryCode: "CH",
    rates: [
      { category: "S", rateBp: 810, isDefault: true },
      { category: "AA", rateBp: 380 },
      { category: "AA", rateBp: 260 },
      { category: "G", rateBp: 0, invoiceNote: "Von der MWST befreite Ausfuhr." },
    ],
    smallBusinessNote: "Nicht MWST-pflichtig.",
  },
  {
    countryCode: "FR",
    rates: [
      { category: "S", rateBp: 2000, isDefault: true },
      { category: "AA", rateBp: 1000 },
      { category: "AA", rateBp: 550 },
      { category: "AA", rateBp: 210 },
      { category: "AE", rateBp: 0, invoiceNote: "Autoliquidation." },
      { category: "K", rateBp: 0, invoiceNote: "Exonération de TVA, article 262 ter I du CGI." },
      { category: "G", rateBp: 0, invoiceNote: "Exonération de TVA, article 262 I du CGI." },
    ],
    smallBusinessNote: "TVA non applicable, article 293 B du CGI.",
  },
  {
    countryCode: "IT",
    rates: [
      { category: "S", rateBp: 2200, isDefault: true },
      { category: "AA", rateBp: 1000 },
      { category: "AA", rateBp: 500 },
      { category: "AA", rateBp: 400 },
      { category: "AE", rateBp: 0, invoiceNote: "Inversione contabile." },
      { category: "K", rateBp: 0, invoiceNote: "Cessione intracomunitaria non imponibile, art. 41 D.L. 331/1993." },
      { category: "G", rateBp: 0, invoiceNote: "Operazione non imponibile, art. 8 D.P.R. 633/1972." },
    ],
    smallBusinessNote: "Operazione senza applicazione dell'IVA, regime forfettario (L. 190/2014).",
  },
  {
    countryCode: "ES",
    rates: [
      { category: "S", rateBp: 2100, isDefault: true },
      { category: "AA", rateBp: 1000 },
      { category: "AA", rateBp: 400 },
      { category: "AE", rateBp: 0, invoiceNote: "Inversión del sujeto pasivo." },
      { category: "K", rateBp: 0, invoiceNote: "Entrega intracomunitaria exenta, art. 25 Ley 37/1992." },
      { category: "G", rateBp: 0, invoiceNote: "Exportación exenta, art. 21 Ley 37/1992." },
    ],
    smallBusinessNote: "Operación exenta de IVA (régimen de franquicia).",
  },
  {
    countryCode: "NL",
    rates: [
      { category: "S", rateBp: 2100, isDefault: true },
      { category: "AA", rateBp: 900 },
      { category: "AE", rateBp: 0, invoiceNote: "Btw verlegd." },
      { category: "K", rateBp: 0, invoiceNote: "Intracommunautaire levering, 0 %." },
      { category: "G", rateBp: 0, invoiceNote: "Export, 0 %." },
    ],
    smallBusinessNote: "Vrijgesteld van btw (kleineondernemersregeling).",
  },
  {
    countryCode: "BE",
    rates: [
      { category: "S", rateBp: 2100, isDefault: true },
      { category: "AA", rateBp: 1200 },
      { category: "AA", rateBp: 600 },
      { category: "AE", rateBp: 0, invoiceNote: "Autoliquidation / Verlegging van heffing." },
      { category: "K", rateBp: 0, invoiceNote: "Livraison intracommunautaire exemptée, art. 39bis CTVA." },
      { category: "G", rateBp: 0, invoiceNote: "Exportation exemptée, art. 39 CTVA." },
    ],
    smallBusinessNote: "Régime de la franchise de taxe. TVA non applicable.",
  },
  {
    countryCode: "LU",
    rates: [
      { category: "S", rateBp: 1700, isDefault: true },
      { category: "AA", rateBp: 1400 },
      { category: "AA", rateBp: 800 },
      { category: "AA", rateBp: 300 },
      { category: "AE", rateBp: 0, invoiceNote: "Autoliquidation." },
      { category: "K", rateBp: 0, invoiceNote: "Livraison intracommunautaire exonérée." },
      { category: "G", rateBp: 0, invoiceNote: "Exportation exonérée." },
    ],
    smallBusinessNote: "Franchise de TVA.",
  },
  {
    countryCode: "PL",
    rates: [
      { category: "S", rateBp: 2300, isDefault: true },
      { category: "AA", rateBp: 800 },
      { category: "AA", rateBp: 500 },
      { category: "AE", rateBp: 0, invoiceNote: "Odwrotne obciążenie." },
      { category: "K", rateBp: 0, invoiceNote: "Wewnątrzwspólnotowa dostawa towarów, 0 %." },
      { category: "G", rateBp: 0, invoiceNote: "Eksport towarów, 0 %." },
    ],
    smallBusinessNote: "Zwolnienie z VAT na podstawie art. 113 ust. 1 ustawy o VAT.",
  },
  {
    countryCode: "GB",
    rates: [
      { category: "S", rateBp: 2000, isDefault: true },
      { category: "AA", rateBp: 500 },
      { category: "Z", rateBp: 0 },
      { category: "AE", rateBp: 0, invoiceNote: "Reverse charge: customer to account for VAT." },
      { category: "G", rateBp: 0, invoiceNote: "Zero-rated export." },
    ],
    smallBusinessNote: "Not registered for VAT.",
  },
  {
    countryCode: "KZ",
    rates: [
      { category: "S", rateBp: 1600, isDefault: true },
      { category: "AA", rateBp: 500 },
      { category: "E", rateBp: 0, invoiceNote: "Освобождено от НДС." },
      { category: "G", rateBp: 0, invoiceNote: "Экспорт, НДС по ставке 0 %." },
    ],
    smallBusinessNote: "Не является плательщиком НДС.",
  },
  {
    countryCode: "RU",
    rates: [
      { category: "S", rateBp: 2200, isDefault: true },
      { category: "AA", rateBp: 1000 },
      { category: "G", rateBp: 0, invoiceNote: "Экспорт, НДС по ставке 0 %." },
    ],
    smallBusinessNote: "Без НДС (освобождение по ст. 145 НК РФ).",
  },
];

export function taxProfileTemplate(countryCode: string): TaxProfileTemplate | null {
  const code = countryCode.trim().toUpperCase();
  return TAX_PROFILE_TEMPLATES.find((t) => t.countryCode === code) ?? null;
}

/** Vorlagen, die „DACH laden“ anlegt. */
export const DACH_COUNTRY_CODES = ["DE", "AT", "CH"] as const;
