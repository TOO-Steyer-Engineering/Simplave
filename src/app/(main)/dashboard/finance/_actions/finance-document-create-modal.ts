"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";
import type { FinanceDocumentCreateResult } from "@/lib/finance/finance-document-create-types";
import { normalizeFinanceDocumentSubject } from "@/lib/finance/finance-document-subject";
import { resolveInvoiceLegalEntityAssignment } from "@/lib/company/legal-entity-assignment";
import { assertDueOnOrAfterIssue } from "@/lib/finance/finance-due-date";
import { copyOfferItemsToOrder, copyOrderItemsToInvoice } from "@/lib/finance/finance-document-items.server";
import { parseMajorAmountToMinor, tenantDefaultCurrencyCode } from "@/lib/finance/tenant-currency";
import { resolveOfferCurrencyCode } from "@/lib/finance/offer-currency";
import { mapFinanceDocumentInsertError } from "@/lib/finance/finance-document-insert-error";
import { ensureCurrencyInCatalog } from "@/lib/i18n/ensure-catalog-currency.server";

async function financeWriteContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "unauthorized" as const };
  try {
    await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  } catch {
    return { error: "forbidden" as const };
  }
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  if (!profile?.tenant_id) return { error: "no_tenant" as const };
  return { supabase, user, tenantId: profile.tenant_id as string };
}

function fail(error: string): FinanceDocumentCreateResult {
  return { ok: false, error };
}

function subjectOrFail(raw: string | null | undefined): { ok: true; value: string | null } | { ok: false } {
  const normalized = normalizeFinanceDocumentSubject(raw);
  if (!normalized.ok) return { ok: false };
  return { ok: true, value: normalized.value };
}

export async function createOrderFromModal(input: {
  customer_id: string;
  offer_id?: string | null;
  order_number?: string;
  subject?: string | null;
  notes_internal?: string | null;
}): Promise<FinanceDocumentCreateResult> {
  const ctx = await financeWriteContext();
  if ("error" in ctx) return fail(String(ctx.error));

  const customerId = input.customer_id?.trim();
  if (!customerId) return fail("customer_required");

  const offerId = input.offer_id?.trim() || null;
  const notesInternal = input.notes_internal?.trim() || null;
  const orderNumberRaw = input.order_number?.trim() || "";
  const subject = subjectOrFail(input.subject);
  if (!subject.ok) return fail("subject_too_long");

  const orderNumber = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "order",
    customerId,
    explicitFromUser: orderNumberRaw,
    idForFallback: randomUUID(),
    fallbackPrefix: "AUF",
    siteId: null,
  });

  if (orderNumberRaw) {
    const { data: existing } = await ctx.supabase
      .schema("finance")
      .from("orders")
      .select("id")
      .eq("tenant_id", ctx.tenantId)
      .eq("order_number", orderNumber)
      .maybeSingle();
    if (existing) return fail("duplicate_number");
  }

  const assignment = await resolveInvoiceLegalEntityAssignment({ tenantId: ctx.tenantId });
  let currencyCode = await tenantDefaultCurrencyCode(ctx.supabase, ctx.tenantId);
  if (offerId) {
    const { data: offer } = await ctx.supabase
      .schema("finance")
      .from("offers")
      .select("currency_code")
      .eq("id", offerId)
      .maybeSingle();
    if (offer?.currency_code) currencyCode = offer.currency_code as string;
  }

  const { data: row, error } = await ctx.supabase
    .schema("finance")
    .from("orders")
    .insert({
      tenant_id: ctx.tenantId,
      order_number: orderNumber,
      customer_id: customerId,
      offer_id: offerId,
      notes_internal: notesInternal,
      subject: subject.value,
      status: "open",
      currency_code: currencyCode,
      legal_entity_id: assignment.legalEntityId,
    })
    .select("id")
    .single();

  if (error || !row) return fail("creation_failed");

  if (offerId) {
    await copyOfferItemsToOrder(offerId, row.id as string);
  }

  revalidatePath("/dashboard/finance/finance-core-orders");
  return { ok: true, id: row.id as string };
}

