/**
 * P42r: Type contract for persistent assignment mutations, manual routing overrides, and team handoffs.
 */

export type AssignmentMutationActionCode = "assign" | "reassign" | "handoff" | "override" | "clear_override" | "accept_handoff" | "reject_handoff";

export type AssignmentOverrideMode = "none" | "manual" | "handoff" | "cleared";

export type HandoffStatus = "none" | "pending" | "accepted" | "rejected" | "completed";

export type AssignmentMutationStatus = "success" | "rejected" | "illegal_transition";

export type AssignmentMutationReasonCode = "manual_assignment" | "workload_balancing" | "expertise_match" | "escalation_routing" | "team_handoff" | "correction" | "other";

export type AssignmentActorRole = "owner" | "assignee" | "reviewer" | "escalation_owner" | "followup_owner";

export type AssignmentResolutionMode = "rule_based" | "manual_override" | "handoff_override" | "cleared_fallback";

export type DocumentAssignmentOverrideState = {
  id: string;
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  manualOwner: string | null;
  manualAssignee: string | null;
  manualReviewer: string | null;
  manualEscalationOwner: string | null;
  manualFollowupOwner: string | null;
  overrideReasonCode: AssignmentMutationReasonCode | null;
  overrideMode: AssignmentOverrideMode;
  handoffStatus: HandoffStatus;
  handoffFromActor: string | null;
  handoffToActor: string | null;
  comment: string | null;
};

export type DocumentAssignmentMutationInput = {
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  actionCode: AssignmentMutationActionCode;
  targetRole: AssignmentActorRole;
  targetActorLabel: string;
  reasonCode: AssignmentMutationReasonCode;
  actorId: string;
  actorLabel: string;
  comment: string | null;
};

export type DocumentAssignmentMutationResult = {
  status: AssignmentMutationStatus;
  actionCode: AssignmentMutationActionCode;
  error: string | null;
};

export type DocumentAssignmentHandoff = {
  fromActor: string;
  toActor: string;
  role: AssignmentActorRole;
  status: HandoffStatus;
  reasonCode: AssignmentMutationReasonCode;
};

export type DocumentAssignmentHistoryEvent = {
  id: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  actionCode: AssignmentMutationActionCode;
  previousAssignment: string | null;
  nextAssignment: string | null;
  actorId: string | null;
  actorLabel: string | null;
  comment: string | null;
  createdAt: string;
};

export type DocumentAssignmentMutationBuildContext = {
  tenantId: string;
  documentType: string;
  documentId: string;
  currentOverride: DocumentAssignmentOverrideState | null;
};
