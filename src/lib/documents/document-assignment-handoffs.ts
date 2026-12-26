/**
 * P42r: Handoff state builders and summaries.
 */

import type { DocumentAssignmentOverrideState, DocumentAssignmentHandoff, AssignmentActorRole, AssignmentMutationReasonCode, HandoffStatus } from "./document-assignment-mutation-types";

export function buildAssignmentHandoffState(override: DocumentAssignmentOverrideState | null, role: AssignmentActorRole): DocumentAssignmentHandoff | null {
  if (!override || override.overrideMode !== "handoff" || !override.handoffFromActor || !override.handoffToActor) return null;
  return {
    fromActor: override.handoffFromActor,
    toActor: override.handoffToActor,
    role,
    status: override.handoffStatus,
    reasonCode: override.overrideReasonCode ?? "team_handoff",
  };
}

export function summarizeAssignmentHandoff(handoff: DocumentAssignmentHandoff | null): { hasActiveHandoff: boolean; status: HandoffStatus; fromActor: string | null; toActor: string | null } {
  if (!handoff) return { hasActiveHandoff: false, status: "none", fromActor: null, toActor: null };
  return { hasActiveHandoff: handoff.status === "pending", status: handoff.status, fromActor: handoff.fromActor, toActor: handoff.toActor };
}

export function isHandoffPending(override: DocumentAssignmentOverrideState | null): boolean {
  return override?.handoffStatus === "pending" && override?.overrideMode === "handoff";
}

export function resolveHandoffTarget(override: DocumentAssignmentOverrideState | null): string | null {
  if (!override || override.handoffStatus !== "pending") return null;
  return override.handoffToActor ?? null;
}