export async function createOfferFromModal(input: {
  customer_id: string;
  offer_number?: string;
  subject?: string | null;
  notes_internal?: string | null;
  valid_until?: string | null;
  currency_code?: string | null;
}): Promise<FinanceDocumentCreateResult> {
  const ctx = await financeWriteContext();
  if ("error" in ctx) return fail(String(ctx.error));

  const customerId = input.customer_id?.trim();
  if (!customerId) return fail("customer_required");

  const offerNumberRaw = input.offer_number?.trim() || "";
  const notesInternal = input.notes_internal?.trim() || null;
  const validUntilRaw = input.valid_until?.trim();
  const validUntil = validUntilRaw && validUntilRaw.length > 0 ? validUntilRaw : null;
  const subject = subjectOrFail(input.subject);
  if (!subject.ok) return fail("subject_too_long");

  const offerNumber = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "offer",
    customerId,
    explicitFromUser: offerNumberRaw,
    idForFallback: randomUUID(),
    fallbackPrefix: "ANG",
    siteId: null,
  });

  const assignment = await resolveInvoiceLegalEntityAssignment({ tenantId: ctx.tenantId });
  const currencyCode = resolveOfferCurrencyCode(
    input.currency_code,
    await tenantDefaultCurrencyCode(ctx.supabase, ctx.tenantId),
  );
  const catalog = await ensureCurrencyInCatalog(ctx.supabase, currencyCode);
  if (!catalog.ok) return fail("invalid_currency");

  const { data: row, error } = await ctx.supabase
    .schema("finance")
    .from("offers")
    .insert({
      tenant_id: ctx.tenantId,
      offer_number: offerNumber,
      customer_id: customerId,
      notes_internal: notesInternal,
      subject: subject.value,
      status: "draft",
      responsible_user_id: ctx.user.id,
      legal_entity_id: assignment.legalEntityId,
      valid_until: validUntil,
      currency_code: currencyCode,
    })
    .select("id")
    .single();

  if (error || !row) {
    if (error) console.error("createOfferFromModal insert failed", error.code, error.message);
    return fail(mapFinanceDocumentInsertError(error));
  }

  revalidatePath("/dashboard/finance/finance-core-offers");
  return { ok: true, id: row.id as string };
}

export async function createInvoiceFromModal(input: {
  customer_id: string;
  invoice_number?: string;
  subject?: string | null;
  notes_internal?: string | null;
  invoice_date?: string | null;
  due_date?: string | null;
  order_id?: string | null;
}): Promise<FinanceDocumentCreateResult> {
  const ctx = await financeWriteContext();
  if ("error" in ctx) return fail(String(ctx.error));

  const customerId = input.customer_id?.trim();
  if (!customerId) return fail("customer_required");

  const invoiceNumberRaw = input.invoice_number?.trim() || "";
  const notesInternal = input.notes_internal?.trim() || null;
  const subject = subjectOrFail(input.subject);
  if (!subject.ok) return fail("subject_too_long");

  const invoiceNumber = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "invoice",
    customerId,
    explicitFromUser: invoiceNumberRaw,
    idForFallback: randomUUID(),
    fallbackPrefix: "RE",
    siteId: null,
  });

  const assignment = await resolveInvoiceLegalEntityAssignment({ tenantId: ctx.tenantId });
  const invoiceDate = input.invoice_date?.trim() || new Date().toISOString().split("T")[0];
  const dueDate = input.due_date?.trim() || invoiceDate;
  if (!assertDueOnOrAfterIssue(invoiceDate, dueDate).ok) return fail("due_before_issue");

  const orderId = input.order_id?.trim() || null;
  let currencyCode = await tenantDefaultCurrencyCode(ctx.supabase, ctx.tenantId);
  if (orderId) {
    const { data: order } = await ctx.supabase
      .schema("finance")
      .from("orders")
      .select("id, tenant_id, customer_id, currency_code")
      .eq("id", orderId)
      .maybeSingle();
    if (!order || order.tenant_id !== ctx.tenantId) return fail("order_not_found");
    if (order.customer_id !== customerId) return fail("order_customer_mismatch");
    if (order.currency_code) currencyCode = order.currency_code as string;
  }

  const { data: row, error } = await ctx.supabase
    .schema("finance")
    .from("invoices")
    .insert({
      tenant_id: ctx.tenantId,
      invoice_number: invoiceNumber,
      customer_id: customerId,
      order_id: orderId,
      notes_internal: notesInternal,
      subject: subject.value,
      status: "draft",
      currency_code: currencyCode,
      created_by: ctx.user.id,
      legal_entity_id: assignment.legalEntityId,
      invoice_date: invoiceDate,
      due_date: dueDate,
    })
    .select("id")
    .single();

  if (error || !row) return fail("creation_failed");

  if (orderId) {
    await copyOrderItemsToInvoice(orderId, row.id as string);
  }

  revalidatePath("/dashboard/finance/finance-core-invoices");
  return { ok: true, id: row.id as string };
}

