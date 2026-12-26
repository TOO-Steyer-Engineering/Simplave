/**
 * P42r: Merge engine between rule-based responsibilities (P42m) and persisted assignment overrides.
 */

import type { DocumentAssignmentOverrideState, AssignmentResolutionMode, AssignmentActorRole } from "./document-assignment-mutation-types";

export type EffectiveAssignmentEntry = {
  role: AssignmentActorRole;
  actor: string | null;
  resolutionMode: AssignmentResolutionMode;
};

export type EffectiveAssignmentSummary = {
  entries: EffectiveAssignmentEntry[];
  hasManualOverrides: boolean;
  overriddenRoles: AssignmentActorRole[];
};

const ALL_ROLES: AssignmentActorRole[] = ["owner", "assignee", "reviewer", "escalation_owner", "followup_owner"];

const OVERRIDE_FIELD_MAP: Record<AssignmentActorRole, keyof DocumentAssignmentOverrideState> = {
  owner: "manualOwner",
  assignee: "manualAssignee",
  reviewer: "manualReviewer",
  escalation_owner: "manualEscalationOwner",
  followup_owner: "manualFollowupOwner",
};

export function mergeRuleBasedResponsibilitiesWithOverrides(
  ruleBasedAssignments: Partial<Record<AssignmentActorRole, string | null>>,
  override: DocumentAssignmentOverrideState | null,
): EffectiveAssignmentSummary {
  const entries: EffectiveAssignmentEntry[] = [];
  const overriddenRoles: AssignmentActorRole[] = [];

  for (const role of ALL_ROLES) {
    const overrideValue = override ? (override[OVERRIDE_FIELD_MAP[role]] as string | null) : null;
    const ruleValue = ruleBasedAssignments[role] ?? null;

    if (override && override.overrideMode === "manual" && overrideValue != null) {
      entries.push({ role, actor: overrideValue, resolutionMode: "manual_override" });
      overriddenRoles.push(role);
    } else if (override && override.overrideMode === "handoff" && overrideValue != null) {
      entries.push({ role, actor: overrideValue, resolutionMode: "handoff_override" });
      overriddenRoles.push(role);
    } else if (override && override.overrideMode === "cleared") {
      entries.push({ role, actor: ruleValue, resolutionMode: "cleared_fallback" });
    } else {
      entries.push({ role, actor: ruleValue, resolutionMode: "rule_based" });
    }
  }

  return { entries, hasManualOverrides: overriddenRoles.length > 0, overriddenRoles };
}

export function resolveEffectiveAssignmentSummary(
  ruleBasedAssignments: Partial<Record<AssignmentActorRole, string | null>>,
  override: DocumentAssignmentOverrideState | null,
): EffectiveAssignmentSummary {
  return mergeRuleBasedResponsibilitiesWithOverrides(ruleBasedAssignments, override);
}

export function resolveEffectiveQueueAssignmentCell(summary: EffectiveAssignmentSummary): { primaryActor: string | null; hasOverride: boolean; mode: AssignmentResolutionMode } {
  const ownerEntry = summary.entries.find((e) => e.role === "owner");
  const assigneeEntry = summary.entries.find((e) => e.role === "assignee");
  const primary = assigneeEntry?.actor ? assigneeEntry : ownerEntry;
  return { primaryActor: primary?.actor ?? null, hasOverride: summary.hasManualOverrides, mode: primary?.resolutionMode ?? "rule_based" };
}

export function resolveAssignmentVisibilityState(summary: EffectiveAssignmentSummary): "normal" | "overridden" | "handoff_pending" {
  if (summary.entries.some((e) => e.resolutionMode === "handoff_override")) return "handoff_pending";
  if (summary.hasManualOverrides) return "overridden";
  return "normal";
}
