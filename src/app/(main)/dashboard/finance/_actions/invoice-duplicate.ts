"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";

import { resolveInvoiceLegalEntityAssignment } from "@/lib/company/legal-entity-assignment";
import { createClient } from "@/lib/database/server";
import { recomputeFinanceInvoiceTotals } from "@/lib/finance/finance-document-items.server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";
import { adoptManualNumber, customerSequenceContext } from "@/lib/sequences/manual-number";

type Result = { ok: true; invoiceId: string } | { ok: false; error: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

async function writeContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  try {
    await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  } catch {
    return null;
  }
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  if (!profile?.tenant_id) return null;
  return { supabase, userId: user.id, tenantId: profile.tenant_id as string };
}

/**
 * Rechnung duplizieren (fortlaufende Rechnungen): neuer Entwurf mit Kunde, Betreff, Texten,
 * Währung, Steuerprofil und allen Positionen; Rechnungsdatum heute, Zahlungsziel wie beim
 * Original, Nummer aus dem Nummernkreis. Bezug zur AB wird nicht übernommen.
 */
export async function duplicateInvoice(invoiceId: string): Promise<Result> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false, error: "forbidden" };
  const { supabase, tenantId, userId } = ctx;

  const { data: src } = await supabase
    .schema("finance")
    .from("invoices")
    .select(
      "id, customer_id, site_id, invoice_date, due_date, language_code, currency_code, tax_profile_id, subject, notes_internal, intro_text, closing_text",
    )
    .eq("id", invoiceId)
    .maybeSingle();
  if (!src) return { ok: false, error: "not_found" };

  const today = new Date().toISOString().slice(0, 10);
  const term =
    src.invoice_date && src.due_date ? Math.max(0, daysBetween(String(src.invoice_date), String(src.due_date))) : 0;
  const number = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "invoice",
    customerId: (src.customer_id as string | null) ?? null,
    explicitFromUser: "",
    idForFallback: randomUUID(),
    fallbackPrefix: "RE",
    siteId: (src.site_id as string | null) ?? null,
  });
  const assignment = await resolveInvoiceLegalEntityAssignment({ tenantId });

  const { data: created, error } = await supabase
    .schema("finance")
    .from("invoices")
    .insert({
      tenant_id: tenantId,
      invoice_number: number,
      customer_id: src.customer_id,
      site_id: src.site_id ?? null,
      status: "draft",
      invoice_date: today,
      due_date: addDays(today, term),
      language_code: src.language_code ?? null,
      currency_code: src.currency_code,
      tax_profile_id: src.tax_profile_id ?? null,
      subject: src.subject ?? null,
      notes_internal: src.notes_internal ?? null,
      intro_text: src.intro_text ?? null,
      closing_text: src.closing_text ?? null,
      created_by: userId,
      legal_entity_id: assignment.legalEntityId,
    })
    .select("id")
    .single();
  if (error || !created) return { ok: false, error: "creation_failed" };
  const newId = String(created.id);

  const { data: items } = await supabase
    .schema("finance")
    .from("invoice_items")
    .select(
      "position, line_type, title, description, details, quantity, unit, unit_price_minor, total_net_minor, tax_rate_id, tax_rate_bps, tax_category_code, tax_minor",
    )
    .eq("invoice_id", invoiceId)
    .order("position");
  if (items?.length) {
    const { error: itemsError } = await supabase
      .schema("finance")
      .from("invoice_items")
      .insert(items.map((item) => ({ ...item, tenant_id: tenantId, invoice_id: newId })));
    if (itemsError) {
      await supabase.schema("finance").from("invoices").delete().eq("id", newId);
      return { ok: false, error: "creation_failed" };
    }
    await recomputeFinanceInvoiceTotals(newId);
  }

  revalidatePath(Routes.finance.invoicesCore);
  return { ok: true, invoiceId: newId };
}

