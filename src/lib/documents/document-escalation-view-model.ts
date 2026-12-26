/**
 * P42v: Renderer-neutral view models for escalation state and major incidents.
 */

import type { OperationEscalation, OperationMajorIncident, OperationEscalationPolicy } from "./document-escalation-matrix-types";
import { computeEscalationSummary, computeEscalationBadge } from "./document-escalation-engine";
import { summarizeMajorIncident } from "./document-major-incident";

export type EscalationPanelViewModel = {
  escalations: Array<{ id: string; source: string; level: number; status: string; reason: string | null; targetRole: string | null; createdAt: string; acknowledgedAt: string | null; resolvedAt: string | null }>;
  summary: ReturnType<typeof computeEscalationSummary>;
  badge: ReturnType<typeof computeEscalationBadge>;
};

export type MajorIncidentViewModel = {
  isActive: boolean;
  status: string | null;
  severity: string | null;
  title: string | null;
  participantCount: number;
  coordinationNote: string | null;
};

export type EscalationPolicyViewModel = {
  id: string;
  code: string;
  title: string;
  status: string;
  autoTrigger: boolean;
  level: number;
  filters: string[];
};

export function mapEscalationsToViewModel(escalations: OperationEscalation[]): EscalationPanelViewModel {
  const summary = computeEscalationSummary(escalations);
  const badge = computeEscalationBadge(summary);
  return {
    escalations: escalations.map((e) => ({
      id: e.id, source: e.escalationSource, level: e.escalationLevel, status: e.escalationStatus,
      reason: e.reason, targetRole: e.targetRole, createdAt: e.createdAt,
      acknowledgedAt: e.acknowledgedAt, resolvedAt: e.resolvedAt,
    })),
    summary, badge,
  };
}

export function mapMajorIncidentToViewModel(incident: OperationMajorIncident | null): MajorIncidentViewModel {
  const s = summarizeMajorIncident(incident);
  return { ...s, coordinationNote: incident?.coordinationNote ?? null };
}

export function mapPolicyToViewModel(policy: OperationEscalationPolicy): EscalationPolicyViewModel {
  const filters: string[] = [];
  if (policy.severityFilter) filters.push(`severity:${policy.severityFilter}`);
  if (policy.documentTypeFilter) filters.push(`docType:${policy.documentTypeFilter}`);
  if (policy.slaStateFilter) filters.push(`sla:${policy.slaStateFilter}`);
  if (policy.complianceRiskFilter) filters.push(`compliance:${policy.complianceRiskFilter}`);
  if (policy.unassignedAgeMinutes) filters.push(`unassigned>${policy.unassignedAgeMinutes}min`);
  return { id: policy.id, code: policy.code, title: policy.title, status: policy.policyStatus, autoTrigger: policy.autoTrigger, level: policy.escalationLevel, filters };
}
