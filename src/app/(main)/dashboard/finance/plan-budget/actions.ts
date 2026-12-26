"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import {
  isValidUuid,
  validatePlanBudgetLineInput,
} from "@/lib/finance/plan-budget-lines-validation";
import { assertPlanBudgetScenarioInTenant } from "@/lib/finance/plan-budget-scenarios-service";
import { finanzenHubHref } from "@/lib/nav/module-hub-tabs";

const EUR_FRACTION = 2;

function planBudgetHub(extra?: Record<string, string | undefined>): string {
  return finanzenHubHref("planBudget", extra);
}

function revalidatePlanBudget() {
  revalidatePath(Routes.finance.root);
  revalidatePath(Routes.finance.planBudget);
}

async function assertLegalEntityInTenant(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  legalEntityId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("hr_core_legal_entities")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("id", legalEntityId)
    .maybeSingle();
  if (error) return false;
  return data != null;
}

async function assertProjectInTenant(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  projectId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("projects")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("id", projectId)
    .maybeSingle();
  if (error) return false;
  return data != null;
}

async function assertCostCenterInTenant(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  costCenterId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("cost_centers")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("id", costCenterId)
    .maybeSingle();
  if (error) return false;
  return data != null;
}

export async function createPlanBudgetLineAction(formData: FormData): Promise<void> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const scenarioId = String(formData.get("scenario_id") ?? "").trim();
  if (!isValidUuid(scenarioId)) {
    redirect(planBudgetHub({ error: "invalid_scenario" }));
  }
  if (!(await assertPlanBudgetScenarioInTenant(supabase, tenantId, scenarioId))) {
    redirect(planBudgetHub({ error: "invalid_scenario" }));
  }

  const validated = validatePlanBudgetLineInput({
    periodYearMonth: String(formData.get("period_year_month") ?? ""),
    legalEntityId: String(formData.get("legal_entity_id") ?? ""),
    projectId: formData.get("project_id")?.toString() ?? null,
    costCenterId: formData.get("cost_center_id")?.toString() ?? null,
    amountRevenueMajorStr: String(formData.get("amount_revenue_major") ?? ""),
    amountExpenseMajorStr: String(formData.get("amount_expense_major") ?? ""),
    currencyCode: String(formData.get("currency_code") ?? "EUR"),
    notes: formData.get("notes")?.toString() ?? null,
    currencyFractionDigits: EUR_FRACTION,
  });

  if (!validated.ok) {
    redirect(planBudgetHub({ error: validated.code, scenarioId }));
  }

  const v = validated.value;
  if (!(await assertLegalEntityInTenant(supabase, tenantId, v.legalEntityId))) {
    redirect(planBudgetHub({ error: "dimension_mismatch" }));
  }
  if (v.projectId && !(await assertProjectInTenant(supabase, tenantId, v.projectId))) {
    redirect(planBudgetHub({ error: "dimension_mismatch" }));
  }
  if (v.costCenterId && !(await assertCostCenterInTenant(supabase, tenantId, v.costCenterId))) {
    redirect(planBudgetHub({ error: "dimension_mismatch" }));
  }

  const { error } = await supabase.from("finance_plan_budget_lines").insert({
    tenant_id: tenantId,
    scenario_id: scenarioId,
    period_start: v.periodStart,
    legal_entity_id: v.legalEntityId,
    project_id: v.projectId,
    cost_center_id: v.costCenterId,
    plan_amount_minor: Number(v.planAmountMinor),
    currency_code: v.currencyCode,
    notes: v.notes,
  });

  if (error) {
    console.error("createPlanBudgetLineAction", error);
    const code = error.code === "23505" ? "duplicate_plan_line" : "save_failed";
    redirect(planBudgetHub({ error: code, scenarioId }));
  }
  revalidatePlanBudget();
  redirect(planBudgetHub({ saved: "1", scenarioId }));
}

