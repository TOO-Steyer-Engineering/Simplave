"use client";

import { OrderCustomerReferenceField } from "@/components/finance/OrderCustomerReferenceField";
import { useI18n } from "@/i18n/I18nProvider";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { DocumentMetaSummary } from "@/components/company/DocumentMetaSummary";
import { DocumentStatusConsequences } from "@/components/company/DocumentStatusConsequences";
import { DocumentAuditTimeline, buildTimelineEvents } from "@/components/company/DocumentAuditTimeline";
import { FinanceDocumentSubjectField } from "@/components/finance/FinanceDocumentSubjectField";
import { FinanceCoreLineItemsEditor } from "@/components/finance/FinanceCoreLineItemsEditor";
import { FinanceDocumentTextField } from "@/components/finance/FinanceDocumentTextField";
import type { DocumentTextTemplate } from "@/lib/finance/document-texts.server";
import { isFinanceLineType } from "@/lib/finance/finance-line-item-totals";
import {
  addOrderLineItemAction,
  deleteOrderLineItemAction,
  reorderLineItemsAction,
  updateOrderLineItemAction,
} from "@/app/(main)/dashboard/finance/_actions/finance-core-line-items";
import { orderLinesAreEditable } from "@/lib/finance/finance-line-item-totals";
import type { EffectiveRegionalSettings } from "@/lib/regional";
import type { DocumentLifecycleStage } from "@/lib/company/document-lifecycle";

export type OrderRow = {
  id: string;
  order_number: string;
  status: string;
  order_date: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  offer_id: string | null;
  notes_internal: string | null;
  legal_entity_id: string | null;
  company_snapshot: unknown;
  created_at: string;
  customers: { id: string; name: string } | null;
  subject: string | null;
  customer_order_number?: string | null;
  customer_order_date?: string | null;
};

type OrderItemRow = {
  id: string;
  tax_rate_id?: string | null;
  tax_rate_bps?: number | null;
  description: string;
  details?: string | null;
  line_type?: string | null;
  quantity: number;
  unit: string | null;
  unit_price_minor: number;
  position: number;
  total_net_minor: number;
};

type Props = {
  order: OrderRow;
  canWrite: boolean;
  canManage?: boolean;
  regionalSettings: EffectiveRegionalSettings;
  items: OrderItemRow[];
  /** Einleitung und Schlusstext (null = Standardvorlage). */
  texts?: { intro: string | null; closing: string | null };
  textTemplates?: DocumentTextTemplate[];
};


export function OrderDetailClient({
  order,
  canWrite,
  regionalSettings,
  items,
  texts = { intro: null, closing: null },
  textTemplates = [],
}: Props) {
  const fmt = useRegionalFormatters();
  const editable = canWrite && orderLinesAreEditable(order.status);

  return (
    <>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <FinanceDocumentSubjectField kind="order" id={order.id} initialSubject={order.subject} canWrite={canWrite} />
        <OrderCustomerReferenceField
          orderId={order.id}
          initialNumber={order.customer_order_number ?? null}
          initialDate={order.customer_order_date ?? null}
          canWrite={canWrite}
          formatDate={(iso) => fmt.date(iso)}
        />
      </div>
      {order.notes_internal ? (
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-3 text-sm text-[var(--shell-text-secondary)]">
          {order.notes_internal}
        </div>
      ) : null}

      <FinanceDocumentTextField
        kind="order"
        documentId={order.id}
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
          details: item.details ?? null,
          lineType: isFinanceLineType(item.line_type) ? item.line_type : "item",
          quantity: item.quantity,
          unit: item.unit,
          unitPriceMinor: item.unit_price_minor,
          netMinor: item.total_net_minor,
          taxRateId: item.tax_rate_id ?? null,
          taxRateBps: item.tax_rate_bps ?? 0,
        }))}
        taxRef={{ kind: "order", id: order.id }}
        withDetails
        currencyCode={order.currency_code}
        headerNetMinor={order.total_net_minor}
        canEdit={editable}
        regionalSettings={regionalSettings}
        onAdd={(input) => addOrderLineItemAction(order.id, input)}
        onUpdate={(itemId, input) => updateOrderLineItemAction(order.id, itemId, input)}
        onDelete={(itemId) => deleteOrderLineItemAction(order.id, itemId)}
        onReorder={(ids) => reorderLineItemsAction("order", order.id, ids)}
      />

      <FinanceDocumentTextField
        kind="order"
        documentId={order.id}
        part="closing"
        value={texts.closing}
        templates={textTemplates.filter((tpl) => tpl.part === "closing")}
        canEdit={editable}
      />
    </>
  );
}

/** Zugeklappter Teil „Verlauf und Details“ der AB-Seite. */
export function OrderDetailHistory({
  order,
}: {
  order: Pick<OrderRow, "status" | "created_at" | "company_snapshot">;
}) {
  const { t } = useI18n();
  const timelineEvents = buildTimelineEvents({
    createdAt: order.created_at,
    status: order.status,
    sentAt: null,
    snapshotPresent: !!order.company_snapshot,
    revisionNumber: 1,
    parentDocumentId: null,
    legalEntityName: null,
  });
  return (
    <>
      <DocumentMetaSummary
        documentType="order"
        status={order.status}
        legalEntityName={null}
        legalEntitySource="none"
        snapshotPresent={!!order.company_snapshot}
      />
      <DocumentStatusConsequences
        documentType="order"
        currentStatus={order.status as DocumentLifecycleStage}
        targetStatus={order.status as DocumentLifecycleStage}
      />
      <section>
        <h2 className="mb-3 text-sm font-semibold">{t("company.timeline.title")}</h2>
        <DocumentAuditTimeline events={timelineEvents} />
      </section>
    </>
  );
}
