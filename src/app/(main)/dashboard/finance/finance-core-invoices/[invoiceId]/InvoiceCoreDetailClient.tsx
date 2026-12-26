"use client";

import {
  addFinanceInvoiceLineItemAction,
  deleteFinanceInvoiceLineItemAction,
  reorderLineItemsAction,
  updateFinanceInvoiceLineItemAction,
} from "@/app/(main)/dashboard/finance/_actions/finance-core-line-items";
import { CoreInvoicePaymentsSection } from "@/components/finance/CoreInvoicePaymentsSection";
import { FinanceCoreLineItemsEditor } from "@/components/finance/FinanceCoreLineItemsEditor";
import { FinanceDocumentSubjectField } from "@/components/finance/FinanceDocumentSubjectField";
import { FinanceDocumentTextField } from "@/components/finance/FinanceDocumentTextField";
import type { CoreInvoicePayments } from "@/lib/finance/core-invoice-payments.server";
import type { DocumentTextTemplate } from "@/lib/finance/document-texts.server";
import { invoiceLinesAreEditable, isFinanceLineType } from "@/lib/finance/finance-line-item-totals";
import { regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";

export type InvoiceCoreItem = {
  id: string;
  position: number;
  description: string;
  details: string | null;
  line_type: string | null;
  quantity: number;
  unit: string | null;
  unit_price_minor: number;
  total_net_minor: number;
  tax_rate_id: string | null;
  tax_rate_bps: number;
};

/** Inhalt der Rechnungsseite: Betreff (Entwurf), Texte, Positionen, Zahlungen. */
export function InvoiceCoreDetailClient({
  invoice,
  items,
  texts,
  textTemplates,
  payments,
  canWrite,
  regionalSettings,
}: {
  invoice: { id: string; status: string; subject: string | null; currency_code: string; total_net_minor: number };
  items: InvoiceCoreItem[];
  texts: { intro: string | null; closing: string | null };
  textTemplates: DocumentTextTemplate[];
  payments: CoreInvoicePayments;
  canWrite: boolean;
  regionalSettings: EffectiveRegionalSettings;
}) {
  const fmt = regionalFormatters(regionalSettings);
  const editable = canWrite && invoiceLinesAreEditable(invoice.status);

  return (
    <>
      {editable ? (
        <FinanceDocumentSubjectField kind="invoice" id={invoice.id} initialSubject={invoice.subject} canWrite={canWrite} />
      ) : null}

      <FinanceDocumentTextField
        kind="invoice"
        documentId={invoice.id}
        part="intro"
        value={texts.intro}
        templates={textTemplates.filter((tpl) => tpl.part === "intro")}
        canEdit={editable}
      />

      <FinanceCoreLineItemsEditor
        items={items.map((item) => ({
          id: item.id,
          position: item.position,
          description: item.description,
          details: item.details,
          lineType: isFinanceLineType(item.line_type) ? item.line_type : "item",
          quantity: item.quantity,
          unit: item.unit,
          unitPriceMinor: item.unit_price_minor,
          netMinor: item.total_net_minor,
          taxRateId: item.tax_rate_id,
          taxRateBps: item.tax_rate_bps,
        }))}
        taxRef={{ kind: "invoice", id: invoice.id }}
        withDetails
        currencyCode={invoice.currency_code}
        headerNetMinor={invoice.total_net_minor}
        canEdit={editable}
        regionalSettings={regionalSettings}
        onAdd={(input) => addFinanceInvoiceLineItemAction(invoice.id, input)}
        onUpdate={(itemId, input) => updateFinanceInvoiceLineItemAction(invoice.id, itemId, input)}
        onDelete={(itemId) => deleteFinanceInvoiceLineItemAction(invoice.id, itemId)}
        onReorder={(ids) => reorderLineItemsAction("invoice", invoice.id, ids)}
      />

      <FinanceDocumentTextField
        kind="invoice"
        documentId={invoice.id}
        part="closing"
        value={texts.closing}
        templates={textTemplates.filter((tpl) => tpl.part === "closing")}
        canEdit={editable}
      />

      {invoice.status !== "draft" ? (
        <CoreInvoicePaymentsSection
          payments={payments}
          canWrite={canWrite}
          money={(minor) => fmt.currency(minor, invoice.currency_code)}
          date={(iso) => fmt.date(iso)}
        />
      ) : null}
    </>
  );
}
