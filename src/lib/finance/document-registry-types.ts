export const DOCUMENT_REGISTRY_TYPE_VALUES = [
  "offer",
  "invoice",
  "order",
  "credit_note",
  "dunning",
  "delivery_note",
  "proforma_invoice",
  "receipt",
  "expense_receipt",
  "payment_confirmation",
] as const;

export type DocumentRegistryType = (typeof DOCUMENT_REGISTRY_TYPE_VALUES)[number];

export type DocumentRegistryRow = {
  id: string;
  number: string;
  type: DocumentRegistryType;
  typeLabel: string;
  status: string;
  date: string;
  detailHref: string;
  complianceClassification: string;
  retentionYears: number | null;
};
