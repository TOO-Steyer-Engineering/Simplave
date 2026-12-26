/**
 * P43f: Strict types for policies, signal inputs, scored outputs, alerts, explainability payloads, and dashboard summaries.
 */

export type PredictiveSignalType = "sla_breach_risk" | "escalation_risk" | "ownership_pressure" | "review_backlog_pressure";

export type PredictiveRiskLevel = "low" | "medium" | "high" | "critical";

export type PredictiveAlertStatus = "open" | "acknowledged" | "resolved" | "dismissed";

export type PredictivePolicy = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  status: string;
  signalType: PredictiveSignalType;
  thresholdConfig: Record<string, unknown>;
  scoringRules: Record<string, unknown>;
  appliesToScope: Record<string, unknown>;
};

export type PredictiveSignalInput = {
  openCount: number;
  breachedCount: number;
  escalatedCount: number;
  unassignedCount: number;
  overdueReviewCount: number;
  urgencyScore: number;
};

export type PredictiveSignalOutput = {
  signalType: PredictiveSignalType;
  score: number;
  riskLevel: PredictiveRiskLevel;
  factors: string[];
};

export type PredictiveAlert = {
  id: string;
  documentId: string | null;
  signalType: string;
  riskLevel: PredictiveRiskLevel;
  triggerReason: string;
  recommendedAction: Record<string, unknown>;
  status: PredictiveAlertStatus;
  createdAt: string;
};