/** Rechnungs- und Fälligkeitsdatum im Entwurf ändern. */
export async function updateInvoiceDraftDates(input: {
  invoiceId: string;
  invoiceDate?: string;
  dueDate?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false, error: "forbidden" };
  const { data: inv } = await ctx.supabase
    .schema("finance")
    .from("invoices")
    .select("id, status, invoice_date, due_date")
    .eq("id", input.invoiceId)
    .maybeSingle();
  if (!inv) return { ok: false, error: "not_found" };
  if (inv.status !== "draft") return { ok: false, error: "not_draft" };

  const invoiceDate = input.invoiceDate ?? String(inv.invoice_date);
  const dueDate = input.dueDate ?? String(inv.due_date ?? invoiceDate);
  if (!DATE.test(invoiceDate) || !DATE.test(dueDate)) return { ok: false, error: "invalid_date" };
  if (dueDate < invoiceDate) return { ok: false, error: "due_before_issue" };

  const { error } = await ctx.supabase
    .schema("finance")
    .from("invoices")
    .update({ invoice_date: invoiceDate, due_date: dueDate })
    .eq("id", input.invoiceId);
  if (error) return { ok: false, error: "save_failed" };
  revalidatePath(`${Routes.finance.invoicesCore}/${input.invoiceId}`);
  return { ok: true };
}

/**
 * Rechnungsnummer im Entwurf ändern (Umstieg: eigene laufende Nummer fortführen). Ausgestellte
 * Rechnungen behalten ihre Nummer (GoBD, Trigger trg_invoice_header_frozen).
 */
export async function updateInvoiceNumber(
  invoiceId: string,
  rawNumber: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false, error: "financeOffers.numberEdit.failed" };
  const number = rawNumber.trim().replace(/\s+/g, " ");
  if (!number || number.length > 40) return { ok: false, error: "financeOffers.numberEdit.invalid" };

  const { data: inv } = await ctx.supabase
    .schema("finance")
    .from("invoices")
    .select("id, status, invoice_number")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!inv) return { ok: false, error: "financeOffers.numberEdit.failed" };
  if (inv.status !== "draft") return { ok: false, error: "financeDocumentPage.invoiceNumberLocked" };
  if (inv.invoice_number === number) return { ok: true };

  const { data: taken } = await ctx.supabase
    .schema("finance")
    .from("invoices")
    .select("id")
    .eq("tenant_id", ctx.tenantId)
    .eq("invoice_number", number)
    .neq("id", invoiceId)
    .limit(1);
  if (taken?.length) return { ok: false, error: "financeOffers.numberEdit.taken" };

  const { error } = await ctx.supabase.schema("finance").from("invoices").update({ invoice_number: number }).eq("id", invoiceId);
  if (error) {
    return { ok: false, error: error.code === "23505" ? "financeOffers.numberEdit.taken" : "financeOffers.numberEdit.failed" };
  }
  await adoptManualNumber(ctx.supabase, "invoice", number, null, await customerSequenceContext(ctx.supabase, "invoices", invoiceId));
  revalidatePath(Routes.finance.invoicesCore);
  revalidatePath(`${Routes.finance.invoicesCore}/${invoiceId}`);
  return { ok: true };
}

/**
 * Ausgestellte, noch unbezahlte Rechnung stornieren: Status „storniert“, Nummer bleibt belegt
 * (lückenlos). Entwürfe werden gelöscht statt storniert; mit Zahlungseingang erst die Zahlung
 * zurücknehmen bzw. eine Gutschrift erstellen.
 */
export async function cancelCoreInvoice(invoiceId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false, error: "financeDocumentPage.cancelInvoice.failed" };
  const { data: inv } = await ctx.supabase
    .schema("finance")
    .from("invoices")
    .select("id, status")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!inv) return { ok: false, error: "financeDocumentPage.cancelInvoice.failed" };
  if (inv.status === "cancelled") return { ok: true };
  if (inv.status === "draft") return { ok: false, error: "financeDocumentPage.cancelInvoice.isDraft" };
  if (inv.status !== "sent") return { ok: false, error: "financeDocumentPage.cancelInvoice.hasPayments" };

  const { count } = await ctx.supabase
    .schema("finance")
    .from("invoice_payments")
    .select("id", { count: "exact", head: true })
    .eq("invoice_id", invoiceId);
  if (count) return { ok: false, error: "financeDocumentPage.cancelInvoice.hasPayments" };

  const { data: updated, error } = await ctx.supabase
    .schema("finance")
    .from("invoices")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancelled_by: ctx.userId })
    .eq("id", invoiceId)
    .eq("status", "sent")
    .select("id");
  if (error || !updated?.length) return { ok: false, error: "financeDocumentPage.cancelInvoice.failed" };
  revalidatePath(Routes.finance.invoicesCore);
  revalidatePath(`${Routes.finance.invoicesCore}/${invoiceId}`);
  return { ok: true };
}
