/**
 * P42v: Type contract for escalation matrix, major incident mode, and breach automation.
 */

export type EscalationSource = "manual" | "sla_risk" | "sla_breach" | "compliance" | "ownership_gap" | "inactivity" | "bulk_action" | "other";
export type EscalationStatus = "open" | "acknowledged" | "resolved" | "dismissed";
export type EscalationPolicyStatus = "active" | "archived" | "draft";
export type MajorIncidentStatus = "open" | "mitigating" | "resolved" | "closed";
export type MajorIncidentSeverity = "critical" | "high";

export type OperationEscalationPolicy = {
  id: string;
  tenantId: string;
  code: string;
  title: string;
  description: string | null;
  policyStatus: EscalationPolicyStatus;
  severityFilter: string | null;
  documentTypeFilter: string | null;
  slaStateFilter: string | null;
  complianceRiskFilter: string | null;
  unassignedAgeMinutes: number | null;
  escalationLevel: number;
  targetRole: string | null;
  targetTeam: string | null;
  targetUserId: string | null;
  autoTrigger: boolean;
};

export type OperationEscalation = {
  id: string;
  tenantId: string;
  policyId: string | null;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  escalationSource: EscalationSource;
  escalationLevel: number;
  reason: string | null;
  escalationStatus: EscalationStatus;
  targetRole: string | null;
  targetTeam: string | null;
  targetUserId: string | null;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string;
};

export type OperationMajorIncident = {
  id: string;
  tenantId: string;
  documentType: string;
  documentId: string;
  incidentStatus: MajorIncidentStatus;
  title: string;
  summary: string | null;
  severity: MajorIncidentSeverity;
  participants: Array<{ userId: string; label: string }>;
  coordinationNote: string | null;
  openedBy: string | null;
  openedByLabel: string | null;
  openedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
};

export type EscalationEvaluationContext = {
  tenantId: string;
  documentType: string;
  documentId: string;
  severity: string | null;
  slaState: string | null;
  complianceRisk: string | null;
  isUnassigned: boolean;
  unassignedMinutes: number;
  hasOpenEscalation: boolean;
  openEscalationSource: EscalationSource | null;
  openEscalationLevel: number;
};

export type EscalationMutationInput = {
  tenantId: string;
  documentType: string;
  documentId: string;
  actorId: string;
  actorLabel: string;
};
