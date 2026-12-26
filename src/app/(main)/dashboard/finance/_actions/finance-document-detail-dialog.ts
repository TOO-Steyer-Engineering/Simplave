"use server";

import { loadCoreInvoicePayments, type CoreInvoicePayments } from "@/lib/finance/core-invoice-payments.server";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { fetchDocumentAttachments } from "@/lib/documents/attachment-storage";
import { getAllowedActionsForStatus } from "@/lib/documents/attachment-policy";
import { getAttachmentRuleSet } from "@/lib/documents/attachment-category-rules";
import {
  fetchLinkedDocumentsForEntity,
  resolveLinkedReadSectionState,
  type LinkedDocumentListRow,
} from "@/lib/documents/linked-documents-query";
import type { AttachmentViewModel } from "@/lib/documents/attachment-types";
import type { AttachmentActionKind } from "@/lib/documents/attachment-action-types";
import {
  financeCoreDocumentAttachmentType,
  financeCoreDocumentCreateHref,
  financeCoreDocumentFullPageHref,
  financeCoreDocumentPlatformEntityType,
  financeCoreDocumentPlatformPrefillHref,
  financeCoreDocumentRelatedCreateActions,
  type FinanceCoreDocumentKind,
} from "@/lib/finance/finance-core-document-kind";
import {
  listPaymentsForCanonicalInvoice,
  resolveCanonicalInvoiceByNumber,
  type FinancePaymentRow,
} from "@/lib/finance/finance-payment-write";
import { Routes } from "@/lib/routes";

export type FinanceDocumentDetailField = {
  labelKey: string;
  value: string;
};

export type FinanceDocumentDialogLineItem = {
  id: string;
  position: number;
  description: string;
  quantity: number;
  unit: string | null;
  unitPriceMinor: number;
  netMinor: number;
  taxRateId?: string | null;
  taxRateBps?: number | null;
};

export type FinanceDocumentInvoicePaymentsPayload = {
  canonicalInvoiceId: string | null;
  invoice: {
    id: string;
    status: string;
    total_cents: number | null;
    total: number | null;
    currency_code: string;
  } | null;
  payments: FinancePaymentRow[];
};

export type FinanceDocumentDetailDialogPayload = {
  kind: FinanceCoreDocumentKind;
  documentId: string;
  documentNumber: string;
  status: string;
  customerName: string | null;
  currencyCode: string;
  fields: FinanceDocumentDetailField[];
  attachments: AttachmentViewModel[];
  attachmentDocumentType: string;
  allowedAttachmentActions: AttachmentActionKind[];
  allowedCategories: string[];
  linkedDocumentsAccess: "list" | "empty" | "no_permission" | "invalid_anchor";
  linkedDocuments: LinkedDocumentListRow[];
  platformPrefillHref: string;
  fullPageHref: string | null;
  createHref: string | null;
  relatedCreateActions: Array<{ key: string; href: string }>;
  canWrite: boolean;
  invoicePayments: FinanceDocumentInvoicePaymentsPayload | null;
  /** Zahlungen der Rechnung (Finanzkern + Altmodell gleicher Nummer). */
  corePayments?: CoreInvoicePayments | null;
  lineItems: FinanceDocumentDialogLineItem[];
  headerNetMinor: number;
};

type LoadResult =
  | { ok: true; data: FinanceDocumentDetailDialogPayload }
  | { ok: false; error: string };

type BaseDoc = {
  id: string;
  tenant_id: string;
  status: string;
  currency_code?: string;
  customers?: { name: string } | { name: string }[] | null;
};

function customerNameFromRow(row: BaseDoc): string | null {
  const c = row.customers;
  if (!c) return null;
  if (Array.isArray(c)) return c[0]?.name ?? null;
  return c.name ?? null;
}

