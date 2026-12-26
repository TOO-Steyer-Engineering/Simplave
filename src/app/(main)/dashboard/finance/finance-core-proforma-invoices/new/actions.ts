"use server";

import { redirect } from "next/navigation";
import { randomUUID } from "crypto";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";

export async function createProformaInvoice(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const customerId = (formData.get("customer_id") as string)?.trim();
  const proformaNumberRaw = (formData.get("proforma_number") as string)?.trim() || "";
  const amountStr = (formData.get("amount") as string)?.trim();
  const currencyCode = ((formData.get("currency_code") as string) || "EUR").trim();
  const issueDate = (formData.get("issue_date") as string)?.trim() || new Date().toISOString().split("T")[0];
  const validUntilRaw = (formData.get("valid_until") as string)?.trim();
  const validUntil = validUntilRaw && validUntilRaw.length > 0 ? validUntilRaw : null;
  const notesInternal = (formData.get("notes_internal") as string)?.trim() || null;

  if (!customerId || !amountStr) {
    redirect("/dashboard/finance/finance-core-proforma-invoices/new?error=missing_fields");
  }

  const totalAmountMinor = Math.round(parseFloat(amountStr) * 100);
  if (Number.isNaN(totalAmountMinor) || totalAmountMinor < 0) {
    redirect("/dashboard/finance/finance-core-proforma-invoices/new?error=invalid_amount");
  }

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  if (!profile?.tenant_id) {
    redirect("/dashboard?error=no_tenant");
  }

  const { data: customer } = await supabase
    .schema("finance")
    .from("customers")
    .select("id, name, tenant_id")
    .eq("id", customerId)
    .single();

  if (!customer || customer.tenant_id !== profile.tenant_id) {
    redirect("/dashboard/finance/finance-core-proforma-invoices/new?error=customer_required");
  }

  const proformaNumber = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "proforma_invoice",
    explicitFromUser: proformaNumberRaw,
    idForFallback: randomUUID(),
    fallbackPrefix: "PRO",
    siteId: null,
  });

  const { data: row, error } = await supabase
    .schema("finance")
    .from("proforma_invoices")
    .insert({
      tenant_id: profile.tenant_id,
      proforma_number: proformaNumber,
      status: "draft",
      customer_id: customerId,
      customer_name: customer.name,
      total_amount_minor: totalAmountMinor,
      currency_code: currencyCode,
      issue_date: issueDate,
      valid_until: validUntil,
      notes_internal: notesInternal,
    })
    .select("id")
    .single();

  if (error || !row) {
    console.error("Proforma creation error:", error);
    redirect("/dashboard/finance/finance-core-proforma-invoices/new?error=creation_failed");
  }

  redirect(`/dashboard/finance/finance-core-proforma-invoices/${row.id}`);
}
