"use server";
import { loadLineTaxOptionsAction } from "@/app/(main)/dashboard/finance/_actions/finance-core-line-items";
import { createClient } from "@/lib/database/server";
import { revalidatePath } from "next/cache";
import { requireFinanceWrite, requireFinanceManage } from "@/lib/permissions/requirePermission";
import { resolveInvoiceLegalEntityAssignment } from "@/lib/company/legal-entity-assignment";
import { buildCompanySnapshotForConsumer } from "@/lib/company/snapshot";
import { validateTenantLocationId } from "@/lib/company/invoice-location-context";
import { isBankContextEditable, BANK_CONTEXT_FROZEN_ERROR_KEY } from "@/lib/company/bank-context-locking";
import { getCompanyBankAccountById } from "@/lib/company/company-banking";
import {
  assertProjectApprovalAllowsExternalBinding,
  assertProjectBelongsToTenant,
  fetchFinanceInvoiceProjectApproval,
} from "@/lib/finance/finance-invoice-project-approval";
import {
  FINANCE_PAYMENT_VALIDATION,
  canRecordPaymentAgainstInvoiceStatus,
  invoiceTotalCents,
  sumSucceededPaymentCentsForInvoice,
  validatePaymentAmountCents,
} from "@/lib/finance/finance-payment-write";
import {
  notifyInvoiceProjectApprovalDecided,
  notifyInvoiceProjectApprovalNeeded,
} from "@/lib/notifications/notify-invoice-project-approval";
import { notifyInvoicePaymentBooked } from "@/lib/notifications/notify-invoice-payment-booked";
import { tryGenerateEInvoiceAfterIssue } from "@/lib/finance/e-invoice/run-for-invoice";
async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
 const { data: profile } = await supabase
 .from("profiles")
 .select("tenant_id")
 .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
 .single();
 return (profile?.tenant_id as string) ?? null;
}
async function recomputeTotals(supabase: Awaited<ReturnType<typeof createClient>>, invoiceId: string) {
 const { error } = await supabase.rpc("finance_recompute_invoice_totals", {
 p_invoice_id: invoiceId,
 });
 if (error) throw new Error(error.message);
}
export async function createDraftInvoice(input: {
 customer_id: string;
 legal_entity_id?: string | null;
 project_id?: string | null;
 /** Optional: public.locations.id (gleicher Tenant); kein Raten — nur wenn explizit bekannt */
 location_id?: string | null;
}) {
 const supabase = await createClient();
 await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
 const tenantId = await getTenantId(supabase);
 if (!tenantId) throw new Error("TENANT_NOT_SET");
 const customerId = input.customer_id?.trim();
 if (!customerId) throw new Error("CUSTOMER_REQUIRED");
 const assignment = await resolveInvoiceLegalEntityAssignment({
  tenantId,
  explicitLegalEntityId: input.legal_entity_id ?? undefined,
  projectId: input.project_id ?? undefined,
 });
 const insertPayload: Record<string, unknown> = {
  tenant_id: tenantId,
  customer_id: customerId,
  status: "draft",
  subtotal: 0,
  tax_amount: 0,
  total: 0,
  subtotal_cents: 0,
  tax_cents: 0,
  total_cents: 0,
 };
 if (assignment.legalEntityId) {
  insertPayload.legal_entity_id = assignment.legalEntityId;
 }
 const locId = input.location_id?.trim() || null;
 if (locId) {
  const locOk = await validateTenantLocationId(tenantId, locId);
  if (!locOk.ok) {
   throw new Error(locOk.code);
  }
  insertPayload.location_id = locId;
 }
 const projId = input.project_id?.trim() || null;
 if (projId) {
  await assertProjectBelongsToTenant(supabase, tenantId, projId);
  insertPayload.project_id = projId;
 }
 const { data, error } = await supabase
 .from("finance_invoices")
 .insert(insertPayload)
 .select("id")
 .single();
 if (error) throw new Error(error.message);
 revalidatePath("/dashboard/finance/invoices");
 revalidatePath("/dashboard/finance");
 return { id: data.id };
}
async function suggestedLegacyTaxRateBps(invoiceId: string): Promise<number> {
 const ctx = await loadLineTaxOptionsAction({ kind: "legacy_invoice", id: invoiceId });
 if (ctx.smallBusiness) return 0;
 return ctx.rates.find((r) => r.id === ctx.suggestedRateId)?.rateBp ?? 0;
}
export async function addInvoiceItem(input: {
 invoice_id: string;
 description: string;
 quantity?: number;
 unit_price?: number;
 tax_rate_bps?: number;
}) {
 const supabase = await createClient();
 await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
 const qty = input.quantity ?? 1;
 const price = input.unit_price ?? 0;
 const unitPriceCents = Math.round(price * 100);
 // Ohne gewählten Satz: Vorschlag aus dem Steuerprofil für den Kunden (sonst 0 %).
 const taxRateBps =
  input.tax_rate_bps ?? (await suggestedLegacyTaxRateBps(input.invoice_id));
 const { data: inv } = await supabase
 .from("finance_invoices")
 .select("id, tenant_id")
 .eq("id", input.invoice_id)
 .single();
 if (!inv) throw new Error("INVOICE_NOT_FOUND");
 const { data: item, error: itemErr } = await supabase
 .from("finance_invoice_items")
 .insert({
 tenant_id: inv.tenant_id,
 invoice_id: input.invoice_id,
 description: input.description?.trim() || "Item",
 quantity: qty,
 unit_price: price,
 unit_price_cents: unitPriceCents,
 tax_rate_bps: taxRateBps,
 amount: Math.round(qty * price * 100) / 100,
 sort_order: 0,
 })
 .select("id")
 .single();
 if (itemErr) throw new Error(itemErr.message);
 await recomputeTotals(supabase, input.invoice_id);
 revalidatePath("/dashboard/finance/invoices");
 revalidatePath(`/dashboard/finance/invoices/${input.invoice_id}`);
 return { id: item.id };
}
export async function updateInvoiceItem(input: {
 item_id: string;
 invoice_id: string;
 description?: string;
 quantity?: number;
 unit_price?: number;
 tax_rate_bps?: number;
}) {
 const supabase = await createClient();
 await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
 const updates: Record<string, unknown> = {};
 if (input.description !== undefined) updates.description = input.description.trim() || "Item";
 if (input.quantity !== undefined) updates.quantity = input.quantity;
 if (input.unit_price !== undefined) {
 updates.unit_price = input.unit_price;
 updates.unit_price_cents = Math.round(input.unit_price * 100);
 }
 if (input.tax_rate_bps !== undefined) updates.tax_rate_bps = input.tax_rate_bps;
 const { error } = await supabase
 .from("finance_invoice_items")
 .update(updates)
 .eq("id", input.item_id)
 .eq("invoice_id", input.invoice_id);
 if (error) throw new Error(error.message);
 await recomputeTotals(supabase, input.invoice_id);
 revalidatePath("/dashboard/finance/invoices");
 revalidatePath(`/dashboard/finance/invoices/${input.invoice_id}`);
}
export async function removeInvoiceItem(input: { item_id: string; invoice_id: string }) {
 const supabase = await createClient();
 await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
 const { error } = await supabase
 .from("finance_invoice_items")
 .delete()
 .eq("id", input.item_id)
 .eq("invoice_id", input.invoice_id);
 if (error) throw new Error(error.message);
 await recomputeTotals(supabase, input.invoice_id);
 revalidatePath("/dashboard/finance/invoices");
 revalidatePath(`/dashboard/finance/invoices/${input.invoice_id}`);
}
export async function setInvoiceStatusSent(invoiceId: string) {
 const supabase = await createClient();
 await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
 const { data: inv } = await supabase
  .from("finance_invoices")
  .select("tenant_id, legal_entity_id, location_id, bank_account_id, company_snapshot, project_id, currency_code")
  .eq("id", invoiceId)
  .single();
 if (!inv) throw new Error("INVOICE_NOT_FOUND");
 const { count: itemCount } = await supabase
  .from("finance_invoice_items")
  .select("id", { count: "exact", head: true })
  .eq("invoice_id", invoiceId);
 if (!itemCount) throw new Error("financeOffers.sendRequiresItems");
 const appr = await fetchFinanceInvoiceProjectApproval(supabase, invoiceId);
 assertProjectApprovalAllowsExternalBinding(inv.project_id as string | null | undefined, appr);
 if (!inv.company_snapshot) {
  const snapshot = await buildCompanySnapshotForConsumer({
   tenantId: inv.tenant_id as string,
   consumer: "invoice_pdf",
   legalEntityId: (inv.legal_entity_id as string | null) ?? undefined,
   locationId: (inv.location_id as string | null) ?? undefined,
   bankAccountId: (inv.bank_account_id as string | null) ?? undefined,
   documentCurrencyCode: inv.currency_code as string,
  });
  await supabase
   .from("finance_invoices")
   .update({ company_snapshot: snapshot })
   .eq("id", invoiceId);
 }
 const { error } = await supabase.rpc("finance_set_invoice_status", {
 p_invoice_id: invoiceId,
 p_status: "sent",
 });
 if (error) throw new Error(error.message);
 await tryGenerateEInvoiceAfterIssue(supabase, invoiceId);
 revalidatePath("/dashboard/finance/invoices");
 revalidatePath(`/dashboard/finance/invoices/${invoiceId}`);
}