export async function createCreditNoteFromModal(input: {
  customer_id: string;
  invoice_id?: string | null;
  credit_note_number?: string;
  reason?: string | null;
  amount?: string | null;
}): Promise<FinanceDocumentCreateResult> {
  const ctx = await financeWriteContext();
  if ("error" in ctx) return fail(String(ctx.error));

  const customerId = input.customer_id?.trim();
  if (!customerId) return fail("customer_required");

  const invoiceId = input.invoice_id?.trim() || null;
  const reason = input.reason?.trim() || null;
  const creditNoteNumberRaw = input.credit_note_number?.trim() || "";

  if (invoiceId) {
    const { data: inv } = await ctx.supabase
      .schema("finance")
      .from("invoices")
      .select("id, tenant_id, customer_id, currency_code, total_net_minor, total_gross_minor")
      .eq("id", invoiceId)
      .single();
    if (!inv || inv.tenant_id !== ctx.tenantId) return fail("invoice_not_found");
    if (inv.customer_id !== customerId) return fail("invoice_customer_mismatch");
  }

  const creditNoteNumber = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "credit_note",
    customerId,
    explicitFromUser: creditNoteNumberRaw,
    idForFallback: randomUUID(),
    fallbackPrefix: "GS",
    siteId: null,
  });

  const assignment = await resolveInvoiceLegalEntityAssignment({ tenantId: ctx.tenantId });
  let currencyCode = await tenantDefaultCurrencyCode(ctx.supabase, ctx.tenantId);
  let netMinor = 0;
  let grossMinor = 0;
  if (invoiceId) {
    const { data: inv } = await ctx.supabase
      .schema("finance")
      .from("invoices")
      .select("currency_code, total_net_minor, total_gross_minor")
      .eq("id", invoiceId)
      .maybeSingle();
    if (inv?.currency_code) currencyCode = inv.currency_code as string;
    netMinor = Number(inv?.total_net_minor ?? 0);
    grossMinor = Number(inv?.total_gross_minor ?? 0);
  }
  const amountMinor = parseMajorAmountToMinor(input.amount);
  if (amountMinor != null) {
    netMinor = amountMinor;
    grossMinor = amountMinor;
  }

  const { data: row, error } = await ctx.supabase
    .schema("finance")
    .from("credit_notes")
    .insert({
      tenant_id: ctx.tenantId,
      credit_note_number: creditNoteNumber,
      status: "draft",
      customer_id: customerId,
      invoice_id: invoiceId,
      currency_code: currencyCode,
      total_net_minor: netMinor,
      total_gross_minor: grossMinor,
      reason,
      created_by: ctx.user.id,
      legal_entity_id: assignment.legalEntityId,
    })
    .select("id")
    .single();

  if (error || !row) return fail("creation_failed");

  revalidatePath("/dashboard/finance/finance-core-credit-notes");
  return { ok: true, id: row.id as string };
}

