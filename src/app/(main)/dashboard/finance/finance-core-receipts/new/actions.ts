"use server";

import { redirect } from "next/navigation";
import { randomUUID } from "crypto";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";

export async function createReceipt(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const receiptNumberRaw = (formData.get("receipt_number") as string) ?? "";
  const payerName = formData.get("payer_name") as string;
  const amountStr = formData.get("amount") as string;
  const currencyCode = (formData.get("currency_code") as string) || "EUR";
  const paymentMethod = (formData.get("payment_method") as string) || "bank_transfer";
  const issueDate = (formData.get("issue_date") as string) || new Date().toISOString().split("T")[0];
  const referenceText = (formData.get("reference_text") as string) || null;

  if (!payerName || !amountStr) {
    redirect("/dashboard/finance/finance-core-receipts/new?error=missing_fields");
  }

  const amountMinor = Math.round(parseFloat(amountStr) * 100);
  if (isNaN(amountMinor) || amountMinor < 0) {
    redirect("/dashboard/finance/finance-core-receipts/new?error=invalid_amount");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();

  if (!profile?.tenant_id) {
    redirect("/dashboard?error=no_tenant");
  }

  const receiptNumber = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "receipt",
    explicitFromUser: receiptNumberRaw,
    idForFallback: randomUUID(),
    fallbackPrefix: "QU",
    siteId: null,
  });

  const { data: receipt, error } = await supabase
    .schema("finance")
    .from("receipts")
    .insert({
      tenant_id: profile.tenant_id,
      receipt_number: receiptNumber,
      payer_name: payerName,
      amount_minor: amountMinor,
      currency_code: currencyCode,
      payment_method: paymentMethod,
      issue_date: issueDate,
      reference_text: referenceText,
      status: "draft",
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !receipt) {
    console.error("Receipt creation error:", error);
    redirect("/dashboard/finance/finance-core-receipts/new?error=creation_failed");
  }

  redirect(`/dashboard/finance/finance-core-receipts/${receipt.id}`);
}

export async function finalizeReceipt(formData: FormData) {
  const { assertDocumentStageTransitionAllowed } = await import("@/lib/documents/document-stage-guards");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const id = formData.get("id") as string;
  if (!id) redirect("/dashboard/finance/finance-core-receipts");

  const { data: item } = await supabase
    .schema("finance")
    .from("receipts")
    .select("id, status")
    .eq("id", id)
    .single();

  if (!item) {
    redirect(`/dashboard/finance/finance-core-receipts/${id}?error=document_not_found`);
  }

  const guard = assertDocumentStageTransitionAllowed({
    documentType: "receipt",
    currentStatus: item.status,
    targetStatus: "finalized",
    attachments: [],
    hasSnapshot: false,
    signatureStatus: null,
  });

  if (!guard.allowed) {
    const code = guard.issues[0]?.code ?? "invalid_transition";
    redirect(`/dashboard/finance/finance-core-receipts/${id}?error=${code}`);
  }

  await supabase
    .schema("finance")
    .from("receipts")
    .update({ status: "finalized", updated_at: new Date().toISOString() })
    .eq("id", id);

  redirect(`/dashboard/finance/finance-core-receipts/${id}`);
}

export async function voidReceipt(formData: FormData) {
  const { assertDocumentStageTransitionAllowed } = await import("@/lib/documents/document-stage-guards");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const id = formData.get("id") as string;
  if (!id) redirect("/dashboard/finance/finance-core-receipts");

  const { data: item } = await supabase
    .schema("finance")
    .from("receipts")
    .select("id, status")
    .eq("id", id)
    .single();

  if (!item) {
    redirect(`/dashboard/finance/finance-core-receipts/${id}?error=document_not_found`);
  }

  const guard = assertDocumentStageTransitionAllowed({
    documentType: "receipt",
    currentStatus: item.status,
    targetStatus: "void",
    attachments: [],
    hasSnapshot: false,
    signatureStatus: null,
  });

  if (!guard.allowed) {
    const code = guard.issues[0]?.code ?? "invalid_transition";
    redirect(`/dashboard/finance/finance-core-receipts/${id}?error=${code}`);
  }

  await supabase
    .schema("finance")
    .from("receipts")
    .update({ status: "void", updated_at: new Date().toISOString() })
    .eq("id", id);

  redirect(`/dashboard/finance/finance-core-receipts/${id}`);
}
