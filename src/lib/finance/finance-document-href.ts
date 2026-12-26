import { Routes } from "@/lib/routes";
import {
  financeCoreDocumentFullPageHref,
  type FinanceCoreDocumentKind,
} from "@/lib/finance/finance-core-document-kind";

export type FinanceDocumentHrefKind = FinanceCoreDocumentKind | "delivery_note";

/** Kanonische Detail-URL — nie die Listen-Übersicht. */
export function financeDocumentHref(kind: FinanceDocumentHrefKind, id: string): string {
  const safeId = encodeURIComponent(id);
  switch (kind) {
    case "invoice":
      return Routes.finance.invoice(id);
    case "delivery_note":
      return `${Routes.finance.deliveryNotes}/${safeId}`;
    default:
      return financeCoreDocumentFullPageHref(kind, id) ?? `/${safeId}`;
  }
}
