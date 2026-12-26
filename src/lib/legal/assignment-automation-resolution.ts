/**
 * P2.15: Policy, Preset & Playbook Resolution Layer
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { LegalWorkQueueItem } from "./governance-work-queue";
import type {
  EffectiveAssignmentAutomationPolicy,
  RoutingPreset,
  TriagePlaybook,
  RoutingPresetConfig,
  TriagePlaybookConfig,
} from "./assignment-automation-types";

const DEFAULT_POLICY: Omit<EffectiveAssignmentAutomationPolicy, "tenantId"> = {
  automationLevel: "suggestion_only",
  allowQuickAssign: false,
  allowPresetRouting: false,
  autoAssignDisabled: true,
  isDefault: true,
  updatedAt: null,
  updatedBy: null,
};

export async function getEffectiveAssignmentAutomationPolicy(
  supabase: SupabaseClient,
  tenantId: string
): Promise<EffectiveAssignmentAutomationPolicy> {
  const { data: row } = await supabase
    .schema("legal")
    .from("assignment_automation_policy")
    .select("*")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (!row) {
    return { tenantId, ...DEFAULT_POLICY };
  }

  const level = ["suggestion_only", "allow_quick_assign", "allow_preset_routing", "auto_assign_disabled"].includes(
    row.automation_level as string
  )
    ? (row.automation_level as EffectiveAssignmentAutomationPolicy["automationLevel"])
    : "suggestion_only";

  return {
    tenantId,
    automationLevel: level,
    allowQuickAssign: row.allow_quick_assign ?? false,
    allowPresetRouting: row.allow_preset_routing ?? false,
    autoAssignDisabled: row.auto_assign_disabled ?? true,
    isDefault: false,
    updatedAt: row.updated_at ?? null,
    updatedBy: row.updated_by ?? null,
  };
}

function mapPresetRow(row: Record<string, unknown>): RoutingPreset {
  const cfg = (row.config_json as RoutingPresetConfig) ?? {};
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdBy: row.created_by as string,
    name: row.name as string,
    visibility: (row.visibility as "personal" | "tenant") ?? "personal",
    config: cfg,
    createdAt: (row.created_at as string) ?? "",
    updatedAt: (row.updated_at as string) ?? "",
  };
}

export async function listRoutingPresets(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<RoutingPreset[]> {
  const q = supabase
    .schema("legal")
    .from("legal_queue_routing_presets")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false });
  const { data, error } = userId
    ? await q.or(`visibility.eq.tenant,created_by.eq.${userId}`)
    : await q.eq("visibility", "tenant");
  if (error || !data) return [];
  return data.map((r) => mapPresetRow(r as Record<string, unknown>));
}

function mapPlaybookRow(row: Record<string, unknown>): TriagePlaybook {
  const cfg = (row.config_json as TriagePlaybookConfig) ?? {};
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdBy: row.created_by as string,
    name: row.name as string,
    visibility: (row.visibility as "personal" | "tenant") ?? "personal",
    config: cfg,
    createdAt: (row.created_at as string) ?? "",
    updatedAt: (row.updated_at as string) ?? "",
  };
}

export async function listTriagePlaybooks(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<TriagePlaybook[]> {
  const q = supabase
    .schema("legal")
    .from("legal_triage_playbooks")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false });
  const { data, error } = userId
    ? await q.or(`visibility.eq.tenant,created_by.eq.${userId}`)
    : await q.eq("visibility", "tenant");
  if (error || !data) return [];
  return data.map((r) => mapPlaybookRow(r as Record<string, unknown>));
}

function dueBucketForItem(
  slaStatus: string,
  targetResolutionAt: string | null,
  now: Date
): "overdue" | "due_soon" | "on_track" {
  if (slaStatus === "overdue" || slaStatus === "governance_escalated") return "overdue";
  if (slaStatus === "approaching_due") return "due_soon";
  return "on_track";
}

export function resolveApplicablePreset(
  preset: RoutingPreset,
  item: LegalWorkQueueItem,
  now: Date
): boolean {
  const cfg = preset.config;
  if (cfg.caseTypes && cfg.caseTypes.length > 0 && !cfg.caseTypes.includes(item.caseType)) return false;
  if (cfg.governanceState && cfg.governanceState !== "any") {
    const escalated = Boolean(item.governanceEscalatedAt) || item.slaStatus === "governance_escalated";
    if (cfg.governanceState === "escalated" && !escalated) return false;
    if (cfg.governanceState === "not_escalated" && escalated) return false;
  }
  if (cfg.dueBucket && cfg.dueBucket !== "any") {
    const bucket = dueBucketForItem(item.slaStatus, item.targetResolutionAt, now);
    if (cfg.dueBucket !== bucket) return false;
  }
  return true;
}

export function resolveApplicablePlaybook(
  playbook: TriagePlaybook,
  item: LegalWorkQueueItem,
  now: Date
): boolean {
  const cond = playbook.config.applicabilityConditions;
  if (!cond) return true;
  if (cond.caseTypes && cond.caseTypes.length > 0 && !cond.caseTypes.includes(item.caseType)) return false;
  if (cond.governanceState && cond.governanceState !== "any") {
    const escalated = Boolean(item.governanceEscalatedAt) || item.slaStatus === "governance_escalated";
    if (cond.governanceState === "escalated" && !escalated) return false;
    if (cond.governanceState === "not_escalated" && escalated) return false;
  }
  if (cond.dueBucket && cond.dueBucket !== "any") {
    const bucket = dueBucketForItem(item.slaStatus, item.targetResolutionAt, now);
    if (cond.dueBucket !== bucket) return false;
  }
  return true;
}

export function canQuickAssign(
  policy: EffectiveAssignmentAutomationPolicy,
  item: LegalWorkQueueItem
): boolean {
  
  if (!policy.allowQuickAssign) return false;
  return !item.assigneeUserId;
}

export function canApplyPreset(
  policy: EffectiveAssignmentAutomationPolicy,
  _item: LegalWorkQueueItem
): boolean {
  
  return policy.allowPresetRouting;
}
