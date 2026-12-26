/**
 * Vereinheitlichte Atlas-Finance-Actions: Mahnung, Rechnung, Angebot → E-Mail-Vorbereitung.
 */

import type { AtlasBriefingAction, AtlasFollowUpContext } from "@/lib/ai/atlas-follow-up";
import type { DunningQueueCustomerRow } from "@/lib/ai/dunning-queue-briefing";
import type { OpenItemRow } from "@/lib/finance/open-items-service";
import type { DocumentTaskType } from "@/lib/ai/document-task-types";

export type FinanceOfferActionRow = {
  id: string;
  offerNumber: string;
  customerId: string;
  customerName: string;
  status: string;
  validUntil: string | null;
  totalGrossMinor: number;
  currencyCode: string;
};

export type FinanceOrderActionRow = {
  id: string;
  orderNumber: string;
  /** Kanonisierte Kunden-ID aus `public.finance_customers` — für den Mail-Pfad (orderRowsToFinanceActions). */
  customerId: string;
  /** Unveränderte FK-ID aus `finance.orders.customer_id` (Schema `finance.customers`) — für Deep-Links wie den Lieferschein-Dialog. */
  rawCustomerId: string;
  customerName: string;
  orderDate: string | null;
  totalGrossMinor: number;
  currencyCode: string;
};

const MAX_ACTIONS_PER_DOMAIN = 6;

export function dunningRowsToFinanceActions(rows: DunningQueueCustomerRow[]): AtlasBriefingAction[] {
  return rows.slice(0, MAX_ACTIONS_PER_DOMAIN).map((row) => {
    const followUp: AtlasFollowUpContext = {
      kind: "dunning_create",
      label: `Mahnung Stufe ${row.suggestedNextLevel} für ${row.customerName}`,
      customerName: row.customerName,
      customerId: row.customerId,
      dunningLevel: row.suggestedNextLevel,
    };
    return {
      id: `dunning-${row.customerId}`,
      label: `Mahnung Stufe ${row.suggestedNextLevel} per Mail — ${row.customerName}`,
      followUp,
    };
  });
}

export function invoiceRowsToFinanceActions(rows: OpenItemRow[]): AtlasBriefingAction[] {
  const sorted = [...rows]
    .filter((row) => row.is_overdue && row.open_amount_cents > 0)
    .sort((a, b) => b.days_overdue - a.days_overdue);

  return sorted.slice(0, MAX_ACTIONS_PER_DOMAIN).map((row) => {
    const docNumber = row.invoice_number ?? "Rechnung";
    const followUp: AtlasFollowUpContext = {
      kind: "document_send",
      label: `Zahlungserinnerung für ${docNumber}`,
      customerName: row.customer_name ?? undefined,
      customerId: row.customer_id,
      documentType: "invoice",
      documentId: row.id,
      documentNumber: row.invoice_number ?? undefined,
    };
    return {
      id: `invoice-${row.id}`,
      label: `Zahlungserinnerung per Mail — ${docNumber} (${row.customer_name ?? "Kunde"})`,
      followUp,
    };
  });
}

export function offerRowsToFinanceActions(rows: FinanceOfferActionRow[]): AtlasBriefingAction[] {
  const today = new Date().toISOString().slice(0, 10);
  const sorted = [...rows].sort((a, b) => {
    const aExp = a.validUntil && a.validUntil <= today ? 0 : 1;
    const bExp = b.validUntil && b.validUntil <= today ? 0 : 1;
    if (aExp !== bExp) return aExp - bExp;
    if (a.validUntil && b.validUntil) return a.validUntil.localeCompare(b.validUntil);
    return 0;
  });

  return sorted.slice(0, MAX_ACTIONS_PER_DOMAIN).map((row) => {
    const followUp: AtlasFollowUpContext = {
      kind: "document_send",
      label: `Angebot ${row.offerNumber} versenden`,
      customerName: row.customerName,
      customerId: row.customerId,
      documentType: "offer",
      documentId: row.id,
      documentNumber: row.offerNumber,
    };
    return {
      id: `offer-${row.id}`,
      label: `Angebot per Mail — ${row.offerNumber} (${row.customerName})`,
      followUp,
    };
  });
}

export function orderRowsToFinanceActions(rows: FinanceOrderActionRow[]): AtlasBriefingAction[] {
  return rows.slice(0, MAX_ACTIONS_PER_DOMAIN).map((row) => {
    const followUp: AtlasFollowUpContext = {
      kind: "document_send",
      label: `Auftragsbestätigung ${row.orderNumber} senden`,
      customerName: row.customerName,
      customerId: row.customerId,
      documentType: "order",
      documentId: row.id,
      documentNumber: row.orderNumber,
    };
    return {
      id: `order-${row.id}`,
      label: `Auftragsbestätigung per Mail — ${row.orderNumber} (${row.customerName})`,
      followUp,
    };
  });
}

/** Aus offenen Aufträgen entstehen Lieferscheine (AS1.6): open_dialog-Deep-Link statt Mail-Versand. */
export function deliveryFromOrderRowsToActions(rows: FinanceOrderActionRow[]): AtlasBriefingAction[] {
  return rows.slice(0, MAX_ACTIONS_PER_DOMAIN).map((row) => ({
    id: `delivery-from-order-${row.id}`,
    label: `Lieferschein anlegen — zu Auftrag ${row.orderNumber} (${row.customerName})`,
    followUp: {
      kind: "open_dialog" as const,
      label: `Lieferschein zu Auftrag ${row.orderNumber} anlegen`,
      dialogId: "delivery_note_new" as const,
      // rawCustomerId (FK in finance.orders/finance.customers), NICHT die kanonisierte
      // customerId aus public.finance_customers — sonst landet der Dialog im falschen ID-Raum.
      dialogPrefill: { orderId: row.id, customerId: row.rawCustomerId },
    },
  }));
}

export function followUpDocumentTypeLabel(documentType?: DocumentTaskType): string {
  switch (documentType) {
    case "offer":
      return "Angebot";
    case "invoice":
      return "Rechnung";
    case "order":
      return "Auftrag";
    case "credit_note":
      return "Gutschrift";
    default:
      return "Dokument";
  }
}