export async function updatePlanBudgetLineAction(formData: FormData): Promise<void> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const id = String(formData.get("id") ?? "").trim();
  if (!isValidUuid(id)) {
    redirect(planBudgetHub({ error: "invalid_id" }));
  }

  const scenarioId = String(formData.get("scenario_id") ?? "").trim();
  const scenarioExtra = isValidUuid(scenarioId) ? { scenarioId } : {};

  const validated = validatePlanBudgetLineInput({
    periodYearMonth: String(formData.get("period_year_month") ?? ""),
    legalEntityId: String(formData.get("legal_entity_id") ?? ""),
    projectId: formData.get("project_id")?.toString() ?? null,
    costCenterId: formData.get("cost_center_id")?.toString() ?? null,
    amountRevenueMajorStr: String(formData.get("amount_revenue_major") ?? ""),
    amountExpenseMajorStr: String(formData.get("amount_expense_major") ?? ""),
    currencyCode: String(formData.get("currency_code") ?? "EUR"),
    notes: formData.get("notes")?.toString() ?? null,
    currencyFractionDigits: EUR_FRACTION,
  });

  if (!validated.ok) {
    redirect(planBudgetHub({ error: validated.code, ...scenarioExtra }));
  }

  const v = validated.value;
  if (!(await assertLegalEntityInTenant(supabase, tenantId, v.legalEntityId))) {
    redirect(planBudgetHub({ error: "dimension_mismatch", ...scenarioExtra }));
  }
  if (v.projectId && !(await assertProjectInTenant(supabase, tenantId, v.projectId))) {
    redirect(planBudgetHub({ error: "dimension_mismatch", ...scenarioExtra }));
  }
  if (v.costCenterId && !(await assertCostCenterInTenant(supabase, tenantId, v.costCenterId))) {
    redirect(planBudgetHub({ error: "dimension_mismatch", ...scenarioExtra }));
  }

  const { error } = await supabase
    .from("finance_plan_budget_lines")
    .update({
      period_start: v.periodStart,
      legal_entity_id: v.legalEntityId,
      project_id: v.projectId,
      cost_center_id: v.costCenterId,
      plan_amount_minor: Number(v.planAmountMinor),
      currency_code: v.currencyCode,
      notes: v.notes,
    })
    .eq("id", id)
    .eq("tenant_id", tenantId);

  if (error) {
    console.error("updatePlanBudgetLineAction", error);
    const code = error.code === "23505" ? "duplicate_plan_line" : "save_failed";
    redirect(planBudgetHub({ error: code, ...scenarioExtra }));
  }
  revalidatePlanBudget();
  redirect(planBudgetHub({ updated: "1", ...scenarioExtra }));
}

export async function createPlanBudgetScenarioAction(formData: FormData): Promise<void> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const name = String(formData.get("new_scenario_name") ?? "").trim();
  if (name.length < 1 || name.length > 200) {
    redirect(planBudgetHub({ error: "invalid_scenario_name" }));
  }

  const { data: inserted, error } = await supabase
    .from("finance_plan_budget_scenarios")
    .insert({
      tenant_id: tenantId,
      name,
      is_default: false,
      sort_order: 100,
    })
    .select("id")
    .single();

  if (error || !inserted?.id) {
    console.error("createPlanBudgetScenarioAction", error);
    const code = error?.code === "23505" ? "duplicate_scenario_name" : "save_failed";
    redirect(planBudgetHub({ error: code }));
  }

  revalidatePlanBudget();
  redirect(planBudgetHub({ scenarioId: inserted.id, scenarioCreated: "1" }));
}

export async function deletePlanBudgetLineAction(formData: FormData): Promise<void> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const id = String(formData.get("id") ?? "").trim();
  if (!isValidUuid(id)) {
    redirect(planBudgetHub({ error: "invalid_id" }));
  }

  const scenarioId = String(formData.get("scenario_id") ?? "").trim();
  const scenarioExtra = isValidUuid(scenarioId) ? { scenarioId } : {};

  const { error } = await supabase.from("finance_plan_budget_lines").delete().eq("id", id);
  if (error) {
    console.error("deletePlanBudgetLineAction", error);
    redirect(planBudgetHub({ error: "delete_failed", ...scenarioExtra }));
  }
  revalidatePlanBudget();
  redirect(planBudgetHub({ deleted: "1", ...scenarioExtra }));
}