export async function createDunningFromModal(input: {
  invoice_id: string;
  dunning_level?: number;
  due_date?: string;
  issue_date?: string;
  outstanding_amount?: string;
  fee_amount?: string;
  notes_internal?: string | null;
  dunning_number?: string;
}): Promise<FinanceDocumentCreateResult> {
  const ctx = await financeWriteContext();
  if ("error" in ctx) return fail(String(ctx.error));

  const invoiceId = input.invoice_id?.trim();
  if (!invoiceId) return fail("invoice_required");

  // 0 = Zahlungserinnerung, 1–3 = Mahnstufe.
  const dunningLevel = Math.min(3, Math.max(0, input.dunning_level ?? 1));
  const dueDate = input.due_date?.trim() || new Date().toISOString().split("T")[0];
  const issueDate = input.issue_date?.trim() || new Date().toISOString().split("T")[0];
  if (!assertDueOnOrAfterIssue(issueDate, dueDate).ok) return fail("due_before_issue");
  const notesInternal = input.notes_internal?.trim() || null;
  const dunningNumberRaw = input.dunning_number?.trim() || "";

  const { data: inv, error: invErr } = await ctx.supabase
    .schema("finance")
    .from("invoices")
    .select("id, tenant_id, customer_id, currency_code, total_gross_minor")
    .eq("id", invoiceId)
    .single();

  if (invErr || !inv || inv.tenant_id !== ctx.tenantId) return fail("invoice_not_found");

  const outstandingStr = input.outstanding_amount?.trim();
  const feeStr = input.fee_amount?.trim();
  const outstandingMinor =
    outstandingStr !== "" && outstandingStr !== undefined && !Number.isNaN(parseFloat(outstandingStr))
      ? Math.round(parseFloat(outstandingStr) * 100)
      : Number(inv.total_gross_minor ?? 0);
  const feeMinor =
    feeStr !== "" && feeStr !== undefined && !Number.isNaN(parseFloat(feeStr))
      ? Math.round(parseFloat(feeStr) * 100)
      : 0;

  const dunningNumber = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "dunning",
    explicitFromUser: dunningNumberRaw,
    idForFallback: randomUUID(),
    fallbackPrefix: "MAH",
    siteId: null,
  });

  const { data: row, error } = await ctx.supabase
    .schema("finance")
    .from("dunning_notices")
    .insert({
      tenant_id: ctx.tenantId,
      dunning_number: dunningNumber,
      status: "draft",
      dunning_level: dunningLevel,
      invoice_id: inv.id,
      customer_id: inv.customer_id as string,
      currency_code: (inv.currency_code as string) || "EUR",
      outstanding_amount_minor: outstandingMinor,
      fee_amount_minor: feeMinor,
      due_date: dueDate,
      issue_date: issueDate,
      notes_internal: notesInternal,
      created_by: ctx.user.id,
    })
    .select("id")
    .single();

  if (error || !row) return fail("creation_failed");

  revalidatePath("/dashboard/finance/finance-core-dunning");
  return { ok: true, id: row.id as string };
}

export async function createDeliveryNoteFromModal(input: {
  customer_id: string;
  order_id?: string | null;
  delivery_date?: string;
  issue_date?: string;
  shipping_address?: string | null;
  notes_internal?: string | null;
  delivery_note_number?: string;
}): Promise<FinanceDocumentCreateResult> {
  const ctx = await financeWriteContext();
  if ("error" in ctx) return fail(String(ctx.error));

  const customerId = input.customer_id?.trim();
  if (!customerId) return fail("customer_required");

  const orderId = input.order_id?.trim() || null;
  const deliveryDate = input.delivery_date?.trim() || new Date().toISOString().split("T")[0];
  const issueDate = input.issue_date?.trim() || new Date().toISOString().split("T")[0];
  const shippingAddress = input.shipping_address?.trim() || null;
  const notesInternal = input.notes_internal?.trim() || null;
  const deliveryNoteNumberRaw = input.delivery_note_number?.trim() || "";

  if (orderId) {
    const { data: ord } = await ctx.supabase
      .schema("finance")
      .from("orders")
      .select("id, tenant_id, customer_id")
      .eq("id", orderId)
      .single();
    if (!ord || ord.tenant_id !== ctx.tenantId || ord.customer_id !== customerId) {
      return fail("order_mismatch");
    }
  }

  const deliveryNoteNumber = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "delivery_note",
    customerId,
    explicitFromUser: deliveryNoteNumberRaw,
    idForFallback: randomUUID(),
    fallbackPrefix: "LS",
    siteId: null,
  });

  const assignment = await resolveInvoiceLegalEntityAssignment({ tenantId: ctx.tenantId });

  const { data: row, error } = await ctx.supabase
    .schema("finance")
    .from("delivery_notes")
    .insert({
      tenant_id: ctx.tenantId,
      delivery_note_number: deliveryNoteNumber,
      status: "draft",
      order_id: orderId,
      customer_id: customerId,
      delivery_date: deliveryDate,
      issue_date: issueDate,
      shipping_address: shippingAddress,
      notes_internal: notesInternal,
      created_by: ctx.user.id,
      legal_entity_id: assignment.legalEntityId,
    })
    .select("id")
    .single();

  if (error || !row) return fail("creation_failed");

  revalidatePath("/dashboard/finance/finance-core-delivery-notes");
  return { ok: true, id: row.id as string };
}

