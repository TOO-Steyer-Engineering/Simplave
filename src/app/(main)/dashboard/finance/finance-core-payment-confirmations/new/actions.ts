"use server";

import { redirect } from "next/navigation";
import { randomUUID } from "crypto";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";

export async function createPaymentConfirmation(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const confirmationNumberRaw = (formData.get("confirmation_number") as string) ?? "";
  const payerName = formData.get("payer_name") as string;
  const amountStr = formData.get("amount") as string;
  const currencyCode = (formData.get("currency_code") as string) || "EUR";
  const paymentMethod = (formData.get("payment_method") as string) || "bank_transfer";
  const paymentDate = (formData.get("payment_date") as string) || new Date().toISOString().split("T")[0];
  const referenceText = (formData.get("reference_text") as string) || null;
  const notesInternal = (formData.get("notes_internal") as string) || null;

  if (!payerName || !amountStr) {
    redirect("/dashboard/finance/finance-core-payment-confirmations/new?error=missing_fields");
  }

  const amountMinor = Math.round(parseFloat(amountStr) * 100);
  if (isNaN(amountMinor) || amountMinor < 0) {
    redirect("/dashboard/finance/finance-core-payment-confirmations/new?error=invalid_amount");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();

  if (!profile?.tenant_id) {
    redirect("/dashboard?error=no_tenant");
  }

  const confirmationNumber = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "payment_confirmation",
    explicitFromUser: confirmationNumberRaw,
    idForFallback: randomUUID(),
    fallbackPrefix: "ZB",
    siteId: null,
  });

  const { data: item, error } = await supabase
    .schema("finance")
    .from("payment_confirmations")
    .insert({
      tenant_id: profile.tenant_id,
      confirmation_number: confirmationNumber,
      payer_name: payerName,
      amount_minor: amountMinor,
      currency_code: currencyCode,
      payment_method: paymentMethod,
      payment_date: paymentDate,
      reference_text: referenceText,
      notes_internal: notesInternal,
      status: "draft",
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !item) {
    console.error("Payment confirmation creation error:", error);
    redirect("/dashboard/finance/finance-core-payment-confirmations/new?error=creation_failed");
  }

  redirect(`/dashboard/finance/finance-core-payment-confirmations/${item.id}`);
}

export async function confirmPaymentConfirmation(formData: FormData) {
  const { assertDocumentStageTransitionAllowed } = await import("@/lib/documents/document-stage-guards");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const id = formData.get("id") as string;
  if (!id) redirect("/dashboard/finance/finance-core-payment-confirmations");

  const { data: item } = await supabase
    .schema("finance")
    .from("payment_confirmations")
    .select("id, status")
    .eq("id", id)
    .single();

  if (!item) {
    redirect(`/dashboard/finance/finance-core-payment-confirmations/${id}?error=document_not_found`);
  }

  const guard = assertDocumentStageTransitionAllowed({
    documentType: "payment_confirmation",
    currentStatus: item.status,
    targetStatus: "confirmed",
    attachments: [],
    hasSnapshot: false,
    signatureStatus: null,
  });

  if (!guard.allowed) {
    const code = guard.issues[0]?.code ?? "invalid_transition";
    redirect(`/dashboard/finance/finance-core-payment-confirmations/${id}?error=${code}`);
  }

  await supabase
    .schema("finance")
    .from("payment_confirmations")
    .update({
      status: "confirmed",
      confirmed_by: user.id,
      confirmed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  redirect(`/dashboard/finance/finance-core-payment-confirmations/${id}`);
}

export async function voidPaymentConfirmation(formData: FormData) {
  const { assertDocumentStageTransitionAllowed } = await import("@/lib/documents/document-stage-guards");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const id = formData.get("id") as string;
  if (!id) redirect("/dashboard/finance/finance-core-payment-confirmations");

  const { data: item } = await supabase
    .schema("finance")
    .from("payment_confirmations")
    .select("id, status")
    .eq("id", id)
    .single();

  if (!item) {
    redirect(`/dashboard/finance/finance-core-payment-confirmations/${id}?error=document_not_found`);
  }

  const guard = assertDocumentStageTransitionAllowed({
    documentType: "payment_confirmation",
    currentStatus: item.status,
    targetStatus: "void",
    attachments: [],
    hasSnapshot: false,
    signatureStatus: null,
  });

  if (!guard.allowed) {
    const code = guard.issues[0]?.code ?? "invalid_transition";
    redirect(`/dashboard/finance/finance-core-payment-confirmations/${id}?error=${code}`);
  }

  await supabase
    .schema("finance")
    .from("payment_confirmations")
    .update({ status: "void", updated_at: new Date().toISOString() })
    .eq("id", id);

  redirect(`/dashboard/finance/finance-core-payment-confirmations/${id}`);
}
