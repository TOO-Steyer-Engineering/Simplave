/**
 * P43d: Strict types for external collaboration sessions, allowed actions, evidence payloads, access states, visibility rules, and session summaries.
 */

export type ExternalSessionStatus = "draft" | "active" | "responded" | "expired" | "revoked" | "closed";

export type ExternalAllowedAction = "provide_note" | "upload_evidence" | "confirm_request" | "answer_questionnaire";

export type ExternalSessionEventType = "opened" | "viewed" | "responded" | "evidence_uploaded" | "expired" | "revoked" | "closed";

export type ExternalActorType = "internal" | "external" | "system";

export type ExternalEvidenceStatus = "pending" | "verified" | "rejected";

export type ExternalSession = {
  id: string;
  tenantId: string;
  documentId: string;
  operationId: string | null;
  sessionCode: string;
  status: ExternalSessionStatus;
  externalPartyName: string | null;
  externalPartyEmail: string | null;
  scopeType: string;
  allowedActions: ExternalAllowedAction[];
  expiresAt: string;
  createdBy: string | null;
  createdAt: string;
  lastAccessedAt: string | null;
};

export type ExternalSessionEvent = {
  id: string;
  sessionId: string;
  eventType: ExternalSessionEventType;
  payload: Record<string, unknown>;
  actorType: ExternalActorType;
  actorLabel: string | null;
  createdAt: string;
};

export type ExternalEvidence = {
  id: string;
  tenantId: string;
  sessionId: string;
  executionStepId: string | null;
  attachmentReference: string;
  noteText: string | null;
  evidenceStatus: ExternalEvidenceStatus;
  uploadedAt: string;
};

export type ExternalEvidencePayload = {
  attachmentReference: string;
  noteText?: string | null;
};

export type ExternalAccessState = "accessible" | "expired" | "revoked" | "closed" | "not_found";

export type ExternalVisibilityRule = {
  canView: boolean;
  canSubmit: boolean;
  allowedActions: ExternalAllowedAction[];
  reasonKey: string | null;
};

export type ExternalSessionSummary = {
  id: string;
  sessionCode: string;
  status: ExternalSessionStatus;
  externalPartyName: string | null;
  expiresAt: string;
  evidenceCount: number;
  hasResponse: boolean;
  lastAccessedAt: string | null;
};
