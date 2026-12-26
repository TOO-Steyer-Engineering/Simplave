/**
 * P3-01: Completion state helpers - read/write.
 * Spec: p3_plus_module_integration_badges_setup_tasks
 */

import { createClient } from "@/lib/database/server";
import { getSectionsForAddon } from "./completionSections";

export type CompletionState = {
  addon_id: string;
  section_id: string;
  completed: boolean;
  completed_at: string | null;
  evidence: Record<string, unknown> | null;
};

export async function getCompletionStates(
  tenantId: string,
  addonId: string
): Promise<CompletionState[]> {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("plus_completion_states")
    .select("addon_id, section_id, completed, completed_at, evidence")
    .eq("tenant_id", tenantId)
    .eq("addon_id", addonId);

  return (rows ?? []).map((r) => ({
    addon_id: r.addon_id,
    section_id: r.section_id,
    completed: r.completed ?? false,
    completed_at: r.completed_at ?? null,
    evidence: r.evidence as Record<string, unknown> | null,
  }));
}

export async function getCompletionStatesForAddons(
  tenantId: string,
  addonIds: string[]
): Promise<CompletionState[]> {
  if (addonIds.length === 0) return [];
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("plus_completion_states")
    .select("addon_id, section_id, completed, completed_at, evidence")
    .eq("tenant_id", tenantId)
    .in("addon_id", addonIds);

  return (rows ?? []).map((r) => ({
    addon_id: r.addon_id,
    section_id: r.section_id,
    completed: r.completed ?? false,
    completed_at: r.completed_at ?? null,
    evidence: r.evidence as Record<string, unknown> | null,
  }));
}

export function isIncomplete(
  addonId: string,
  sectionId: string,
  states: CompletionState[]
): boolean {
  const state = states.find(
    (s) => s.addon_id === addonId && s.section_id === sectionId
  );
  return !state?.completed;
}

export async function setCompletionState(
  addonId: string,
  sectionId: string,
  completed: boolean,
  evidence?: Record<string, unknown>
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("plus_set_completion_state", {
    p_addon_id: addonId,
    p_section_id: sectionId,
    p_completed: completed,
    p_evidence: evidence ?? null,
  });
  if (error) throw error;
}

export function getRequiredSectionsForAddon(addonId: string): readonly string[] {
  return getSectionsForAddon(addonId);
}

/**
 * P3.1-04: Build non-sensitive evidence for completion state.
 * Strips secrets (password, secret, token, api_key, etc.) from formState.
 */
const SECRET_KEYS = ["password", "secret", "token", "api_key", "apikey", "auth", "credential"];

export function buildEvidence(
  sectionId: string,
  formState: Record<string, unknown>
): Record<string, unknown> {
  const fieldsPresent: string[] = [];
  for (const [k, v] of Object.entries(formState)) {
    const lower = k.toLowerCase();
    if (SECRET_KEYS.some((s) => lower.includes(s))) continue;
    if (v !== undefined && v !== null && v !== "") {
      fieldsPresent.push(k);
    }
  }
  return {
    saved: true,
    fields_present: fieldsPresent,
    updated_at: new Date().toISOString(),
  };
}
