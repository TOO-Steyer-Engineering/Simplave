/**
 * P42r: Persistence adapters for assignment overrides.
 */

import type { DocumentAssignmentOverrideState, DocumentAssignmentMutationInput, AssignmentOverrideMode, AssignmentActorRole } from "./document-assignment-mutation-types";

export function resolveAssignmentOverrideLegality(currentOverride: DocumentAssignmentOverrideState | null, actionCode: string): boolean {
  const mode = currentOverride?.overrideMode ?? "none";
  const LEGAL: Record<string, AssignmentOverrideMode[]> = {
    assign: ["none", "cleared"],
    reassign: ["manual", "handoff"],
    handoff: ["none", "manual", "cleared"],
    override: ["none", "manual", "cleared"],
    clear_override: ["manual", "handoff"],
    accept_handoff: ["handoff"],
    reject_handoff: ["handoff"],
  };
  return (LEGAL[actionCode] ?? []).includes(mode);
}

export function buildOverrideStateFromMutation(input: DocumentAssignmentMutationInput, current: DocumentAssignmentOverrideState | null): Partial<DocumentAssignmentOverrideState> {
  const base: Partial<DocumentAssignmentOverrideState> = { overrideReasonCode: input.reasonCode, comment: input.comment };
  const roleField = ROLE_FIELD_MAP[input.targetRole];

  switch (input.actionCode) {
    case "assign":
    case "reassign":
    case "override":
      return { ...base, [roleField]: input.targetActorLabel, overrideMode: "manual" };
    case "handoff":
      return { ...base, [roleField]: input.targetActorLabel, overrideMode: "handoff", handoffStatus: "pending", handoffFromActor: current?.[roleField] ?? null, handoffToActor: input.targetActorLabel };
    case "accept_handoff":
      return { ...base, handoffStatus: "completed", overrideMode: "manual" };
    case "reject_handoff":
      return { ...base, handoffStatus: "rejected", overrideMode: current?.overrideMode === "handoff" ? "cleared" : current?.overrideMode ?? "none" };
    case "clear_override":
      return { ...base, [roleField]: null, overrideMode: "cleared", handoffStatus: "none" };
    default:
      return base;
  }
}

const ROLE_FIELD_MAP: Record<AssignmentActorRole, keyof DocumentAssignmentOverrideState> = {
  owner: "manualOwner",
  assignee: "manualAssignee",
  reviewer: "manualReviewer",
  escalation_owner: "manualEscalationOwner",
  followup_owner: "manualFollowupOwner",
};
