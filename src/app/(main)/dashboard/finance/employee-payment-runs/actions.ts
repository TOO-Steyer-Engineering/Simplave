"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import {
  getEmployeePaymentRunWithItemsById,
  isEmployeePaymentRunStatus,
  type EmployeePaymentRunStatus,
} from "@/lib/finance/employee-payment-run-read-model";
import {
  canEditEmployeePaymentRunItems,
  isEmployeePaymentRunTransitionAllowed,
  parseMajorAmountToMinorUnits,
} from "@/lib/finance/employee-payment-run-workflow";
import { validateCanonicalTransitionReadiness } from "@/lib/finance/employee-payment-run-fepr5-readiness";
import {
  parseOptionalProjectIdFromForm,
  resolveOptionalProjectIdForTenant,
} from "@/lib/finance/finance-project-allocation-tenant";

async function getTenantAndUser(supabase: Awaited<ReturnType<typeof createClient>>): Promise<{
  tenantId: string;
  userId: string | null;
}> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  if (!profile?.tenant_id) redirect("/dashboard?error=no_tenant");
  return { tenantId: profile.tenant_id, userId: user.id };
}

function normalizeCurrencyCode(raw: string): string | null {
  const u = raw.trim().toUpperCase();
  if (u.length !== 3) return null;
  return u;
}

export async function createEmployeePaymentRunAction(formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const { tenantId, userId } = await getTenantAndUser(supabase);

  const runNumber = String(formData.get("run_number") ?? "").trim();
  const legalEntityId = String(formData.get("legal_entity_id") ?? "").trim();
  const coveredStart = String(formData.get("covered_period_start") ?? "").trim();
  const coveredEnd = String(formData.get("covered_period_end") ?? "").trim();
  const currencyRaw = String(formData.get("currency_code") ?? "EUR");
  const paymentDateRaw = String(formData.get("payment_date") ?? "").trim();
  const notesRaw = String(formData.get("notes") ?? "").trim();

  const currency = normalizeCurrencyCode(currencyRaw);
  const base = Routes.finance.employeePaymentRunsNew;

  if (!runNumber || !legalEntityId || !coveredStart || !coveredEnd) {
    redirect(`${base}?error=missing_fields`);
  }
  if (!currency) {
    redirect(`${base}?error=invalid_currency`);
  }
  if (coveredStart > coveredEnd) {
    redirect(`${base}?error=invalid_period`);
  }

  const { data: inserted, error } = await supabase
    .from("employee_payment_runs")
    .insert({
      tenant_id: tenantId,
      legal_entity_id: legalEntityId,
      run_number: runNumber,
      status: "draft" satisfies EmployeePaymentRunStatus,
      covered_period_start: coveredStart,
      covered_period_end: coveredEnd,
      payment_date: paymentDateRaw === "" ? null : paymentDateRaw,
      currency_code: currency,
      notes: notesRaw === "" ? null : notesRaw,
      created_by: userId,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      redirect(`${base}?error=duplicate_run_number`);
    }
    redirect(`${base}?error=${encodeURIComponent(error.message)}`);
  }

  const id = inserted?.id as string | undefined;
  if (!id) redirect(`${base}?error=create_failed`);

  revalidatePath(Routes.finance.employeePaymentRuns);
  redirect(Routes.finance.employeePaymentRun(id));
}