async function loadFinanceCoreLineItems(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table: "invoice_items" | "offer_items" | "order_items",
  fk: "invoice_id" | "offer_id" | "order_id",
  documentId: string,
): Promise<FinanceDocumentDialogLineItem[]> {
  const { data } = await supabase
    .schema("finance")
    .from(table)
    .select("id, title, description, quantity, unit, unit_price_minor, position, total_net_minor, tax_rate_id, tax_rate_bps")
    .eq(fk, documentId)
    .order("position");
  return (data ?? []).map((row) => ({
    id: row.id as string,
    position: Number(row.position ?? 0),
    description: String((row.title as string | null) || (row.description as string | null) || "").trim(),
    quantity: Number(row.quantity ?? 0),
    unit: (row.unit as string | null) ?? null,
    unitPriceMinor: Number(row.unit_price_minor ?? 0),
    netMinor: Number(row.total_net_minor ?? 0),
    taxRateId: (row.tax_rate_id as string | null) ?? null,
    taxRateBps: Number(row.tax_rate_bps ?? 0),
  }));
}

async function loadLinkedSection(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  kind: FinanceCoreDocumentKind,
  documentId: string,
) {
  const entityType = financeCoreDocumentPlatformEntityType(kind);
  const hubPrefillHref = financeCoreDocumentPlatformPrefillHref(kind, documentId);
  if (!entityType) {
    return resolveLinkedReadSectionState({ ok: true, rows: [] }, hubPrefillHref);
  }
  const linkedFetch = await fetchLinkedDocumentsForEntity(supabase, tenantId, entityType, documentId);
  return resolveLinkedReadSectionState(linkedFetch, hubPrefillHref);
}

async function buildAttachmentSection(
  tenantId: string,
  attachmentType: string,
  documentId: string,
  status: string,
) {
  const attachments = await fetchDocumentAttachments(attachmentType, documentId, [], tenantId);
  const ruleSet = getAttachmentRuleSet(attachmentType);
  return {
    attachments,
    allowedAttachmentActions: getAllowedActionsForStatus(attachmentType, status),
    allowedCategories: ruleSet.allowedCategories,
  };
}

