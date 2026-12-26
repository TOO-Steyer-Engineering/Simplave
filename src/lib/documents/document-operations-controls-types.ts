/**
 * P43o: Strict types for control profiles, findings, surveillance summaries, drift classes, remediation hints, and badges.
 */

export type ControlProfileStatus = "draft" | "active" | "archived";

export type FindingStatus = "open" | "acknowledged" | "remediated" | "dismissed";

export type OperationControlProfile = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  status: ControlProfileStatus;
  controlScope: string;
  checksConfig: Record<string, unknown>;
  severityProfile: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationControlRun = {
  id: string;
  tenantId: string;
  profileId: string;
  runScope: string;
  executedAt: string;
  summary: Record<string, unknown>;
  issueCount: number;
  status: string;
  executedBy: string | null;
};

export type OperationControlFinding = {
  id: string;
  tenantId: string;
  runId: string;
  findingType: string;
  findingStatus: FindingStatus;
  severity: "info" | "warning" | "critical";
  sourceReference: Record<string, unknown>;
  findingPayload: Record<string, unknown>;
  remediationHint: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type DriftClass = "policy_drift" | "retention_violation" | "service_obligation_gap" | "stale_exposure";

export type SurveillanceSummaryDto = {
  runId: string;
  profileId: string;
  issueCount: number;
  status: string;
  executedAt: string;
};

export type ControlBadge = "ok" | "warning" | "critical";