export async function createProformaInvoiceFromModal(input: {
  customer_id: string;
  proforma_number?: string;
  amount: string;
  currency_code?: string;
  issue_date?: string;
  valid_until?: string | null;
  notes_internal?: string | null;
}): Promise<FinanceDocumentCreateResult> {
  const ctx = await financeWriteContext();
  if ("error" in ctx) return fail(String(ctx.error));

  const customerId = input.customer_id?.trim();
  const amountStr = input.amount?.trim();
  if (!customerId || !amountStr) return fail("missing_fields");

  const totalAmountMinor = Math.round(parseFloat(amountStr) * 100);
  if (Number.isNaN(totalAmountMinor) || totalAmountMinor < 0) return fail("invalid_amount");

  const { data: customer } = await ctx.supabase
    .schema("finance")
    .from("customers")
    .select("id, name, tenant_id")
    .eq("id", customerId)
    .single();

  if (!customer || customer.tenant_id !== ctx.tenantId) return fail("customer_required");

  const proformaNumber = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "proforma_invoice",
    customerId,
    explicitFromUser: input.proforma_number?.trim() || "",
    idForFallback: randomUUID(),
    fallbackPrefix: "PRO",
    siteId: null,
  });

  const validUntilRaw = input.valid_until?.trim();
  const validUntil = validUntilRaw && validUntilRaw.length > 0 ? validUntilRaw : null;

  const { data: row, error } = await ctx.supabase
    .schema("finance")
    .from("proforma_invoices")
    .insert({
      tenant_id: ctx.tenantId,
      proforma_number: proformaNumber,
      status: "draft",
      customer_id: customerId,
      customer_name: customer.name,
      total_amount_minor: totalAmountMinor,
      currency_code: (input.currency_code || "EUR").trim(),
      issue_date: input.issue_date?.trim() || new Date().toISOString().split("T")[0],
      valid_until: validUntil,
      notes_internal: input.notes_internal?.trim() || null,
    })
    .select("id")
    .single();

  if (error || !row) return fail("creation_failed");

  revalidatePath("/dashboard/finance/finance-core-proforma-invoices");
  return { ok: true, id: row.id as string };
}

export async function createReceiptFromModal(input: {
  payer_name: string;
  amount: string;
  receipt_number?: string;
  currency_code?: string;
  payment_method?: string;
  issue_date?: string;
  reference_text?: string | null;
}): Promise<FinanceDocumentCreateResult> {
  const ctx = await financeWriteContext();
  if ("error" in ctx) return fail(String(ctx.error));

  const payerName = input.payer_name?.trim();
  const amountStr = input.amount?.trim();
  if (!payerName || !amountStr) return fail("missing_fields");

  const amountMinor = Math.round(parseFloat(amountStr) * 100);
  if (Number.isNaN(amountMinor) || amountMinor < 0) return fail("invalid_amount");

  const receiptNumber = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "receipt",
    explicitFromUser: input.receipt_number?.trim() || "",
    idForFallback: randomUUID(),
    fallbackPrefix: "QU",
    siteId: null,
  });

  const { data: row, error } = await ctx.supabase
    .schema("finance")
    .from("receipts")
    .insert({
      tenant_id: ctx.tenantId,
      receipt_number: receiptNumber,
      payer_name: payerName,
      amount_minor: amountMinor,
      currency_code: (input.currency_code || "EUR").trim(),
      payment_method: (input.payment_method || "bank_transfer").trim(),
      issue_date: input.issue_date?.trim() || new Date().toISOString().split("T")[0],
      reference_text: input.reference_text?.trim() || null,
      status: "draft",
      created_by: ctx.user.id,
    })
    .select("id")
    .single();

  if (error || !row) return fail("creation_failed");

  revalidatePath("/dashboard/finance/finance-core-receipts");
  return { ok: true, id: row.id as string };
}

