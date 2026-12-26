"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";
import { parseMajorAmountToMinor, tenantDefaultCurrencyCode } from "@/lib/finance/tenant-currency";
import { randomUUID } from "crypto";

export async function createCreditNote(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const customerId = (formData.get("customer_id") as string)?.trim();
  const invoiceIdRaw = (formData.get("invoice_id") as string)?.trim();
  const invoiceId = invoiceIdRaw && invoiceIdRaw.length > 0 ? invoiceIdRaw : null;
  const reason = (formData.get("reason") as string)?.trim() || null;
  const creditNoteNumberRaw = (formData.get("credit_note_number") as string)?.trim() || "";
  const amountRaw = (formData.get("amount") as string)?.trim() || "";

  if (!customerId) {
    redirect("/dashboard/finance/finance-core-credit-notes/new?error=customer_required");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();

  if (!profile?.tenant_id) {
    redirect("/dashboard?error=no_tenant");
  }

  if (invoiceId) {
    const { data: inv, error: invErr } = await supabase
      .schema("finance")
      .from("invoices")
      .select("id, tenant_id, customer_id, currency_code, total_net_minor, total_gross_minor")
      .eq("id", invoiceId)
      .single();
    if (invErr || !inv || inv.tenant_id !== profile.tenant_id) {
      redirect("/dashboard/finance/finance-core-credit-notes/new?error=invoice_not_found");
    }
    if (inv.customer_id !== customerId) {
      redirect("/dashboard/finance/finance-core-credit-notes/new?error=invoice_customer_mismatch");
    }
  }

  const seed = randomUUID();
  const creditNoteNumber = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "credit_note",
    explicitFromUser: creditNoteNumberRaw,
    idForFallback: seed,
    fallbackPrefix: "GS",
    siteId: null,
  });

  let currencyCode = await tenantDefaultCurrencyCode(supabase, profile.tenant_id);
  let netMinor = 0;
  let grossMinor = 0;
  if (invoiceId) {
    const { data: inv } = await supabase
      .schema("finance")
      .from("invoices")
      .select("currency_code, total_net_minor, total_gross_minor")
      .eq("id", invoiceId)
      .maybeSingle();
    if (inv?.currency_code) currencyCode = inv.currency_code as string;
    netMinor = Number(inv?.total_net_minor ?? 0);
    grossMinor = Number(inv?.total_gross_minor ?? 0);
  }
  const amountMinor = parseMajorAmountToMinor(amountRaw);
  if (amountMinor != null) {
    netMinor = amountMinor;
    grossMinor = amountMinor;
  }

  const { data: row, error } = await supabase
    .schema("finance")
    .from("credit_notes")
    .insert({
      tenant_id: profile.tenant_id,
      credit_note_number: creditNoteNumber,
      status: "draft",
      customer_id: customerId,
      invoice_id: invoiceId,
      currency_code: currencyCode,
      total_net_minor: netMinor,
      total_gross_minor: grossMinor,
      reason,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !row) {
    console.error("Credit note creation error:", error);
    redirect("/dashboard/finance/finance-core-credit-notes/new?error=creation_failed");
  }

  revalidatePath("/dashboard/finance/finance-core-credit-notes");
  redirect(`/dashboard/finance/finance-core-credit-notes/${row.id}`);
}