export async function transitionEmployeePaymentRunStatusAction(formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const { tenantId } = await getTenantAndUser(supabase);

  const runId = String(formData.get("run_id") ?? "").trim();
  const toRaw = String(formData.get("to_status") ?? "").trim();

  const detail = Routes.finance.employeePaymentRun(runId);

  if (!runId || !toRaw) {
    redirect(`${detail}?error=missing_fields`);
  }
  if (!isEmployeePaymentRunStatus(toRaw)) {
    redirect(`${detail}?error=invalid_status`);
  }

  const { run, load_error } = await getEmployeePaymentRunWithItemsById(supabase, tenantId, runId);
  if (load_error) {
    redirect(`${detail}?error=${encodeURIComponent(load_error)}`);
  }
  if (!run) {
    redirect(`${Routes.finance.employeePaymentRuns}?error=not_found`);
  }

  if (!isEmployeePaymentRunTransitionAllowed(run.status, toRaw)) {
    redirect(`${detail}?error=transition_not_allowed`);
  }

  const readiness = validateCanonicalTransitionReadiness(run, toRaw);
  if (!readiness.ok) {
    redirect(`${detail}?error=${readiness.reason}`);
  }

  const { error } = await supabase
    .from("employee_payment_runs")
    .update({ status: toRaw })
    .eq("tenant_id", tenantId)
    .eq("id", runId);

  if (error) {
    redirect(`${detail}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(Routes.finance.employeePaymentRuns);
  revalidatePath(detail);
  redirect(`${detail}?ok=transition`);
}

export async function addEmployeePaymentRunItemAction(formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const { tenantId } = await getTenantAndUser(supabase);

  const runId = String(formData.get("run_id") ?? "").trim();
  const employeeId = String(formData.get("employee_id") ?? "").trim();
  const amountMajor = String(formData.get("amount_major") ?? "");
  const hrRef = String(formData.get("hr_source_reference") ?? "").trim();
  const projectIdRaw = parseOptionalProjectIdFromForm(formData.get("project_id"));

  const detail = Routes.finance.employeePaymentRun(runId);

  if (!runId || !employeeId) {
    redirect(`${detail}?error=missing_fields`);
  }

  const parsed = parseMajorAmountToMinorUnits(amountMajor);
  if (!parsed.ok) {
    redirect(`${detail}?error=${parsed.code}`);
  }

  const { run, load_error } = await getEmployeePaymentRunWithItemsById(supabase, tenantId, runId);
  if (load_error) {
    redirect(`${detail}?error=${encodeURIComponent(load_error)}`);
  }
  if (!run) {
    redirect(`${Routes.finance.employeePaymentRuns}?error=not_found`);
  }
  if (!canEditEmployeePaymentRunItems(run.status)) {
    redirect(`${detail}?error=items_locked`);
  }

  const resolvedProject = await resolveOptionalProjectIdForTenant(supabase, tenantId, projectIdRaw);
  if (!resolvedProject.ok) {
    redirect(`${detail}?error=invalid_project`);
  }

  const { error } = await supabase.from("employee_payment_run_items").insert({
    tenant_id: tenantId,
    run_id: runId,
    employee_id: employeeId,
    amount_minor: parsed.minor.toString(),
    currency_code: run.currency_code,
    line_status: "included",
    hr_source_reference: hrRef === "" ? null : hrRef,
    project_id: resolvedProject.projectId,
  });

  if (error) {
    redirect(`${detail}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(Routes.finance.employeePaymentRuns);
  revalidatePath(detail);
  redirect(`${detail}?ok=item_added`);
}

export async function voidEmployeePaymentRunItemAction(formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const { tenantId } = await getTenantAndUser(supabase);

  const runId = String(formData.get("run_id") ?? "").trim();
  const itemId = String(formData.get("item_id") ?? "").trim();
  const detail = Routes.finance.employeePaymentRun(runId);

  if (!runId || !itemId) {
    redirect(`${detail}?error=missing_fields`);
  }

  const { run, load_error } = await getEmployeePaymentRunWithItemsById(supabase, tenantId, runId);
  if (load_error) {
    redirect(`${detail}?error=${encodeURIComponent(load_error)}`);
  }
  if (!run) {
    redirect(`${Routes.finance.employeePaymentRuns}?error=not_found`);
  }
  if (!canEditEmployeePaymentRunItems(run.status)) {
    redirect(`${detail}?error=items_locked`);
  }

  const { error } = await supabase
    .from("employee_payment_run_items")
    .update({ line_status: "voided" })
    .eq("tenant_id", tenantId)
    .eq("run_id", runId)
    .eq("id", itemId);

  if (error) {
    redirect(`${detail}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(Routes.finance.employeePaymentRuns);
  revalidatePath(detail);
  redirect(`${detail}?ok=item_voided`);
}

export async function updateEmployeePaymentRunItemProjectAction(formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const { tenantId } = await getTenantAndUser(supabase);

  const runId = String(formData.get("run_id") ?? "").trim();
  const itemId = String(formData.get("item_id") ?? "").trim();
  const projectIdRaw = parseOptionalProjectIdFromForm(formData.get("project_id"));

  const detail = Routes.finance.employeePaymentRun(runId);

  if (!runId || !itemId) {
    redirect(`${detail}?error=missing_fields`);
  }

  const resolvedProject = await resolveOptionalProjectIdForTenant(supabase, tenantId, projectIdRaw);
  if (!resolvedProject.ok) {
    redirect(`${detail}?error=invalid_project`);
  }

  const { run, load_error } = await getEmployeePaymentRunWithItemsById(supabase, tenantId, runId);
  if (load_error) {
    redirect(`${detail}?error=${encodeURIComponent(load_error)}`);
  }
  if (!run) {
    redirect(`${Routes.finance.employeePaymentRuns}?error=not_found`);
  }
  if (!canEditEmployeePaymentRunItems(run.status)) {
    redirect(`${detail}?error=items_locked`);
  }

  const line = run.items.find((i) => i.id === itemId);
  if (!line || line.line_status !== "included") {
    redirect(`${detail}?error=item_not_editable`);
  }

  const { error } = await supabase
    .from("employee_payment_run_items")
    .update({ project_id: resolvedProject.projectId })
    .eq("tenant_id", tenantId)
    .eq("run_id", runId)
    .eq("id", itemId);

  if (error) {
    redirect(`${detail}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(Routes.finance.employeePaymentRuns);
  revalidatePath(detail);
  redirect(`${detail}?ok=item_project_updated`);
}
