"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import type { FinanceDocumentCreateResult } from "@/lib/finance/finance-document-create-types";
import type { AccountsPayableStatus } from "@/lib/finance/accounts-payable-types";
import {
  parseOptionalProjectIdFromForm,
  resolveOptionalProjectIdForTenant,
} from "@/lib/finance/finance-project-allocation-tenant";
import { assertDueOnOrAfterIssue } from "@/lib/finance/finance-due-date";
import { tenantDefaultCurrencyCode } from "@/lib/finance/tenant-currency";

const VALID_STATUS: AccountsPayableStatus[] = ["draft", "open"];

export type CreateAccountsPayableInput = {
  vendor_id: string;
  vendor_invoice_number: string;
  issue_date: string;
  due_date: string;
  amount: string;
  currency_code?: string;
  status?: string;
  notes?: string | null;
  project_id?: string | null;
};

function fail(error: string): FinanceDocumentCreateResult {
  return { ok: false, error };
}

export async function createAccountsPayableFromModal(
  input: CreateAccountsPayableInput,
): Promise<FinanceDocumentCreateResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized");
  try {
    await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  } catch {
    return fail("forbidden");
  }

  const vendorId = input.vendor_id?.trim();
  const vendorInvoiceNumber = input.vendor_invoice_number?.trim();
  const issueDate = input.issue_date?.trim();
  const dueDate = input.due_date?.trim();
  const amountStr = input.amount?.trim();
  const notes = input.notes?.trim() || null;
  const projectIdRaw = parseOptionalProjectIdFromForm(input.project_id);
  const statusRaw = input.status || "open";

  if (!vendorId || !vendorInvoiceNumber || !issueDate || !dueDate || !amountStr) {
    return fail("missing_fields");
  }

  if (!assertDueOnOrAfterIssue(issueDate, dueDate).ok) {
    return fail("due_before_issue");
  }

  const totalMinor = Math.round(parseFloat(amountStr) * 100);
  if (Number.isNaN(totalMinor) || totalMinor <= 0) {
    return fail("invalid_amount");
  }

  const status: AccountsPayableStatus = VALID_STATUS.includes(statusRaw as AccountsPayableStatus)
    ? (statusRaw as AccountsPayableStatus)
    : "open";

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.tenant_id) return fail("no_tenant");

  const tenantId = profile.tenant_id;
  const resolvedProject = await resolveOptionalProjectIdForTenant(supabase, tenantId, projectIdRaw);
  if (!resolvedProject.ok) return fail("invalid_project");

  const currencyCode =
    input.currency_code?.trim() || (await tenantDefaultCurrencyCode(supabase, tenantId));

  const { data: item, error } = await supabase
    .from("finance_accounts_payable")
    .insert({
      tenant_id: tenantId,
      vendor_id: vendorId,
      project_id: resolvedProject.projectId,
      vendor_invoice_number: vendorInvoiceNumber,
      issue_date: issueDate,
      due_date: dueDate,
      currency_code: currencyCode,
      subtotal_minor: totalMinor,
      tax_minor: 0,
      total_minor: totalMinor,
      paid_minor: 0,
      remaining_minor: totalMinor,
      status,
      notes,
    })
    .select("id")
    .single();

  if (error || !item) {
    console.error("createAccountsPayableFromModal", error);
    return fail("creation_failed");
  }

  revalidatePath(Routes.finance.accountsPayable);
  revalidatePath(Routes.finance.accountsPayableDetail(item.id));
  return { ok: true, id: item.id as string };
}

export async function createAccountsPayableItem(formData: FormData) {
  const result = await createAccountsPayableFromModal({
    vendor_id: (formData.get("vendor_id") as string) ?? "",
    vendor_invoice_number: (formData.get("vendor_invoice_number") as string) ?? "",
    issue_date: (formData.get("issue_date") as string) ?? "",
    due_date: (formData.get("due_date") as string) ?? "",
    amount: (formData.get("amount") as string) ?? "",
    currency_code: (formData.get("currency_code") as string) || undefined,
    status: (formData.get("status") as string) || undefined,
    notes: (formData.get("notes") as string) || null,
    project_id: (formData.get("project_id") as string) || null,
  });

  if (!result.ok) {
    if (result.error === "unauthorized") redirect("/auth/login");
    if (result.error === "forbidden" || result.error === "no_tenant") {
      redirect("/dashboard?error=forbidden");
    }
    redirect(`${Routes.finance.accountsPayableNew}?error=${encodeURIComponent(result.error)}`);
  }

  redirect(Routes.finance.accountsPayableDetail(result.id));
}
