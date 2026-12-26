"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import { hasPlusAdmin } from "@/lib/plus/adminGate";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { evaluateSetupWizardCompletion } from "@/lib/setup/evaluate-setup-wizard-completion.server";
import {
  allRequiredTasksDone,
  markTaskCompleted,
  markTaskSkipped,
} from "@/lib/setup/setup-wizard-progress";
import {
  loadSetupWizardProgress,
  saveSetupWizardProgress,
} from "@/lib/setup/setup-wizard-progress.server";
import { buildWizardTaskResolution } from "@/lib/setup/setup-wizard-task-status";
import { getWizardTaskById } from "@/lib/setup-wizard-registry";

type ActionResult = { ok: true } | { ok: false; error: string };

async function requireWizardContext(): Promise<
  { supabase: Awaited<ReturnType<typeof createClient>>; tenantId: string } | { error: string }
> {
  if (!(await hasPlusAdmin().catch(() => false))) return { error: "forbidden" };
  const tenantId = await getSessionTenantId();
  if (!tenantId) return { error: "no tenant" };
  return { supabase: await createClient(), tenantId };
}

function revalidateSetupWizardPaths(): void {
  revalidatePath("/settings/setup-wizard");
  revalidatePath("/", "layout");
}

export async function completeSetupWizardTask(taskId: string): Promise<ActionResult> {
  const ctx = await requireWizardContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId } = ctx;

  const task = getWizardTaskById(taskId);
  if (!task) return { ok: false, error: "unknown task" };

  const progress = await loadSetupWizardProgress(supabase, tenantId);
  const next = markTaskCompleted(progress, taskId);
  const saveResult = await saveSetupWizardProgress(supabase, tenantId, next);
  if (!saveResult.ok) return { ok: false, error: "save failed" };

  const finishResult = await finishSetupWizardIfDone();
  if (!finishResult.ok) return finishResult;

  revalidateSetupWizardPaths();
  return { ok: true };
}

export async function skipSetupWizardTask(taskId: string): Promise<ActionResult> {
  const ctx = await requireWizardContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId } = ctx;

  const task = getWizardTaskById(taskId);
  if (!task) return { ok: false, error: "unknown task" };
  if (task.required) return { ok: false, error: "required task cannot be skipped" };

  const progress = await loadSetupWizardProgress(supabase, tenantId);
  const next = markTaskSkipped(progress, taskId);
  const saveResult = await saveSetupWizardProgress(supabase, tenantId, next);
  if (!saveResult.ok) return { ok: false, error: "save failed" };

  revalidateSetupWizardPaths();
  return { ok: true };
}

export async function finishSetupWizardIfDone(): Promise<ActionResult> {
  const ctx = await requireWizardContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId } = ctx;

  const [progress, autoBlocks] = await Promise.all([
    loadSetupWizardProgress(supabase, tenantId),
    evaluateSetupWizardCompletion(supabase, tenantId),
  ]);
  const resolution = buildWizardTaskResolution(progress, autoBlocks);

  if (!allRequiredTasksDone(progress, resolution)) {
    return { ok: true };
  }

  const { error } = await supabase
    .from("tenant_settings")
    .upsert(
      { tenant_id: tenantId, setup_wizard_completed_at: new Date().toISOString() },
      { onConflict: "tenant_id" },
    );
  if (error) return { ok: false, error: error.message };

  revalidateSetupWizardPaths();
  return { ok: true };
}
