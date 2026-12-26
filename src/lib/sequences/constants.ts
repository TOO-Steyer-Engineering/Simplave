/** Document / entity types stored in core.number_sequences.type (must match DB CHECK). */

export const FINANCE_SEQUENCE_TYPES = [
  "offer",
  "order",
  "invoice",
  "dunning",
  "credit_note",
  "delivery_note",
  "proforma_invoice",
  "receipt",
  "expense_receipt",
  "payment_confirmation",
  "purchase_order",
  "customer",
  "vendor",
  "contact",
] as const;

export const HR_SEQUENCE_TYPES = ["employee"] as const;

export const PROJECT_SEQUENCE_TYPES = ["project"] as const;

export const INVENTORY_SEQUENCE_TYPES = ["article"] as const;

export type FinanceSequenceType = (typeof FINANCE_SEQUENCE_TYPES)[number];
export type HrSequenceType = (typeof HR_SEQUENCE_TYPES)[number];
export type ProjectSequenceType = (typeof PROJECT_SEQUENCE_TYPES)[number];

export type SequenceSettingsModule = "finance" | "hr" | "projects";

export function sequenceTypesForModule(mod: SequenceSettingsModule): readonly string[] {
  switch (mod) {
    case "finance":
      return FINANCE_SEQUENCE_TYPES;
    case "hr":
      return HR_SEQUENCE_TYPES;
    case "projects":
      return PROJECT_SEQUENCE_TYPES;
    default:
      return [];
  }
}

export function isTypeAllowedForModule(
  mod: SequenceSettingsModule,
  type: string
): boolean {
  return sequenceTypesForModule(mod).includes(type);
}

export function isFinanceSequenceType(type: string): type is FinanceSequenceType {
  return (FINANCE_SEQUENCE_TYPES as readonly string[]).includes(type);
}
