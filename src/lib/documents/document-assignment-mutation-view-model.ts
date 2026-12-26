/**
 * P42r: Renderer-neutral view models for assignment mutations, handoffs, and history.
 */

import type { DocumentAssignmentOverrideState, DocumentAssignmentHistoryEvent, AssignmentOverrideMode, HandoffStatus, AssignmentActorRole } from "./document-assignment-mutation-types";
import type { EffectiveAssignmentSummary } from "./document-assignment-merge";

export type AssignmentMutationViewModel = {
  effectiveEntries: Array<{ role: AssignmentActorRole; actor: string | null; mode: string; isOverridden: boolean }>;
  hasManualOverrides: boolean;
  overriddenRoles: AssignmentActorRole[];
  overrideMode: AssignmentOverrideMode;
  handoffStatus: HandoffStatus;
  handoffFromActor: string | null;
  handoffToActor: string | null;
  availableActions: string[];
};

export type AssignmentHistoryViewModel = {
  events: Array<{ id: string; actionCode: string; previousAssignment: string | null; nextAssignment: string | null; actorLabel: string | null; comment: string | null; createdAt: string }>;
  totalChanges: number;
  lastChangeAt: string | null;
};

export function mapAssignmentMutationToViewModel(summary: EffectiveAssignmentSummary, override: DocumentAssignmentOverrideState | null): AssignmentMutationViewModel {
  const mode = override?.overrideMode ?? "none";
  const handoffStatus = override?.handoffStatus ?? "none";
  const actions: string[] = [];

  if (mode === "none" || mode === "cleared") {
    actions.push("assign", "handoff", "override");
  }
  if (mode === "manual" || mode === "handoff") {
    actions.push("reassign", "clear_override");
  }
  if (mode === "handoff" && handoffStatus === "pending") {
    actions.push("accept_handoff", "reject_handoff");
  }

  return {
    effectiveEntries: summary.entries.map((e) => ({ role: e.role, actor: e.actor, mode: e.resolutionMode, isOverridden: e.resolutionMode !== "rule_based" && e.resolutionMode !== "cleared_fallback" })),
    hasManualOverrides: summary.hasManualOverrides,
    overriddenRoles: summary.overriddenRoles,
    overrideMode: mode,
    handoffStatus,
    handoffFromActor: override?.handoffFromActor ?? null,
    handoffToActor: override?.handoffToActor ?? null,
    availableActions: actions,
  };
}

export function mapAssignmentHistoryToViewModel(events: DocumentAssignmentHistoryEvent[]): AssignmentHistoryViewModel {
  const sorted = [...events].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return {
    events: sorted.map((e) => ({ id: e.id, actionCode: e.actionCode, previousAssignment: e.previousAssignment, nextAssignment: e.nextAssignment, actorLabel: e.actorLabel, comment: e.comment, createdAt: e.createdAt })),
    totalChanges: sorted.length,
    lastChangeAt: sorted[0]?.createdAt ?? null,
  };
}

export function mapAssignmentSummaryToBadgeModel(summary: EffectiveAssignmentSummary): { label: string; severity: "info" | "warn" | "ok" } {
  if (summary.entries.some((e) => e.resolutionMode === "handoff_override")) return { label: "handoff_pending", severity: "warn" };
  if (summary.hasManualOverrides) return { label: "manual_override", severity: "info" };
  return { label: "rule_based", severity: "ok" };
}
