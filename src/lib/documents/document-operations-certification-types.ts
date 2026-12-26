/**
 * P43v: Strict types for certification profiles, readiness gates, run payloads, gate outcomes, expiration state, and badges.
 */

export type CertificationProfileStatus = "draft" | "active" | "archived";

export type OperationCertificationProfile = {
  id: string;
  tenantId: string;
  code: string;
  title: string;
  status: CertificationProfileStatus;
  scope: Record<string, unknown>;
  gateConfig: Record<string, unknown>;
  validityDays: number | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationReadinessGate = {
  id: string;
  tenantId: string;
  profileId: string;
  gateOrder: number;
  gateCode: string;
  gateType: string;
  requirementConfig: Record<string, unknown>;
  severityIfFailed: string;
  blocking: boolean;
  createdAt: string;
  updatedAt: string;
};

export type OperationCertificationRun = {
  id: string;
  tenantId: string;
  profileId: string;
  runScope: Record<string, unknown>;
  resultStatus: "pass" | "conditional_pass" | "fail" | "expired";
  resultPayload: Record<string, unknown>;
  validUntil: string | null;
  createdBy: string | null;
  createdAt: string;
};

export type OperationCertificationGateResult = {
  id: string;
  tenantId: string;
  runId: string;
  gateId: string;
  gateResult: "pass" | "warn" | "fail" | "skipped";
  rationalePayload: Record<string, unknown>;
  createdAt: string;
};

export type GateOutcomeDto = {
  gateId: string;
  gateCode: string;
  gateType: string;
  result: "pass" | "warn" | "fail" | "skipped";
  rationale: string;
};

export type CertificationRunSummaryDto = {
  resultStatus: "pass" | "conditional_pass" | "fail" | "expired";
  gateResults: GateOutcomeDto[];
  validUntil: string | null;
  expired: boolean;
};

export type CertificationBadge = "pass" | "conditional_pass" | "fail" | "expired";