export async function loadFinanceDocumentDetailDialog(
  kind: FinanceCoreDocumentKind,
  documentId: string,
): Promise<LoadResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "access_denied" };

  try {
    await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  } catch {
    return { ok: false, error: "access_denied" };
  }

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const attachmentType = financeCoreDocumentAttachmentType(kind);

  switch (kind) {
    case "invoice": {
      const { data: inv, error } = await supabase
        .schema("finance")
        .from("invoices")
        .select(
          "id, tenant_id, invoice_number, status, invoice_date, due_date, currency_code, total_net_minor, total_tax_minor, total_gross_minor, sent_at, customers(name)",
        )
        .eq("id", documentId)
        .maybeSingle();
      if (error || !inv) return { ok: false, error: "not_found" };

      const attachmentSection = await buildAttachmentSection(
        inv.tenant_id,
        attachmentType,
        inv.id,
        inv.status,
      );
      const linked = await loadLinkedSection(supabase, inv.tenant_id, kind, inv.id);

      const canonicalInvoice = await resolveCanonicalInvoiceByNumber(
        supabase,
        inv.tenant_id,
        inv.invoice_number,
      );
      const payments = canonicalInvoice
        ? await listPaymentsForCanonicalInvoice(supabase, canonicalInvoice.id)
        : [];
      const corePayments = await loadCoreInvoicePayments(supabase, {
        id: inv.id,
        tenant_id: inv.tenant_id,
        invoice_number: inv.invoice_number,
        status: inv.status,
        total_gross_minor: Number(inv.total_gross_minor ?? 0),
        currency_code: inv.currency_code,
      });
      const lineItems = await loadFinanceCoreLineItems(supabase, "invoice_items", "invoice_id", inv.id);

      return {
        ok: true,
        data: {
          kind,
          documentId: inv.id,
          documentNumber: inv.invoice_number,
          status: inv.status,
          customerName: customerNameFromRow(inv as BaseDoc),
          currencyCode: inv.currency_code,
          fields: [
            { labelKey: "financeInvoices.invoiceDate", value: inv.invoice_date },
            { labelKey: "finance.dueDate", value: inv.due_date ?? "—" },
            { labelKey: "finance.net", value: String(inv.total_net_minor) },
            { labelKey: "finance.tax", value: String(inv.total_tax_minor) },
            { labelKey: "finance.gross", value: String(inv.total_gross_minor) },
            { labelKey: "finance.sent", value: inv.sent_at ?? "—" },
          ],
          ...attachmentSection,
          attachmentDocumentType: attachmentType,
          linkedDocumentsAccess: linked.access,
          linkedDocuments: linked.rows,
          platformPrefillHref: financeCoreDocumentPlatformPrefillHref(kind, inv.id),
          fullPageHref: financeCoreDocumentFullPageHref(kind, inv.id),
          createHref: financeCoreDocumentCreateHref(kind),
          relatedCreateActions: financeCoreDocumentRelatedCreateActions(kind, inv.id),
          canWrite,
          invoicePayments: {
            canonicalInvoiceId: canonicalInvoice?.id ?? null,
            invoice: canonicalInvoice,
            payments,
          },
          corePayments,
          lineItems,
          headerNetMinor: Number(inv.total_net_minor ?? 0),
        },
      };
    }
    case "offer": {
      const { data: offer, error } = await supabase
        .schema("finance")
        .from("offers")
        .select(
          "id, tenant_id, offer_number, status, currency_code, total_net_minor, total_gross_minor, valid_until, revision, sent_at, created_at, customers(name)",
        )
        .eq("id", documentId)
        .maybeSingle();
      if (error || !offer) return { ok: false, error: "not_found" };

      const attachmentSection = await buildAttachmentSection(
        offer.tenant_id,
        attachmentType,
        offer.id,
        offer.status,
      );
      const linked = await loadLinkedSection(supabase, offer.tenant_id, kind, offer.id);
      const lineItems = await loadFinanceCoreLineItems(supabase, "offer_items", "offer_id", offer.id);

      return {
        ok: true,
        data: {
          kind,
          documentId: offer.id,
          documentNumber: offer.offer_number,
          status: offer.status,
          customerName: customerNameFromRow(offer as BaseDoc),
          currencyCode: offer.currency_code,
          fields: [
            { labelKey: "finance.net", value: String(offer.total_net_minor) },
            { labelKey: "finance.gross", value: String(offer.total_gross_minor) },
            { labelKey: "finance.validUntil", value: offer.valid_until ?? "—" },
            { labelKey: "finance.revision", value: String(offer.revision) },
            { labelKey: "finance.sent", value: offer.sent_at ?? "—" },
            { labelKey: "common.created", value: offer.created_at },
          ],
          ...attachmentSection,
          attachmentDocumentType: attachmentType,
          linkedDocumentsAccess: linked.access,
          linkedDocuments: linked.rows,
          platformPrefillHref: financeCoreDocumentPlatformPrefillHref(kind, offer.id),
          fullPageHref: financeCoreDocumentFullPageHref(kind, offer.id),
          createHref: financeCoreDocumentCreateHref(kind),
          relatedCreateActions: financeCoreDocumentRelatedCreateActions(kind, offer.id),
          canWrite,
          invoicePayments: null,
          lineItems,
          headerNetMinor: Number(offer.total_net_minor ?? 0),
        },
      };
    }
    case "order": {
      const { data: order, error } = await supabase
        .schema("finance")
        .from("orders")
        .select(
          "id, tenant_id, order_number, status, order_date, currency_code, total_net_minor, total_gross_minor, offer_id, created_at, customers(name)",
        )
        .eq("id", documentId)
        .maybeSingle();
      if (error || !order) return { ok: false, error: "not_found" };

      const attachmentSection = await buildAttachmentSection(
        order.tenant_id,
        attachmentType,
        order.id,
        order.status,
      );
      const linked = await loadLinkedSection(supabase, order.tenant_id, kind, order.id);

      return {
        ok: true,
        data: {
          kind,
          documentId: order.id,
          documentNumber: order.order_number,
          status: order.status,
          customerName: customerNameFromRow(order as BaseDoc),
          currencyCode: order.currency_code,
          fields: [
            { labelKey: "financeOrders.orderDate", value: order.order_date },
            { labelKey: "finance.net", value: String(order.total_net_minor) },
            { labelKey: "finance.gross", value: String(order.total_gross_minor) },
            { labelKey: "common.created", value: order.created_at },
          ],
          ...attachmentSection,
          attachmentDocumentType: attachmentType,
          linkedDocumentsAccess: linked.access,
          linkedDocuments: linked.rows,
          platformPrefillHref: financeCoreDocumentPlatformPrefillHref(kind, order.id),
          fullPageHref: financeCoreDocumentFullPageHref(kind, order.id),
          createHref: financeCoreDocumentCreateHref(kind),
          relatedCreateActions: financeCoreDocumentRelatedCreateActions(kind, order.id),
          canWrite,
          invoicePayments: null,
          lineItems: await loadFinanceCoreLineItems(supabase, "order_items", "order_id", order.id),
          headerNetMinor: Number(order.total_net_minor ?? 0),
        },
      };
    }
    case "credit_note": {
      const { data: cn, error } = await supabase
        .schema("finance")
        .from("credit_notes")
        .select(
          "id, tenant_id, credit_note_number, status, issue_date, currency_code, total_net_minor, total_gross_minor, reason, customers(name)",
        )
        .eq("id", documentId)
        .maybeSingle();
      if (error || !cn) return { ok: false, error: "not_found" };

      const attachmentSection = await buildAttachmentSection(
        cn.tenant_id,
        attachmentType,
        cn.id,
        cn.status,
      );
      const linked = await loadLinkedSection(supabase, cn.tenant_id, kind, cn.id);

      return {
        ok: true,
        data: {
          kind,
          documentId: cn.id,
          documentNumber: cn.credit_note_number,
          status: cn.status,
          customerName: customerNameFromRow(cn as BaseDoc),
          currencyCode: cn.currency_code,
          fields: [
            { labelKey: "financeCreditNotes.issueDate", value: cn.issue_date },
            { labelKey: "finance.net", value: String(cn.total_net_minor) },
            { labelKey: "finance.gross", value: String(cn.total_gross_minor) },
            { labelKey: "financeCreditNotes.reason", value: cn.reason ?? "—" },
          ],
          ...attachmentSection,
          attachmentDocumentType: attachmentType,
          linkedDocumentsAccess: linked.access,
          linkedDocuments: linked.rows,
          platformPrefillHref: financeCoreDocumentPlatformPrefillHref(kind, cn.id),
          fullPageHref: financeCoreDocumentFullPageHref(kind, cn.id),
          createHref: financeCoreDocumentCreateHref(kind),
          relatedCreateActions: financeCoreDocumentRelatedCreateActions(kind, cn.id),
          canWrite,
          invoicePayments: null,
          lineItems: [],
          headerNetMinor: Number(cn.total_net_minor ?? 0),
        },
      };
    }
    case "dunning": {
      const { data: dunning, error } = await supabase
        .schema("finance")
        .from("dunning_notices")
        .select("id, tenant_id, dunning_number, status, dunning_level, due_date, issue_date")
        .eq("id", documentId)
        .maybeSingle();
      if (error || !dunning) return { ok: false, error: "not_found" };

      const attachmentSection = await buildAttachmentSection(
        dunning.tenant_id,
        attachmentType,
        dunning.id,
        dunning.status,
      );
      const linked = await loadLinkedSection(supabase, dunning.tenant_id, kind, dunning.id);

      return {
        ok: true,
        data: {
          kind,
          documentId: dunning.id,
          documentNumber: dunning.dunning_number,
          status: dunning.status,
          customerName: null,
          currencyCode: "EUR",
          fields: [
            { labelKey: "financeDunning.level", value: String(dunning.dunning_level) },
            { labelKey: "financeDunning.dueDate", value: dunning.due_date },
            { labelKey: "financeDunning.issueDate", value: dunning.issue_date },
          ],
          ...attachmentSection,
          attachmentDocumentType: attachmentType,
          linkedDocumentsAccess: linked.access,
          linkedDocuments: linked.rows,
          platformPrefillHref: financeCoreDocumentPlatformPrefillHref(kind, dunning.id),
          fullPageHref: financeCoreDocumentFullPageHref(kind, dunning.id),
          createHref: financeCoreDocumentCreateHref(kind),
          relatedCreateActions: financeCoreDocumentRelatedCreateActions(kind, dunning.id),
          canWrite,
          invoicePayments: null,
          lineItems: [],
          headerNetMinor: 0,
        },
      };
    }
    default:
      return { ok: false, error: "unsupported_kind" };
  }
}

export async function reloadFinanceDocumentDetailAttachments(
  kind: FinanceCoreDocumentKind,
  documentId: string,
  status: string,
  tenantId: string,
) {
  const attachmentType = financeCoreDocumentAttachmentType(kind);
  return buildAttachmentSection(tenantId, attachmentType, documentId, status);
}
