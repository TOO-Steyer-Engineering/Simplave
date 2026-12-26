import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { WizardTaskResolution } from "@/lib/setup-wizard-registry";

import {
  evaluateSetupWizardCompletion,
  type SetupWizardAutoBlocks,
} from "./evaluate-setup-wizard-completion.server";
import { normalizeSetupWizardProgress, type SetupWizardProgress } from "./setup-wizard-progress";
import { buildWizardTaskResolution } from "./setup-wizard-task-status";

export type SetupWizardState = {
  progress: SetupWizardProgress;
  autoBlocks: SetupWizardAutoBlocks;
  completedAt: string | null;
  resolution: WizardTaskResolution;
};

export async function loadSetupWizardProgress(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<SetupWizardProgress> {
  const { data } = await supabase
    .from("tenant_settings")
    .select("setup_wizard_progress")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return normalizeSetupWizardProgress(
    (data as { setup_wizard_progress?: unknown } | null)?.setup_wizard_progress,
  );
}

export async function loadSetupWizardState(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<SetupWizardState> {
  const [{ data }, autoBlocks] = await Promise.all([
    supabase
      .from("tenant_settings")
      .select("setup_wizard_progress, setup_wizard_completed_at")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    evaluateSetupWizardCompletion(supabase, tenantId),
  ]);

  const row = data as {
    setup_wizard_progress?: unknown;
    setup_wizard_completed_at?: string | null;
  } | null;

  const progress = normalizeSetupWizardProgress(row?.setup_wizard_progress);
  const completedAt = row?.setup_wizard_completed_at ?? null;
  const resolution = buildWizardTaskResolution(progress, autoBlocks);

  return { progress, autoBlocks, completedAt, resolution };
}

export async function saveSetupWizardProgress(
  supabase: SupabaseClient,
  tenantId: string,
  progress: SetupWizardProgress,
): Promise<{ ok: true } | { ok: false }> {
  const { error } = await supabase
    .from("tenant_settings")
    .upsert({ tenant_id: tenantId, setup_wizard_progress: progress }, { onConflict: "tenant_id" });
  if (error) return { ok: false };
  return { ok: true };
}
