/**
 * P43e: Strict types for assist templates, prefill payloads, action bundles, recommendation summaries, run state, and badges.
 */

export type AssistTemplateStatus = "draft" | "active" | "archived";

export type AssistRunStatus = "proposed" | "applied" | "skipped" | "blocked" | "cancelled";

export type AssistRunItemStatus = "pending" | "applied" | "skipped" | "blocked" | "error";

export type AssistRunLaunchedFrom = "single" | "bulk" | "workspace" | "queue";

export type AssistFlowTemplate = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  status: AssistTemplateStatus;
  triggerContext: Record<string, unknown>;
  recommendedActions: string[];
  prefillPayload: Record<string, unknown>;
  bulkAllowed: boolean;
  governanceSensitive: boolean;
  createdBy: string | null;
  updatedAt: string;
};

export type AssistFlowRun = {
  id: string;
  tenantId: string;
  documentId: string;
  operationId: string | null;
  templateId: string;
  runStatus: AssistRunStatus;
  launchedFrom: AssistRunLaunchedFrom;
  blockedReason: string | null;
  appliedSummary: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
};

export type AssistFlowRunItem = {
  id: string;
  runId: string;
  itemOrder: number;
  actionType: string;
  actionStatus: AssistRunItemStatus;
  prefillSnapshot: Record<string, unknown>;
  executionResult: Record<string, unknown>;
  executedAt: string | null;
};

export type AssistActionBundle = {
  actions: Array<{ actionType: string; prefill: Record<string, unknown> }>;
  blockedReason: string | null;
  canApply: boolean;
};

export type AssistRecommendationSummary = {
  templateId: string;
  templateCode: string;
  templateName: string;
  actionCount: number;
  blockedReason: string | null;
  canApply: boolean;
};
