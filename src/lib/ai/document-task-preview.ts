import type {
  DocumentPreviewLine,
  DocumentPreviewVm,
  DocumentTaskSlots,
  DocumentTaskType,
  LineItemSlot,
  ResolvedEntities,
} from "./document-task-types";
import { DOCUMENT_TASK_TYPE_LABELS } from "./document-task-types";

export function computeLineTotals(item: LineItemSlot): DocumentPreviewLine {
  const lineNet = Math.round(item.quantity * item.unit_price_net * 100) / 100;
  const lineTax = Math.round((lineNet * item.tax_rate_bps) / 10000 * 100) / 100;
  const lineGross = Math.round((lineNet + lineTax) * 100) / 100;
  return {
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    unitPriceNet: item.unit_price_net,
    taxRateBps: item.tax_rate_bps,
    lineNet,
    lineTax,
    lineGross,
  };
}

export function buildDocumentPreview(input: {
  taskType: DocumentTaskType;
  slots: DocumentTaskSlots;
  resolved: ResolvedEntities;
}): DocumentPreviewVm {
  const lines = (input.slots.line_items ?? []).map(computeLineTotals);
  const totalNet = Math.round(lines.reduce((s, l) => s + l.lineNet, 0) * 100) / 100;
  const totalTax = Math.round(lines.reduce((s, l) => s + l.lineTax, 0) * 100) / 100;
  const totalGross = Math.round((totalNet + totalTax) * 100) / 100;

  return {
    taskType: input.taskType,
    customerName:
      input.resolved.customer_name ??
      input.slots.customer_name ??
      "—",
    currencyCode: input.slots.currency_code ?? "EUR",
    validUntil: input.slots.valid_until,
    issueDate: input.slots.issue_date,
    dueDate: input.slots.due_date,
    reason: input.slots.reason,
    notesInternal: input.slots.notes_internal,
    linkedOfferNumber: input.resolved.offer_number ?? input.slots.offer_number,
    linkedOrderNumber: input.resolved.order_number ?? input.slots.order_number,
    linkedInvoiceNumber: input.resolved.invoice_number ?? input.slots.invoice_number,
    lines,
    totalNet,
    totalTax,
    totalGross,
  };
}

export function formatPreviewSummary(preview: DocumentPreviewVm): string {
  const typeLabel = DOCUMENT_TASK_TYPE_LABELS[preview.taskType];
  const lines = preview.lines
    .map(
      (l) =>
        `• ${l.description}: ${l.quantity}${l.unit ? ` ${l.unit}` : ""} × ${l.unitPriceNet.toFixed(2)} € netto`
    )
    .join("\n");

  const parts = [
    `**${typeLabel} — Vorschau**`,
    `Kunde: ${preview.customerName}`,
    preview.validUntil ? `Gültig bis: ${preview.validUntil}` : null,
    preview.issueDate ? `Rechnungsdatum: ${preview.issueDate}` : null,
    preview.dueDate ? `Fällig am: ${preview.dueDate}` : null,
    preview.reason ? `Grund: ${preview.reason}` : null,
    preview.linkedOfferNumber ? `Angebot: ${preview.linkedOfferNumber}` : null,
    preview.linkedOrderNumber ? `Auftrag: ${preview.linkedOrderNumber}` : null,
    preview.linkedInvoiceNumber ? `Rechnung: ${preview.linkedInvoiceNumber}` : null,
    lines ? `\nPositionen:\n${lines}` : null,
    `\nSumme netto: ${preview.totalNet.toFixed(2)} €`,
    `MwSt.: ${preview.totalTax.toFixed(2)} €`,
    `Summe brutto: ${preview.totalGross.toFixed(2)} €`,
    "\nSoll ich das Dokument als Entwurf anlegen? (Ja / Abbrechen)",
  ].filter(Boolean);

  return parts.join("\n");
}

export function documentEntityHref(taskType: DocumentTaskType, entityId: string): string {
  switch (taskType) {
    case "offer":
      return `/dashboard/finance/finance-core-offers/${entityId}`;
    case "order":
      return `/dashboard/finance/finance-core-orders/${entityId}`;
    case "invoice":
      return `/dashboard/finance/finance-core-invoices?highlight=${entityId}`;
    case "credit_note":
      return `/dashboard/finance/finance-core-credit-notes/${entityId}`;
    default:
      return "/dashboard/finance";
  }
}

export function documentEntityType(taskType: DocumentTaskType): string {
  switch (taskType) {
    case "offer":
      return "finance.offer";
    case "order":
      return "finance.order";
    case "invoice":
      return "finance.invoice";
    case "credit_note":
      return "finance.credit_note";
    default:
      return "finance.document";
  }
}
