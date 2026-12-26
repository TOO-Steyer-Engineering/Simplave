"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { assertDueOnOrAfterIssue } from "@/lib/finance/finance-due-date";
import { Routes } from "@/lib/routes";
import { incomingInvoicesHubHref } from "@/lib/nav/module-hub-tabs";
import {
  parseOptionalProjectIdFromForm,
  resolveOptionalProjectIdForTenant,
} from "@/lib/finance/finance-project-allocation-tenant";

export async function updateAccountsPayableProjectAllocationAction(formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const apId = String(formData.get("ap_id") ?? "").trim();
  const projectIdRaw = parseOptionalProjectIdFromForm(formData.get("project_id"));

  const detail = Routes.finance.accountsPayableDetail(apId);
  if (!apId) {
    redirect(incomingInvoicesHubHref({ error: "missing_fields" }));
  }

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const resolved = await resolveOptionalProjectIdForTenant(supabase, tenantId, projectIdRaw);
  if (!resolved.ok) {
    redirect(`${detail}?error=invalid_project`);
  }

  const { error } = await supabase
    .from("finance_accounts_payable")
    .update({ project_id: resolved.projectId })
    .eq("tenant_id", tenantId)
    .eq("id", apId);

  if (error) {
    redirect(`${detail}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(Routes.finance.accountsPayable);
  revalidatePath(detail);
  redirect(`${detail}?ok=project_updated`);
}

type ApFail = { ok: false; error: string };
const AP_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AP_DATE = /^\d{4}-\d{2}-\d{2}$/;

async function apWriteContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) return null;
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  if (!profile?.tenant_id) return null;
  return { supabase, tenantId: String(profile.tenant_id) };
}

function revalidateAp(id: string, vendorId?: string | null) {
  revalidatePath(Routes.finance.accountsPayable);
  revalidatePath(Routes.finance.accountsPayableDetail(id));
  if (vendorId) revalidatePath(Routes.finance.vendor(vendorId));
}

/**
 * Eingangsrechnung bearbeiten. Solange nichts bezahlt ist, alle Felder; danach nur Projekt,
 * Bestellung und Notiz (Beträge bleiben mit den Zahlungen stimmig).
 */
export async function updateAccountsPayableEntry(input: {
  id: string;
  vendorInvoiceNumber: string;
  issueDate: string;
  dueDate: string;
  amount: string;
  currencyCode: string;
  status: "draft" | "open" | "void";
  projectId: string | null;
  purchaseOrderId: string | null;
  notes: string | null;
}): Promise<{ ok: true } | ApFail> {
  const ctx = await apWriteContext();
  if (!ctx) return { ok: false, error: "forbidden" };
  if (!AP_UUID.test(input.id)) return { ok: false, error: "missing_fields" };

  const { data: current } = await ctx.supabase
    .from("finance_accounts_payable")
    .select("id, vendor_id, paid_minor, status")
    .eq("tenant_id", ctx.tenantId)
    .eq("id", input.id)
    .maybeSingle();
  if (!current) return { ok: false, error: "missing_fields" };

  const resolvedProject = await resolveOptionalProjectIdForTenant(ctx.supabase, ctx.tenantId, input.projectId || null);
  if (!resolvedProject.ok) return { ok: false, error: "invalid_project" };
  const purchaseOrderId = input.purchaseOrderId && AP_UUID.test(input.purchaseOrderId) ? input.purchaseOrderId : null;

  const locked = Number(current.paid_minor) > 0 || current.status === "paid" || current.status === "void";
  const patch: Record<string, unknown> = {
    project_id: resolvedProject.projectId,
    purchase_order_id: purchaseOrderId,
    notes: input.notes?.trim() || null,
  };

  if (!locked) {
    const number = input.vendorInvoiceNumber.trim();
    if (!number || !AP_DATE.test(input.issueDate) || !AP_DATE.test(input.dueDate)) {
      return { ok: false, error: "missing_fields" };
    }
    if (!assertDueOnOrAfterIssue(input.issueDate, input.dueDate).ok) return { ok: false, error: "due_before_issue" };
    const raw = input.amount.trim().replace(/\s/g, "");
    const normalized = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
    const totalMinor = Math.round(Number(normalized) * 100);
    if (!Number.isFinite(totalMinor) || totalMinor <= 0) return { ok: false, error: "invalid_amount" };
    const currency = input.currencyCode.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "missing_fields" };
    Object.assign(patch, {
      vendor_invoice_number: number,
      issue_date: input.issueDate,
      due_date: input.dueDate,
      currency_code: currency,
      subtotal_minor: totalMinor,
      tax_minor: 0,
      total_minor: totalMinor,
      paid_minor: 0,
      remaining_minor: totalMinor,
      status: ["draft", "open", "void"].includes(input.status) ? input.status : "open",
    });
  }

  const { error } = await ctx.supabase
    .from("finance_accounts_payable")
    .update(patch)
    .eq("tenant_id", ctx.tenantId)
    .eq("id", input.id);
  if (error) {
    console.error("[ap] bearbeiten:", error.message);
    return { ok: false, error: "creation_failed" };
  }
  revalidateAp(input.id, current.vendor_id as string);
  return { ok: true };
}

/** Komplett bezahlt (ohne Zahlungslauf, z. B. per Überweisung schon erledigt). */
export async function markAccountsPayablePaid(id: string): Promise<{ ok: true } | ApFail> {
  const ctx = await apWriteContext();
  if (!ctx) return { ok: false, error: "forbidden" };
  const { data: current } = await ctx.supabase
    .from("finance_accounts_payable")
    .select("id, vendor_id, total_minor, status")
    .eq("tenant_id", ctx.tenantId)
    .eq("id", id)
    .maybeSingle();
  if (!current || current.status === "void") return { ok: false, error: "missing_fields" };
  const { error } = await ctx.supabase
    .from("finance_accounts_payable")
    .update({ paid_minor: current.total_minor, remaining_minor: 0, status: "paid" })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", id);
  if (error) return { ok: false, error: "creation_failed" };
  revalidateAp(id, current.vendor_id as string);
  return { ok: true };
}
