/**
 * P43p: Strict types for draft playbooks, draft steps, validation findings, simulation contexts, and preview summaries.
 */

export type PlaybookDraftStatus = "draft" | "in_review" | "validated" | "archived" | "published";

export type OperationPlaybookDraft = {
  id: string;
  tenantId: string;
  basePlaybookId: string | null;
  code: string;
  name: string;
  status: PlaybookDraftStatus;
  scopeFilters: Record<string, unknown>;
  simulationDefaults: Record<string, unknown>;
  validationSummary: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationPlaybookDraftStep = {
  id: string;
  tenantId: string;
  draftId: string;
  stepOrder: number;
  actionType: string;
  requirementType: string;
  skippable: boolean;
  conditionalLogic: Record<string, unknown>;
  evidenceRequirements: Record<string, unknown>;
  transitionPayload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type ValidationFinding = {
  stepId?: string;
  findingType: string;
  message: string;
  severity: "info" | "warning" | "critical";
  remediationHint?: string;
};

export type SimulationContext = {
  mode: "sample" | "live_readonly";
  documentType?: string;
  operationType?: string;
  contextPayload: Record<string, unknown>;
};

export type PreviewSummaryDto = {
  draftId: string;
  stepCount: number;
  eligibilityScope: string;
  validationIssueCount: number;
  readyForPublish: boolean;
};
