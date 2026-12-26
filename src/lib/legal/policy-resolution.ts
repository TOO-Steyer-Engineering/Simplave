/**
 * P2.4: Legal Runtime Policy Resolution – zentrale effective policy pro Tenant
 * Spec: p2_4_policy_controls_tenant_configuration_automation_readiness
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type EffectiveLegalRuntimePolicy = {
  tenantId: string;
  reminderEnabled: boolean;
  reminderStageFirst: boolean;
  reminderStageFollowUp: boolean;
  reminderStageFinal: boolean;
  reminderCooldownHours: number;
  escalationThresholdCritical: number;
  escalationThresholdActionNeeded: number;
  escalationThresholdWatch: number;
  automationEnabled: boolean;
  automationPaused: boolean;
  isDefault: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
};

const DEFAULTS: Omit<EffectiveLegalRuntimePolicy, "tenantId" | "isDefault" | "updatedAt" | "updatedBy"> = {
  reminderEnabled: true,
  reminderStageFirst: true,
  reminderStageFollowUp: true,
  reminderStageFinal: true,
  reminderCooldownHours: 1,
  escalationThresholdCritical: 0.5,
  escalationThresholdActionNeeded: 0.75,
  escalationThresholdWatch: 0.9,
  automationEnabled: false,
  automationPaused: false,
};

/** Zentrale effective policy resolution – Defaults + Tenant-Overrides */
export async function getEffectiveTenantLegalRuntimePolicy(
  supabase: SupabaseClient,
  tenantId: string
): Promise<EffectiveLegalRuntimePolicy> {
  const { data: row } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_policy")
    .select("*")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (!row) {
    return {
      tenantId,
      ...DEFAULTS,
      isDefault: true,
      updatedAt: null,
      updatedBy: null,
    };
  }

  return {
    tenantId,
    reminderEnabled: row.reminder_enabled ?? DEFAULTS.reminderEnabled,
    reminderStageFirst: row.reminder_stage_first ?? DEFAULTS.reminderStageFirst,
    reminderStageFollowUp: row.reminder_stage_follow_up ?? DEFAULTS.reminderStageFollowUp,
    reminderStageFinal: row.reminder_stage_final ?? DEFAULTS.reminderStageFinal,
    reminderCooldownHours: row.reminder_cooldown_hours ?? DEFAULTS.reminderCooldownHours,
    escalationThresholdCritical: Number(row.escalation_threshold_critical ?? DEFAULTS.escalationThresholdCritical),
    escalationThresholdActionNeeded: Number(row.escalation_threshold_action_needed ?? DEFAULTS.escalationThresholdActionNeeded),
    escalationThresholdWatch: Number(row.escalation_threshold_watch ?? DEFAULTS.escalationThresholdWatch),
    automationEnabled: row.automation_enabled ?? DEFAULTS.automationEnabled,
    automationPaused: row.automation_paused ?? DEFAULTS.automationPaused,
    isDefault: false,
    updatedAt: row.updated_at ?? null,
    updatedBy: row.updated_by ?? null,
  };
}
