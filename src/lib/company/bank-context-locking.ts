/**
 * BDLG-01: Zentrale Dokument-Locking-Regeln für Bankkontext.
 *
 * Definiert, welche Status als bank-context-editable und welche als bank-context-frozen gelten.
 * Regel: persisted snapshot > explicit persisted document context > live resolution.
 * Für bank-context-frozen Dokumente muss der persistierte Snapshot maßgeblich sein;
 * Änderungen an bank_account_id, legal_entity_id, location_id sind verboten.
 *
 * Verwendung: Serverseitige Guards vor Persistieren bankrelevanter Änderungen.
 */

/** Dokumenttypen mit bankrelevantem Kontext (Consumer-Namen für Konsistenz). */
export type BankContextDocumentType =
  | "invoice_pdf"
  | "quote_pdf"
  | "credit_note_pdf"
  | "dunning_pdf"
  | "delivery_note_pdf"
  | "proforma_invoice_pdf"
  | "receipt_pdf"
  | "payment_confirmation_pdf"
  | "expense_receipt_pdf";

/** Status-Mapping pro Dokumenttyp. Editable = nur draft/request; Frozen = alle anderen. */
const BANK_CONTEXT_EDITABLE_STATUSES: Record<BankContextDocumentType, readonly string[]> = {
  invoice_pdf: ["draft"],
  quote_pdf: ["draft", "request"],
  credit_note_pdf: ["draft"],
  dunning_pdf: ["draft"],
  delivery_note_pdf: ["draft"],
  proforma_invoice_pdf: ["draft"],
  receipt_pdf: ["draft"],
  payment_confirmation_pdf: ["draft"],
  expense_receipt_pdf: ["draft"],
};

/**
 * Prüft, ob ein Dokument im angegebenen Status seinen effektiven Bankkontext noch live ändern darf.
 * Bei true: bank_account_id, legal_entity_id, location_id dürfen geändert werden.
 * Bei false: Bankkontext ist eingefroren; Änderungen müssen serverseitig blockiert werden.
 */
export function isBankContextEditable(
  documentType: BankContextDocumentType,
  status: string
): boolean {
  const editable = BANK_CONTEXT_EDITABLE_STATUSES[documentType];
  return editable.includes(status);
}

/**
 * Prüft, ob ein Dokument im angegebenen Status bank-context-frozen ist.
 * Bei true: Änderungen an bank_account_id, legal_entity_id, location_id sind verboten;
 * der persistierte Snapshot hat Vorrang vor Live-Neuauflösung.
 */
export function isBankContextFrozen(
  documentType: BankContextDocumentType,
  status: string
): boolean {
  return !isBankContextEditable(documentType, status);
}

/**
 * i18n-Key für Fehlermeldung bei verbotener Änderung.
 * Einheitlich über alle Dokumenttypen.
 */
export const BANK_CONTEXT_FROZEN_ERROR_KEY =
  "company.bankContext.errors.frozenNoEdit" as const;
