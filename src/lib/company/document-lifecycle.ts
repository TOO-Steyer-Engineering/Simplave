/**
 * Client-safe document lifecycle types and pure functions.
 * No server-side imports – can be used in both client and server components.
 */

export type DocumentChainType = "quote" | "invoice" | "credit_note" | "order" | "dunning" | "delivery_note" | "hr_contract" | "hr_letter" | "proforma_invoice" | "receipt" | "expense_receipt" | "payment_confirmation";

export type DocumentLifecycleStage =
  | "draft"
  | "sent"
  | "finalized"
  | "paid"
  | "void"
  | "accepted"
  | "rejected"
  | "overdue"
  | "open"
  | "completed"
  | "cancelled"
  | "submitted"
  | "approved"
  | "confirmed";

const SNAPSHOT_REQUIRED_STAGES: DocumentLifecycleStage[] = [
  "sent", "finalized", "paid", "accepted", "approved", "confirmed",
];

export function isSnapshotRequiredForDocumentStatus(
  stage: DocumentLifecycleStage
): boolean {
  return SNAPSHOT_REQUIRED_STAGES.includes(stage);
}