/**
 * Standortkontext für Entwürfe setzen/leeren (FDLA). Nur status=draft; bei Änderung wird ein ggf. vorhandener
 * company_snapshot verworfen, damit beim Versand mit korrekter Bank neu gebaut wird.
 */
export async function updateInvoiceLocation(input: {
 invoice_id: string;
 location_id: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
 const supabase = await createClient();
 await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
 const tenantId = await getTenantId(supabase);
 if (!tenantId) return { ok: false, error: "TENANT_NOT_SET" };

 const { data: inv, error: loadErr } = await supabase
  .from("finance_invoices")
  .select("id, tenant_id, status, location_id")
  .eq("id", input.invoice_id)
  .single();
 if (loadErr || !inv) return { ok: false, error: "INVOICE_NOT_FOUND" };
 if (!isBankContextEditable("invoice_pdf", inv.status as string)) {
  return { ok: false, error: BANK_CONTEXT_FROZEN_ERROR_KEY };
 }

 const nextLoc = input.location_id?.trim() || null;
 if (nextLoc) {
  const locOk = await validateTenantLocationId(tenantId, nextLoc);
  if (!locOk.ok) return { ok: false, error: locOk.code };
 }

 const patch: Record<string, unknown> = {
  location_id: nextLoc,
  company_snapshot: null,
 };

 const { error: updErr } = await supabase
  .from("finance_invoices")
  .update(patch)
  .eq("id", input.invoice_id)
  .eq("tenant_id", tenantId);
 if (updErr) return { ok: false, error: updErr.message };

 revalidatePath("/dashboard/finance/invoices");
 revalidatePath(`/dashboard/finance/invoices/${input.invoice_id}`);
 return { ok: true };
}

/**
 * DBO-05: Explizites Bankkonto auf Rechnung setzen/leeren. Nur status=draft; bei Änderung
 * company_snapshot verworfen; Konto muss aktiv und tenant-spezifisch sein.
 */
export async function updateInvoiceBankAccount(input: {
  invoice_id: string;
  bank_account_id: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { ok: false, error: "TENANT_NOT_SET" };

  const { data: inv, error: loadErr } = await supabase
    .from("finance_invoices")
    .select("id, tenant_id, status")
    .eq("id", input.invoice_id)
    .single();
  if (loadErr || !inv) return { ok: false, error: "INVOICE_NOT_FOUND" };
  if (!isBankContextEditable("invoice_pdf", inv.status as string)) {
    return { ok: false, error: BANK_CONTEXT_FROZEN_ERROR_KEY };
  }

  const nextBankId = input.bank_account_id?.trim() || null;
  if (nextBankId) {
    const bank = await getCompanyBankAccountById(supabase, tenantId, nextBankId);
    if (!bank) return { ok: false, error: "company.bank.invalidBankAccount" };
    if (!bank.isActive) return { ok: false, error: "company.bank.inactiveNotAllowed" };
  }

  const patch: Record<string, unknown> = {
    bank_account_id: nextBankId,
    company_snapshot: null,
  };

  const { error: updErr } = await supabase
    .from("finance_invoices")
    .update(patch)
    .eq("id", input.invoice_id)
    .eq("tenant_id", tenantId);
  if (updErr) return { ok: false, error: updErr.message };

  revalidatePath("/dashboard/finance/invoices");
  revalidatePath(`/dashboard/finance/invoices/${input.invoice_id}`);
  return { ok: true };
}

export async function setInvoiceStatusPaid(invoiceId: string) {
 const supabase = await createClient();
 await requireFinanceManage(supabase, "/dashboard?error=forbidden");
 const { error } = await supabase.rpc("finance_set_invoice_status", {
 p_invoice_id: invoiceId,
 p_status: "paid",
 });
 if (error) throw new Error(error.message);
 revalidatePath("/dashboard/finance/invoices");
 revalidatePath(`/dashboard/finance/invoices/${invoiceId}`);
}
export async function setInvoiceStatusVoid(invoiceId: string) {
 const supabase = await createClient();
 await requireFinanceManage(supabase, "/dashboard?error=forbidden");
 const { error } = await supabase.rpc("finance_set_invoice_status", {
 p_invoice_id: invoiceId,
 p_status: "void",
 });
 if (error) throw new Error(error.message);
 revalidatePath("/dashboard/finance/invoices");
 revalidatePath(`/dashboard/finance/invoices/${invoiceId}`);
}

/**
 * Entwurf: Projektbezug setzen/leeren (FPIBAT1). Trigger synchronisiert finance_invoice_project_approvals.
 */
export async function updateInvoiceProject(input: {
 invoice_id: string;
 project_id: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
 const supabase = await createClient();
 await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
 const tenantId = await getTenantId(supabase);
 if (!tenantId) return { ok: false, error: "TENANT_NOT_SET" };
 const pid = input.project_id?.trim() || null;
 if (pid) {
  try {
   await assertProjectBelongsToTenant(supabase, tenantId, pid);
  } catch {
   return { ok: false, error: "PROJECT_INVALID" };
  }
 }
 const { data: inv, error: loadErr } = await supabase
  .from("finance_invoices")
  .select("id, status")
  .eq("id", input.invoice_id)
  .eq("tenant_id", tenantId)
  .single();
 if (loadErr || !inv) return { ok: false, error: "INVOICE_NOT_FOUND" };
 if (inv.status !== "draft") return { ok: false, error: "INVOICE_NOT_DRAFT" };
 const { error: updErr } = await supabase
  .from("finance_invoices")
  .update({ project_id: pid })
  .eq("id", input.invoice_id)
  .eq("tenant_id", tenantId);
 if (updErr) return { ok: false, error: updErr.message };
 if (pid) {
  const actorUserId = (await supabase.auth.getUser()).data.user?.id;
  if (actorUserId) {
   await notifyInvoiceProjectApprovalNeeded({
    tenantId,
    actorUserId,
    invoiceId: input.invoice_id,
    projectId: pid,
   });
  }
 }
 revalidatePath("/dashboard/finance/invoices");
 revalidatePath(`/dashboard/finance/invoices/${input.invoice_id}`);
 return { ok: true };
}

/** Projekt-Freigabe (SECURITY DEFINER-RPC); berechtigt nach project_members (Leader-Rollen). */
export async function decideFinanceInvoiceProjectApproval(input: {
 invoice_id: string;
 decision: "approve" | "reject";
}): Promise<{ ok: true } | { ok: false; error: string }> {
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth.user) return { ok: false, error: "not_authenticated" };
 const tenantId = await getTenantId(supabase);
 const { error } = await supabase.rpc("finance_invoice_project_approval_decide", {
  p_invoice_id: input.invoice_id,
  p_decision: input.decision === "approve" ? "approve" : "reject",
 });
 if (error) return { ok: false, error: error.message };
 if (tenantId) {
  await notifyInvoiceProjectApprovalDecided({
   tenantId,
   actorUserId: auth.user.id,
   invoiceId: input.invoice_id,
   decision: input.decision,
  });
 }
 revalidatePath("/dashboard/finance/invoices");
 revalidatePath(`/dashboard/finance/invoices/${input.invoice_id}`);
 return { ok: true };
}

/** FPWP1: Kanonische Zahlungserfassung (finance_payments, status succeeded). */
export async function recordInvoicePayment(input: {
  invoice_id: string;
  amount: number;
  paid_date: string;
  reference?: string | null;
}): Promise<{ ok: true; paymentId?: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { ok: false, error: "TENANT_NOT_SET" };

  const { data: inv, error: invErr } = await supabase
    .from("finance_invoices")
    .select("id, tenant_id, status, total_cents, total, currency_code")
    .eq("id", input.invoice_id)
    .single();
  if (invErr || !inv) return { ok: false, error: "INVOICE_NOT_FOUND" };
  if ((inv.tenant_id as string) !== tenantId) return { ok: false, error: "TENANT_MISMATCH" };

  const status = (inv.status as string) ?? "";
  if (!canRecordPaymentAgainstInvoiceStatus(status)) {
    return { ok: false, error: FINANCE_PAYMENT_VALIDATION.INVALID_STATUS };
  }

  const totalCents = invoiceTotalCents(inv as { total_cents: number | null; total: number | null });
  const paidSoFar = await sumSucceededPaymentCentsForInvoice(supabase, tenantId, input.invoice_id);
  const amountCents = Math.round(input.amount * 100);
  const v = validatePaymentAmountCents({
    amountCents,
    invoiceTotalCents: totalCents,
    alreadyPaidCents: paidSoFar,
  });
  if (!v.ok) return { ok: false, error: v.code };

  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  const trimmedDate = input.paid_date.trim();
  if (!dateRe.test(trimmedDate)) {
    return { ok: false, error: "finance.invoices.payments.errors.invalidDate" };
  }
  const paidAt = new Date(`${trimmedDate}T12:00:00.000Z`).toISOString();

  const { data: inserted, error: insErr } = await supabase
    .from("finance_payments")
    .insert({
      tenant_id: tenantId,
      invoice_id: input.invoice_id,
      amount: amountCents / 100,
      currency_code: (inv.currency_code as string) ?? "EUR",
      status: "succeeded",
      paid_at: paidAt,
      reference: input.reference?.trim() || null,
    })
    .select("id")
    .single();

  if (insErr) return { ok: false, error: insErr.message };
  const paymentId = (inserted as { id?: string } | null)?.id;

  const newPaid = paidSoFar + amountCents;
  if (totalCents > 0 && newPaid >= totalCents && (status === "sent" || status === "overdue")) {
    const { error: rpcErr } = await supabase.rpc("finance_set_invoice_status", {
      p_invoice_id: input.invoice_id,
      p_status: "paid",
    });
    if (rpcErr) return { ok: false, error: rpcErr.message };
  }

  const actorUserId = (await supabase.auth.getUser()).data.user?.id;
  if (paymentId && actorUserId) {
    try {
      await notifyInvoicePaymentBooked({
        tenantId,
        actorUserId,
        invoiceId: input.invoice_id,
        paymentId,
      });
    } catch {
      /* Zahlung bleibt gültig, wenn die Glocke fehlschlägt */
    }
  }

  revalidatePath("/dashboard/finance/invoices");
  revalidatePath(`/dashboard/finance/invoices/${input.invoice_id}`);
  revalidatePath("/dashboard/finance/finance-core-invoices");
  return { ok: true, paymentId };
}
