/**
 * Third-party notices for @e-invoice-eu/core and its direct runtime dependencies.
 * Mirrored into legal.third_party_notices by migration
 * 20260906120000_e_invoice_eu_notices_and_en16931_fields.sql
 */
export type EInvoiceEuThirdPartyNotice = {
  package_name: string;
  package_version: string;
  license_name: "WTFPL" | "MIT" | "Apache-2.0" | "0BSD";
  source_url: string;
  source_type: "npm";
  notice_text: string;
  sort_order: number;
};

export const E_INVOICE_EU_THIRD_PARTY_NOTICES: readonly EInvoiceEuThirdPartyNotice[] = [
  {
    package_name: "@e-invoice-eu/core",
    package_version: "3.3.0",
    license_name: "WTFPL",
    source_url: "https://github.com/gflohr/e-invoice-eu",
    source_type: "npm",
    notice_text:
      "EN16931-E-Rechnungsgenerator (XRechnung, UBL, CII, Factur-X/ZUGFeRD). Serverseitig eingebunden; WTFPL erlaubt kommerzielle Nutzung ohne Copyleft.",
    sort_order: 310,
  },
  {
    package_name: "@cantoo/pdf-lib",
    package_version: "2.9.1",
    license_name: "MIT",
    source_url: "https://github.com/cantoo-scribe/pdf-lib",
    source_type: "npm",
    notice_text: "PDF-Verarbeitung für Factur-X/ZUGFeRD (Abhängigkeit von @e-invoice-eu/core).",
    sort_order: 311,
  },
  {
    package_name: "xmlbuilder2",
    package_version: "4.0.3",
    license_name: "MIT",
    source_url: "https://github.com/oozcitak/xmlbuilder2",
    source_type: "npm",
    notice_text: "XML-Erzeugung für UBL/CII (Abhängigkeit von @e-invoice-eu/core).",
    sort_order: 312,
  },
  {
    package_name: "ajv",
    package_version: "8.20.0",
    license_name: "MIT",
    source_url: "https://github.com/ajv-validator/ajv",
    source_type: "npm",
    notice_text: "JSON-Schema-Validierung des internen E-Rechnungsformats (Abhängigkeit von @e-invoice-eu/core).",
    sort_order: 313,
  },
  {
    package_name: "jsonpath-plus",
    package_version: "10.4.0",
    license_name: "MIT",
    source_url: "https://github.com/JSONPath-Plus/JSONPath",
    source_type: "npm",
    notice_text: "JSONPath-Auswertung in @e-invoice-eu/core.",
    sort_order: 314,
  },
  {
    package_name: "tmp-promise",
    package_version: "3.0.3",
    license_name: "MIT",
    source_url: "https://github.com/benjamingr/tmp-promise",
    source_type: "npm",
    notice_text: "Temporäre Dateien bei der E-Rechnungserzeugung (Abhängigkeit von @e-invoice-eu/core).",
    sort_order: 315,
  },
  {
    package_name: "@e965/xlsx",
    package_version: "0.20.3",
    license_name: "Apache-2.0",
    source_url: "https://github.com/e965/sheetjs-npm-publisher",
    source_type: "npm",
    notice_text:
      "SheetJS Community Edition; Spreadsheet-Mapping in @e-invoice-eu/core (EasyERP nutzt JSON, nicht Spreadsheets).",
    sort_order: 316,
  },
  {
    package_name: "@esgettext/runtime",
    package_version: "1.3.10",
    license_name: "WTFPL",
    source_url: "https://github.com/gflohr/esgettext",
    source_type: "npm",
    notice_text: "gettext-Runtime für @e-invoice-eu/core (WTFPL, kein Copyleft).",
    sort_order: 317,
  },
] as const;
