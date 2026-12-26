/**
 * P43q: Strict types for risk records, exception records, remediation programs, link records, scoring inputs, and summary DTOs.
 */

export type RiskStatus = "open" | "monitored" | "in_mitigation" | "accepted" | "closed" | "archived";

export type ExceptionStatus = "open" | "approved" | "expired" | "revoked" | "closed";

export type RemediationItemStatus = "open" | "in_progress" | "blocked" | "done" | "waived";

export type OperationRiskRecord = {
  id: string;
  tenantId: string;
  riskCode: string;
  title: string;
  riskCategory: string;
  severity: string;
  likelihood: string;
  status: RiskStatus;
  summary: string | null;
  ownerUserId: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationExceptionRecord = {
  id: string;
  tenantId: string;
  exceptionCode: string;
  title: string;
  exceptionType: string;
  status: ExceptionStatus;
  justification: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  expiresAt: string | null;
  createdBy: string | null;
  createdAt: string;
};

export type OperationRemediationProgram = {
  id: string;
  tenantId: string;
  programCode: string;
  title: string;
  status: string;
  summary: string | null;
  ownerUserId: string | null;
  dueAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationRemediationProgramItem = {
  id: string;
  tenantId: string;
  programId: string;
  itemOrder: number;
  sourceType: string;
  sourceReference: Record<string, unknown>;
  itemStatus: RemediationItemStatus;
  ownerUserId: string | null;
  dueAt: string | null;
  note: string | null;
  createdAt: string;
};

export type RegisterLinkRecord = {
  id: string;
  tenantId: string;
  linkType: string;
  riskId: string | null;
  exceptionId: string | null;
  documentId: string | null;
  operationId: string | null;
  caseGroupId: string | null;
  controlFindingId: string | null;
  serviceObligationId: string | null;
  governanceRequestId: string | null;
  createdAt: string;
};

export type RiskSummaryDto = {
  totalRisks: number;
  openCount: number;
  bySeverity: Record<string, number>;
};

export type RiskBadge = RiskStatus;
