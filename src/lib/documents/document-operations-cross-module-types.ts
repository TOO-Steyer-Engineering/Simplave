/**
 * P43x: Strict types for cross-module links, normalized external summaries, fallback states, and badges.
 */

export type CrossModuleLinkType = "project" | "hr" | "finance_master" | "customer" | "workflow" | "other";

export type OperationCrossModuleLink = {
  id: string;
  tenantId: string;
  documentId: string | null;
  operationId: string | null;
  linkType: CrossModuleLinkType;
  externalReferenceId: string;
  externalReferenceCode: string | null;
  status: string;
  summaryPayload: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProjectOperationalContextDto = {
  projectId: string;
  projectCode: string | null;
  title: string | null;
  status: string | null;
};

export type HrOperationalContextDto = {
  resourceId: string;
  resourceCode: string | null;
  name: string | null;
  role: string | null;
};

export type FinanceMasterContextDto = {
  referenceId: string;
  referenceCode: string | null;
  type: string | null;
  summary: string | null;
};

export type CrossModuleIntegrationSummaryDto = {
  projectContext: ProjectOperationalContextDto | null;
  hrContext: HrOperationalContextDto | null;
  financeContext: FinanceMasterContextDto | null;
  gaps: string[];
  fallbackMessage: string | null;
};

export type CrossModuleBadge = "linked" | "partial" | "unavailable";
