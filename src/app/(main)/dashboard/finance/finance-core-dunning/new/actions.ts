"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";
import { randomUUID } from "crypto";

export async function createDunningNotice(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const invoiceId = (formData.get("invoice_id") as string)?.trim();
  const levelStr = (formData.get("dunning_level") as string)?.trim() || "1";
  // 0 = Zahlungserinnerung, 1–3 = Mahnstufe.
  const parsedLevel = Number.parseInt(levelStr, 10);
  const dunningLevel = Number.isNaN(parsedLevel) ? 1 : Math.min(3, Math.max(0, parsedLevel));
  const dueDate = (formData.get("due_date") as string)?.trim() || new Date().toISOString().split("T")[0];
  const issueDate = (formData.get("issue_date") as string)?.trim() || new Date().toISOString().split("T")[0];
  const outstandingStr = (formData.get("outstanding_amount") as string)?.trim();
  const feeStr = (formData.get("fee_amount") as string)?.trim();
  const notesInternal = (formData.get("notes_internal") as string)?.trim() || null;
  const dunningNumberRaw = (formData.get("dunning_number") as string)?.trim() || "";

  if (!invoiceId) {
    redirect("/dashboard/finance/finance-core-dunning/new?error=invoice_required");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();

  if (!profile?.tenant_id) {
    redirect("/dashboard?error=no_tenant");
  }

  const { data: inv, error: invErr } = await supabase
    .schema("finance")
    .from("invoices")
    .select("id, tenant_id, customer_id, currency_code, total_gross_minor")
    .eq("id", invoiceId)
    .single();

  if (invErr || !inv || inv.tenant_id !== profile.tenant_id) {
    redirect(`/dashboard/finance/finance-core-dunning/new?error=invoice_not_found&invoice_id=${encodeURIComponent(invoiceId)}`);
  }

  const outstandingMinor =
    outstandingStr !== "" && !Number.isNaN(parseFloat(outstandingStr))
      ? Math.round(parseFloat(outstandingStr) * 100)
      : Number(inv.total_gross_minor ?? 0);
  const feeMinor =
    feeStr !== "" && !Number.isNaN(parseFloat(feeStr)) ? Math.round(parseFloat(feeStr) * 100) : 0;

  const seed = randomUUID();
  const dunningNumber = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "dunning",
    explicitFromUser: dunningNumberRaw,
    idForFallback: seed,
    fallbackPrefix: "MAH",
    siteId: null,
  });

  const { data: row, error } = await supabase
    .schema("finance")
    .from("dunning_notices")
    .insert({
      tenant_id: profile.tenant_id,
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
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !row) {
    console.error("Dunning creation error:", error);
    redirect(`/dashboard/finance/finance-core-dunning/new?error=creation_failed&invoice_id=${encodeURIComponent(invoiceId)}`);
  }

  revalidatePath("/dashboard/finance/finance-core-dunning");
  redirect(`/dashboard/finance/finance-core-dunning/${row.id}`);
}
