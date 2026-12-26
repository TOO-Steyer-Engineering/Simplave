/**
 * P42m: Shared type contract for document assignment, ownership, and responsibility routing.
 */

export type ResponsibilityKind = "owner" | "primary_actor" | "reviewer" | "escalation_owner" | "followup_owner" | "policy_observer";

export type ResponsibilitySource = "default" | "routing_rule" | "escalation" | "followup" | "manual";

export type AssignmentStatus = "assigned" | "unassigned" | "pending" | "completed";

export type RoutingRuleCode =
  | "default_owner"
  | "escalation_to_finance"
  | "compliance_to_reviewer"
  | "chain_to_finance"
  | "consequence_to_finance"
  | "followup_to_creator"
  | "attachment_to_owner";

export type ResponsibilityReasonCode =
  | "document_creator"
  | "escalation_severity"
  | "compliance_violation"
  | "chain_conflict"
  | "consequence_failure"
  | "followup_urgency"
  | "attachment_requirement"
  | "default_assignment";

export type AssignmentUrgency = "critical" | "high" | "medium" | "low";

export type ResponsibilityActorKind = "user" | "role" | "team" | "placeholder";

export type DocumentResponsibility = {
  id: string;
  documentType: string;
  documentId: string;
  kind: ResponsibilityKind;
  actorKind: ResponsibilityActorKind;
  actorLabel: string;
  actorId: string | null;
  source: ResponsibilitySource;
  routingRuleCode: RoutingRuleCode | null;
  reasonCode: ResponsibilityReasonCode;
  urgency: AssignmentUrgency;
  status: AssignmentStatus;
};

export type DocumentAssignmentSummary = {
  documentType: string;
  documentId: string;
  responsibilities: DocumentResponsibility[];
  totalAssigned: number;
  totalUnassigned: number;
  hasEscalationOwner: boolean;
  hasReviewer: boolean;
};

export type DocumentRoutingDecision = {
  ruleCode: RoutingRuleCode;
  targetKind: ResponsibilityKind;
  targetActorKind: ResponsibilityActorKind;
  targetActorLabel: string;
  reasonCode: ResponsibilityReasonCode;
  urgency: AssignmentUrgency;
};

export type ResponsibilityCandidate = {
  kind: ResponsibilityKind;
  actorKind: ResponsibilityActorKind;
  actorLabel: string;
  reasonCode: ResponsibilityReasonCode;
};

export type ResponsibilityBuildContext = {
  documentType: string;
  documentId: string;
  currentStatus: string;
  hasBlockingIssues: boolean;
  complianceReady: boolean;
  chainReady: boolean;
  hasConsequenceFailures: boolean;
  hasEscalations: boolean;
  hasOpenFollowUps: boolean;
  hasMissingAttachments: boolean;
};
