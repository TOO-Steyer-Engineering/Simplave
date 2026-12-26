import { Routes } from "@/lib/routes";

/** Finance-Schema-Dokumenttypen mit Listen-Modal-Unterstützung. */
export const FINANCE_CORE_DOCUMENT_KINDS = [
  "invoice",
  "offer",
  "order",
  "credit_note",
  "dunning",
] as const;

export type FinanceCoreDocumentKind = (typeof FINANCE_CORE_DOCUMENT_KINDS)[number];

export function isFinanceCoreDocumentKind(value: string): value is FinanceCoreDocumentKind {
  return (FINANCE_CORE_DOCUMENT_KINDS as readonly string[]).includes(value);
}

/** Attachment-/Policy-Schlüssel (Storage-Pfad-Segment). */
export function financeCoreDocumentAttachmentType(kind: FinanceCoreDocumentKind): string {
  switch (kind) {
    case "credit_note":
      return "credit_note";
    default:
      return kind;
  }
}

/** Plattform-Primärkontext für verknüpfte core.documents. */
export function financeCoreDocumentPlatformEntityType(
  kind: FinanceCoreDocumentKind,
): "invoice" | "offer" | "order" | null {
  switch (kind) {
    case "offer":
    case "order":
      return kind;
    case "invoice":
      return "invoice";
    default:
      return null;
  }
}

export function financeCoreDocumentFullPageHref(
  kind: FinanceCoreDocumentKind,
  id: string,
): string | null {
  switch (kind) {
    case "invoice":
      return `${Routes.finance.invoicesCore}/${id}`;
    case "offer":
      return `${Routes.finance.offers}/${id}`;
    case "order":
      return `${Routes.finance.orders}/${id}`;
    case "credit_note":
      return `${Routes.finance.creditNotes}/${id}`;
    case "dunning":
      return `${Routes.finance.dunning}/${id}`;
  }
}

export function financeCoreDocumentCreateHref(kind: FinanceCoreDocumentKind): string | null {
  switch (kind) {
    case "invoice":
      return Routes.finance.invoicesCoreNew;
    case "offer":
      return Routes.finance.offersNew;
    case "order":
      return null;
    case "credit_note":
      return `${Routes.finance.creditNotes}/new`;
    case "dunning":
      return Routes.finance.dunningNew;
  }
}

export function financeCoreDocumentRelatedCreateActions(
  kind: FinanceCoreDocumentKind,
  documentId: string,
): Array<{ key: string; href: string }> {
  switch (kind) {
    case "invoice":
      return [
        { key: "creditNote", href: `${Routes.finance.creditNotes}/new` },
        // Mit Rechnung vorausgefüllt; 0 = Zahlungserinnerung, ohne Stufe schlägt die Seite die nächste vor.
        // Öffnet auf der Rechnungsseite die Wahl „als E-Mail oder als Dokument“.
        { key: "paymentReminder", href: `${Routes.finance.invoicesCore}/${documentId}?reminder=1` },
        { key: "dunning", href: `${Routes.finance.dunningNew}?invoice_id=${documentId}` },
      ];
    case "offer":
      return [{ key: "order", href: Routes.finance.ordersNew }];
    case "order":
      return [{ key: "invoice", href: Routes.finance.invoicesCoreNew }];
    default:
      return [];
  }
}

export function financeCoreDocumentPlatformPrefillHref(
  kind: FinanceCoreDocumentKind,
  documentId: string,
): string {
  const entityType = financeCoreDocumentPlatformEntityType(kind);
  if (!entityType) {
    return Routes.documentsPlatform.root;
  }
  const params = new URLSearchParams({
    prefillPrimaryType: entityType,
    prefillPrimaryId: documentId,
  });
  return `${Routes.documentsPlatform.root}?${params.toString()}`;
}
