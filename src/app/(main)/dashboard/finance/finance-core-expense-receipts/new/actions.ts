"use server";

import { redirect } from "next/navigation";
import { randomUUID } from "crypto";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";

export async function createExpenseReceipt(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const expenseNumberRaw = (formData.get("expense_number") as string) ?? "";
  const title = formData.get("title") as string;
  const amountStr = formData.get("amount") as string;
  const currencyCode = (formData.get("currency_code") as string) || "EUR";
  const expenseDate = (formData.get("expense_date") as string) || new Date().toISOString().split("T")[0];
  const category = (formData.get("category") as string) || "other";
  const vendorName = (formData.get("vendor_name") as string) || null;
  const notesInternal = (formData.get("notes_internal") as string) || null;

  if (!title || !amountStr) {
    redirect("/dashboard/finance/finance-core-expense-receipts/new?error=missing_fields");
  }

  const amountMinor = Math.round(parseFloat(amountStr) * 100);
  if (isNaN(amountMinor) || amountMinor < 0) {
    redirect("/dashboard/finance/finance-core-expense-receipts/new?error=invalid_amount");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();

  if (!profile?.tenant_id) {
    redirect("/dashboard?error=no_tenant");
  }

  const expenseNumber = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "expense_receipt",
    explicitFromUser: expenseNumberRaw,
    idForFallback: randomUUID(),
    fallbackPrefix: "SP",
    siteId: null,
  });

  const { data: item, error } = await supabase
    .schema("finance")
    .from("expense_receipts")
    .insert({
      tenant_id: profile.tenant_id,
      expense_number: expenseNumber,
      title,
      amount_minor: amountMinor,
      currency_code: currencyCode,
      expense_date: expenseDate,
      category,
      vendor_name: vendorName,
      notes_internal: notesInternal,
      status: "draft",
      submitted_by: user.id,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !item) {
    console.error("Expense receipt creation error:", error);
    redirect("/dashboard/finance/finance-core-expense-receipts/new?error=creation_failed");
  }

  redirect(`/dashboard/finance/finance-core-expense-receipts/${item.id}`);
}

export async function submitExpenseReceipt(formData: FormData) {
  const { assertDocumentStageTransitionAllowed } = await import("@/lib/documents/document-stage-guards");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const id = formData.get("id") as string;
  if (!id) redirect("/dashboard/finance/finance-core-expense-receipts");

  const { data: item } = await supabase
    .schema("finance")
    .from("expense_receipts")
    .select("id, status")
    .eq("id", id)
    .single();

  if (!item) {
    redirect(`/dashboard/finance/finance-core-expense-receipts/${id}?error=document_not_found`);
  }

  const guard = assertDocumentStageTransitionAllowed({
    documentType: "expense_receipt",
    currentStatus: item.status,
    targetStatus: "submitted",
    attachments: [],
    hasSnapshot: false,
    signatureStatus: null,
  });

  if (!guard.allowed) {
    const code = guard.issues[0]?.code ?? "invalid_transition";
    redirect(`/dashboard/finance/finance-core-expense-receipts/${id}?error=${code}`);
  }

  await supabase
    .schema("finance")
    .from("expense_receipts")
    .update({ status: "submitted", submitted_by: user.id, updated_at: new Date().toISOString() })
    .eq("id", id);

  redirect(`/dashboard/finance/finance-core-expense-receipts/${id}`);
}

export async function approveExpenseReceipt(formData: FormData) {
  const { assertDocumentStageTransitionAllowed } = await import("@/lib/documents/document-stage-guards");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const id = formData.get("id") as string;
  if (!id) redirect("/dashboard/finance/finance-core-expense-receipts");

  const { data: item } = await supabase
    .schema("finance")
    .from("expense_receipts")
    .select("id, status")
    .eq("id", id)
    .single();

  if (!item) {
    redirect(`/dashboard/finance/finance-core-expense-receipts/${id}?error=document_not_found`);
  }

  const guard = assertDocumentStageTransitionAllowed({
    documentType: "expense_receipt",
    currentStatus: item.status,
    targetStatus: "approved",
    attachments: [],
    hasSnapshot: false,
    signatureStatus: null,
  });

  if (!guard.allowed) {
    const code = guard.issues[0]?.code ?? "invalid_transition";
    redirect(`/dashboard/finance/finance-core-expense-receipts/${id}?error=${code}`);
  }

  await supabase
    .schema("finance")
    .from("expense_receipts")
    .update({
      status: "approved",
      approved_by: user.id,
      approved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  redirect(`/dashboard/finance/finance-core-expense-receipts/${id}`);
}

export async function voidExpenseReceipt(formData: FormData) {
  const { assertDocumentStageTransitionAllowed } = await import("@/lib/documents/document-stage-guards");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const id = formData.get("id") as string;
  if (!id) redirect("/dashboard/finance/finance-core-expense-receipts");

  const { data: item } = await supabase
    .schema("finance")
    .from("expense_receipts")
    .select("id, status")
    .eq("id", id)
    .single();

  if (!item) {
    redirect(`/dashboard/finance/finance-core-expense-receipts/${id}?error=document_not_found`);
  }

  const guard = assertDocumentStageTransitionAllowed({
    documentType: "expense_receipt",
    currentStatus: item.status,
    targetStatus: "void",
    attachments: [],
    hasSnapshot: false,
    signatureStatus: null,
  });

  if (!guard.allowed) {
    const code = guard.issues[0]?.code ?? "invalid_transition";
    redirect(`/dashboard/finance/finance-core-expense-receipts/${id}?error=${code}`);
  }

  await supabase
    .schema("finance")
    .from("expense_receipts")
    .update({ status: "void", updated_at: new Date().toISOString() })
    .eq("id", id);

  redirect(`/dashboard/finance/finance-core-expense-receipts/${id}`);
}
