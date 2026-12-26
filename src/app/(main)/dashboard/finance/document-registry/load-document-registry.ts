import { createClient } from "@/lib/database/server";
import { classifyDocumentCompliance, getRetentionYears } from "@/lib/permissions/document-action-permissions";
import type { DocumentRegistryRow } from "@/lib/finance/document-registry-types";

type Translator = (key: string) => string;

export async function loadDocumentRegistryEntries(t: Translator): Promise<DocumentRegistryRow[]> {
  const supabase = await createClient();
  const entries: DocumentRegistryRow[] = [];

  const push = (
    row: {
      id: string;
      number: string | null;
      type: DocumentRegistryRow["type"];
      status: string;
      date: string;
      detailHref: string;
    },
  ) => {
    if (!row.number) return;
    const classification = classifyDocumentCompliance(row.type);
    entries.push({
      id: row.id,
      number: row.number,
      type: row.type,
      typeLabel: t(`documentRegistry.types.${typeToI18nKey(row.type)}`),
      status: row.status,
      date: row.date,
      detailHref: row.detailHref,
      complianceClassification: classification,
      retentionYears: getRetentionYears(classification),
    });
  };

  const { data: offers } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, offer_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  (offers ?? []).forEach((r) =>
    push({
      id: r.id,
      number: r.offer_number,
      type: "offer",
      status: r.status,
      date: r.created_at,
      detailHref: `/dashboard/finance/finance-core-offers/${r.id}`,
    }),
  );

  const { data: invoices } = await supabase
    .from("finance_invoices")
    .select("id, invoice_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  (invoices ?? []).forEach((r) =>
    push({
      id: r.id,
      number: r.invoice_number,
      type: "invoice",
      status: r.status,
      date: r.created_at,
      detailHref: `/dashboard/finance/invoices/${r.id}`,
    }),
  );

  const { data: orders } = await supabase
    .schema("finance")
    .from("orders")
    .select("id, order_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  (orders ?? []).forEach((r) =>
    push({
      id: r.id,
      number: r.order_number,
      type: "order",
      status: r.status,
      date: r.created_at,
      detailHref: `/dashboard/finance/finance-core-orders/${r.id}`,
    }),
  );

  const { data: creditNotes } = await supabase
    .schema("finance")
    .from("credit_notes")
    .select("id, credit_note_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  (creditNotes ?? []).forEach((r) =>
    push({
      id: r.id,
      number: r.credit_note_number,
      type: "credit_note",
      status: r.status,
      date: r.created_at,
      detailHref: `/dashboard/finance/finance-core-credit-notes/${r.id}`,
    }),
  );

  const { data: dunnings } = await supabase
    .schema("finance")
    .from("dunning_notices")
    .select("id, dunning_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  (dunnings ?? []).forEach((r) =>
    push({
      id: r.id,
      number: r.dunning_number,
      type: "dunning",
      status: r.status,
      date: r.created_at,
      detailHref: `/dashboard/finance/finance-core-dunning/${r.id}`,
    }),
  );

  const { data: deliveryNotes } = await supabase
    .schema("finance")
    .from("delivery_notes")
    .select("id, delivery_note_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  (deliveryNotes ?? []).forEach((r) =>
    push({
      id: r.id,
      number: r.delivery_note_number,
      type: "delivery_note",
      status: r.status,
      date: r.created_at,
      detailHref: `/dashboard/finance/finance-core-delivery-notes/${r.id}`,
    }),
  );

  const { data: proformaInvoices } = await supabase
    .schema("finance")
    .from("proforma_invoices")
    .select("id, proforma_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  (proformaInvoices ?? []).forEach((r) =>
    push({
      id: r.id,
      number: r.proforma_number,
      type: "proforma_invoice",
      status: r.status,
      date: r.created_at,
      detailHref: `/dashboard/finance/finance-core-proforma-invoices/${r.id}`,
    }),
  );

  const { data: receipts } = await supabase
    .schema("finance")
    .from("receipts")
    .select("id, receipt_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  (receipts ?? []).forEach((r) =>
    push({
      id: r.id,
      number: r.receipt_number,
      type: "receipt",
      status: r.status,
      date: r.created_at,
      detailHref: `/dashboard/finance/finance-core-receipts/${r.id}`,
    }),
  );

  const { data: expenseReceipts } = await supabase
    .schema("finance")
    .from("expense_receipts")
    .select("id, expense_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  (expenseReceipts ?? []).forEach((r) =>
    push({
      id: r.id,
      number: r.expense_number,
      type: "expense_receipt",
      status: r.status,
      date: r.created_at,
      detailHref: `/dashboard/finance/finance-core-expense-receipts/${r.id}`,
    }),
  );

  const { data: paymentConfirmations } = await supabase
    .schema("finance")
    .from("payment_confirmations")
    .select("id, confirmation_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  (paymentConfirmations ?? []).forEach((r) =>
    push({
      id: r.id,
      number: r.confirmation_number,
      type: "payment_confirmation",
      status: r.status,
      date: r.created_at,
      detailHref: `/dashboard/finance/finance-core-payment-confirmations/${r.id}`,
    }),
  );

  entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return entries;
}

function typeToI18nKey(type: DocumentRegistryRow["type"]): string {
  const map: Record<DocumentRegistryRow["type"], string> = {
    offer: "offer",
    invoice: "invoice",
    order: "order",
    credit_note: "creditNote",
    dunning: "dunning",
    delivery_note: "deliveryNote",
    proforma_invoice: "proformaInvoice",
    receipt: "receipt",
    expense_receipt: "expenseReceipt",
    payment_confirmation: "paymentConfirmation",
  };
  return map[type];
}