export async function createExpenseReceiptFromModal(input: {
  title: string;
  amount: string;
  expense_number?: string;
  currency_code?: string;
  expense_date?: string;
  category?: string;
  vendor_name?: string | null;
  notes_internal?: string | null;
}): Promise<FinanceDocumentCreateResult> {
  const ctx = await financeWriteContext();
  if ("error" in ctx) return fail(String(ctx.error));

  const title = input.title?.trim();
  const amountStr = input.amount?.trim();
  if (!title || !amountStr) return fail("missing_fields");

  const amountMinor = Math.round(parseFloat(amountStr) * 100);
  if (Number.isNaN(amountMinor) || amountMinor < 0) return fail("invalid_amount");

  const expenseNumber = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "expense_receipt",
    explicitFromUser: input.expense_number?.trim() || "",
    idForFallback: randomUUID(),
    fallbackPrefix: "SP",
    siteId: null,
  });

  const { data: row, error } = await ctx.supabase
    .schema("finance")
    .from("expense_receipts")
    .insert({
      tenant_id: ctx.tenantId,
      expense_number: expenseNumber,
      title,
      amount_minor: amountMinor,
      currency_code: (input.currency_code || "EUR").trim(),
      expense_date: input.expense_date?.trim() || new Date().toISOString().split("T")[0],
      category: (input.category || "other").trim(),
      vendor_name: input.vendor_name?.trim() || null,
      notes_internal: input.notes_internal?.trim() || null,
      status: "draft",
      submitted_by: ctx.user.id,
      created_by: ctx.user.id,
    })
    .select("id")
    .single();

  if (error || !row) return fail("creation_failed");

  revalidatePath("/dashboard/finance/finance-core-expense-receipts");
  return { ok: true, id: row.id as string };
}

export async function createPaymentConfirmationFromModal(input: {
  payer_name: string;
  amount: string;
  confirmation_number?: string;
  currency_code?: string;
  payment_method?: string;
  payment_date?: string;
  reference_text?: string | null;
  notes_internal?: string | null;
}): Promise<FinanceDocumentCreateResult> {
  const ctx = await financeWriteContext();
  if ("error" in ctx) return fail(String(ctx.error));

  const payerName = input.payer_name?.trim();
  const amountStr = input.amount?.trim();
  if (!payerName || !amountStr) return fail("missing_fields");

  const amountMinor = Math.round(parseFloat(amountStr) * 100);
  if (Number.isNaN(amountMinor) || amountMinor < 0) return fail("invalid_amount");

  const confirmationNumber = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "payment_confirmation",
    explicitFromUser: input.confirmation_number?.trim() || "",
    idForFallback: randomUUID(),
    fallbackPrefix: "ZB",
    siteId: null,
  });

  const { data: row, error } = await ctx.supabase
    .schema("finance")
    .from("payment_confirmations")
    .insert({
      tenant_id: ctx.tenantId,
      confirmation_number: confirmationNumber,
      payer_name: payerName,
      amount_minor: amountMinor,
      currency_code: (input.currency_code || "EUR").trim(),
      payment_method: (input.payment_method || "bank_transfer").trim(),
      payment_date: input.payment_date?.trim() || new Date().toISOString().split("T")[0],
      reference_text: input.reference_text?.trim() || null,
      notes_internal: input.notes_internal?.trim() || null,
      status: "draft",
      created_by: ctx.user.id,
    })
    .select("id")
    .single();

  if (error || !row) return fail("creation_failed");

  revalidatePath("/dashboard/finance/finance-core-payment-confirmations");
  return { ok: true, id: row.id as string };
}
