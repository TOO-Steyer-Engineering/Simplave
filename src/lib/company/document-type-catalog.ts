import type { DocumentChainType } from "./document-lifecycle";

/** Kanonische Dokumenttyp-Codes (templates_core.template_document_types.code). */
export const STANDARD_DOCUMENT_TYPE_CODES = [
  "invoice",
  "quote",
  "credit_note",
  "delivery_note",
  "order",
  "dunning",
  "proforma_invoice",
  "receipt",
  "expense_receipt",
  "payment_confirmation",
  "hr_contract",
  "hr_letter",
  "hr_timesheet",
] as const;

export type StandardDocumentTypeCode = (typeof STANDARD_DOCUMENT_TYPE_CODES)[number];

export const STANDARD_DOCUMENT_TYPE_SEED: ReadonlyArray<{
  code: StandardDocumentTypeCode;
  name_i18n: Record<string, string>;
  category_code: string;
}> = [
  { code: "invoice", name_i18n: { de: "Rechnung", en: "Invoice" }, category_code: "finance" },
  { code: "quote", name_i18n: { de: "Angebot", en: "Quote" }, category_code: "finance" },
  { code: "credit_note", name_i18n: { de: "Gutschrift", en: "Credit note" }, category_code: "finance" },
  { code: "delivery_note", name_i18n: { de: "Lieferschein", en: "Delivery note" }, category_code: "finance" },
  { code: "order", name_i18n: { de: "Bestellung", en: "Order" }, category_code: "finance" },
  { code: "dunning", name_i18n: { de: "Mahnung", en: "Dunning" }, category_code: "finance" },
  {
    code: "proforma_invoice",
    name_i18n: { de: "Proforma-Rechnung", en: "Pro forma invoice" },
    category_code: "finance",
  },
  { code: "receipt", name_i18n: { de: "Quittung", en: "Receipt" }, category_code: "finance" },
  {
    code: "expense_receipt",
    name_i18n: { de: "Ausgabenbeleg", en: "Expense receipt" },
    category_code: "finance",
  },
  {
    code: "payment_confirmation",
    name_i18n: { de: "Zahlungsbestätigung", en: "Payment confirmation" },
    category_code: "finance",
  },
  {
    code: "hr_contract",
    name_i18n: { de: "Arbeitsvertrag", en: "Employment contract" },
    category_code: "hr",
  },
  { code: "hr_letter", name_i18n: { de: "HR-Schreiben", en: "HR letter" }, category_code: "hr" },
  {
    code: "hr_timesheet",
    name_i18n: { de: "Stundenzettel", en: "Timesheet" },
    category_code: "hr",
  },
];

export function isDocumentChainTypeCode(code: string): code is DocumentChainType {
  return (STANDARD_DOCUMENT_TYPE_CODES as readonly string[]).includes(code);
}
