/**
 * P43n: Strict types for service profiles, assignments, obligation payloads, effective profile summaries, and badges.
 */

export type ServiceProfileStatus = "draft" | "active" | "archived";

export type ObligationStatus = "active" | "met" | "breached" | "waived" | "expired";

export type OperationServiceProfile = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  status: ServiceProfileStatus;
  profileScope: string;
  filters: Record<string, unknown>;
  responseCommitment: Record<string, unknown>;
  handlingWindow: Record<string, unknown>;
  escalationLadder: unknown[];
  communicationExpectations: Record<string, unknown>;
  reviewExpectations: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationServiceProfileAssignment = {
  id: string;
  tenantId: string;
  documentId: string | null;
  operationId: string | null;
  caseGroupId: string | null;
  profileId: string;
  assignmentSource: "policy" | "manual" | "inherited" | "system";
  assignedAt: string;
  assignedBy: string | null;
};

export type OperationServiceObligation = {
  id: string;
  tenantId: string;
  documentId: string | null;
  operationId: string | null;
  profileId: string;
  obligationType: string;
  obligationStatus: ObligationStatus;
  dueAt: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type EffectiveProfileSummaryDto = {
  profileId: string;
  profileCode: string;
  profileName: string;
  assignmentSource: string;
  activeObligations: number;
  breachedObligations: number;
};

export type ServiceBadge = "active" | "breached" | "met" | "waived";
