import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import {
  createCreditNoteFromModal,
  createInvoiceFromModal,
  createOfferFromModal,
  createOrderFromModal,
} from "@/app/(main)/dashboard/finance/_actions/finance-document-create-modal";
import type { AiTaskRow, DocumentTaskSlots, LineItemSlot } from "./document-task-types";
import {
  addCreditNoteTotals,
  addFinanceInvoiceItems,
  addOfferItems,
  recomputeFinanceInvoiceTotals,
  recomputeOfferTotals,
  updateOrderTotalsFromItems,
} from "@/lib/finance/finance-document-items.server";
import { documentEntityHref } from "./document-task-preview";
import { assertDueOnOrAfterIssue } from "@/lib/finance/finance-due-date";

export type ConfirmDocumentTaskResult =
  | { ok: true; entityId: string; href: string; documentNumber?: string }
  | { ok: false; error: string };

export async function confirmDocumentTask(
  supabase: SupabaseClient,
  task: AiTaskRow
): Promise<ConfirmDocumentTaskResult> {
  const customerId = task.resolved_entities.customer_id;
  if (!customerId) return { ok: false, error: "customer_required" };

  const slots = task.slots ?? {};
  const lineItems = slots.line_items ?? [];

  switch (task.task_type) {
    case "offer":
      return confirmOffer(supabase, customerId, slots, lineItems);
    case "order":
      return confirmOrder(supabase, customerId, task, lineItems);
    case "invoice":
      return confirmInvoice(supabase, customerId, task, slots, lineItems);
    case "credit_note":
      return confirmCreditNote(supabase, customerId, task, slots, lineItems);
    default:
      return { ok: false, error: "unsupported_task_type" };
  }
}

async function confirmOffer(
  supabase: SupabaseClient,
  customerId: string,
  slots: DocumentTaskSlots,
  lineItems: LineItemSlot[]
): Promise<ConfirmDocumentTaskResult> {
  const created = await createOfferFromModal({
    customer_id: customerId,
    notes_internal: slots.notes_internal ?? null,
    valid_until: slots.valid_until ?? null,
  });
  if (!created.ok) return { ok: false, error: created.error };

  if (lineItems.length) {
    const itemsRes = await addOfferItems(created.id, lineItems);
    if (!itemsRes.ok) return { ok: false, error: itemsRes.error };
    await recomputeOfferTotals(created.id);
  }

  if (slots.valid_until) {
    await supabase
      .schema("finance")
      .from("offers")
      .update({ valid_until: slots.valid_until })
      .eq("id", created.id);
  }

  revalidatePath("/dashboard/finance/finance-core-offers");
  return {
    ok: true,
    entityId: created.id,
    href: documentEntityHref("offer", created.id),
  };
}

async function confirmOrder(
  supabase: SupabaseClient,
  customerId: string,
  task: AiTaskRow,
  lineItems: LineItemSlot[]
): Promise<ConfirmDocumentTaskResult> {
  const offerId = task.resolved_entities.offer_id ?? null;
  const created = await createOrderFromModal({
    customer_id: customerId,
    offer_id: offerId,
    notes_internal: task.slots.notes_internal ?? null,
  });
  if (!created.ok) return { ok: false, error: created.error };

  if (lineItems.length) {
    await updateOrderTotalsFromItems(created.id, lineItems);
  } else if (offerId) {
    const { data: offer } = await supabase
      .schema("finance")
      .from("offers")
      .select("total_net_minor, total_tax_minor, total_gross_minor")
      .eq("id", offerId)
      .maybeSingle();
    if (offer) {
      await supabase
        .schema("finance")
        .from("orders")
        .update({
          total_net_minor: offer.total_net_minor,
          total_tax_minor: offer.total_tax_minor,
          total_gross_minor: offer.total_gross_minor,
        })
        .eq("id", created.id);
    }
  }

  revalidatePath("/dashboard/finance/finance-core-orders");
  return {
    ok: true,
    entityId: created.id,
    href: documentEntityHref("order", created.id),
  };
}

async function confirmInvoice(
  supabase: SupabaseClient,
  customerId: string,
  task: AiTaskRow,
  slots: DocumentTaskSlots,
  lineItems: LineItemSlot[]
): Promise<ConfirmDocumentTaskResult> {
  const created = await createInvoiceFromModal({
    customer_id: customerId,
    notes_internal: slots.notes_internal ?? null,
  });
  if (!created.ok) return { ok: false, error: created.error };

  const orderId = task.resolved_entities.order_id ?? null;
  const dueCheck = assertDueOnOrAfterIssue(slots.issue_date, slots.due_date);
  if (!dueCheck.ok) return { ok: false, error: "financeOffers.dueBeforeIssue" };

  const updates: Record<string, unknown> = {};
  if (slots.issue_date) updates.invoice_date = slots.issue_date;
  if (slots.due_date) updates.due_date = slots.due_date;
  if (orderId) updates.order_id = orderId;
  if (Object.keys(updates).length) {
    await supabase.schema("finance").from("invoices").update(updates).eq("id", created.id);
  }

  if (lineItems.length) {
    const itemsRes = await addFinanceInvoiceItems(created.id, lineItems);
    if (!itemsRes.ok) return { ok: false, error: itemsRes.error };
    await recomputeFinanceInvoiceTotals(created.id);
  }

  revalidatePath("/dashboard/finance/finance-core-invoices");
  return {
    ok: true,
    entityId: created.id,
    href: documentEntityHref("invoice", created.id),
  };
}

async function confirmCreditNote(
  supabase: SupabaseClient,
  customerId: string,
  task: AiTaskRow,
  slots: DocumentTaskSlots,
  lineItems: LineItemSlot[]
): Promise<ConfirmDocumentTaskResult> {
  const created = await createCreditNoteFromModal({
    customer_id: customerId,
    invoice_id: task.resolved_entities.invoice_id ?? null,
    reason: slots.reason ?? null,
  });
  if (!created.ok) return { ok: false, error: created.error };

  if (lineItems.length) {
    const totals = await addCreditNoteTotals(created.id, lineItems);
    if (!totals.ok) return { ok: false, error: totals.error };
  } else if (task.resolved_entities.invoice_id) {
    const { data: inv } = await supabase
      .schema("finance")
      .from("invoices")
      .select("total_net_minor, total_gross_minor")
      .eq("id", task.resolved_entities.invoice_id)
      .maybeSingle();
    if (inv) {
      await supabase
        .schema("finance")
        .from("credit_notes")
        .update({
          total_net_minor: inv.total_net_minor,
          total_gross_minor: inv.total_gross_minor,
        })
        .eq("id", created.id);
    }
  }

  if (slots.issue_date) {
    await supabase
      .schema("finance")
      .from("credit_notes")
      .update({ issue_date: slots.issue_date })
      .eq("id", created.id);
  }

  revalidatePath("/dashboard/finance/finance-core-credit-notes");
  return {
    ok: true,
    entityId: created.id,
    href: documentEntityHref("credit_note", created.id),
  };
}
