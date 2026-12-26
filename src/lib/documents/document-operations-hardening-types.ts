/**
 * OPS_LATER_HARDENING_01: Strict types for hardening findings, runtime-risk classes,
 * fallback states, and readiness checks.
 */

export type RuntimeRiskClass =
  | "critical"
  | "high"
  | "medium"
  | "low";

export type HardeningFinding = {
  workflowKey: string;
  riskClass: RuntimeRiskClass;
  writeFrequency: "high" | "medium" | "low";
  userImpact: "high" | "medium" | "low";
  idempotencyReviewed: boolean;
  retryProtected: boolean;
  duplicateDetection: boolean;
  timeoutHandling: boolean;
  degradedModeGuidance: boolean;
};

export type FallbackState = {
  workflowKey: string;
  degradedCondition: string;
  fallbackBehavior: string;
  userVisible: boolean;
};

export type ProductionReadinessCheck = {
  id: string;
  area: string;
  description: string;
  required: boolean;
  status: "pass" | "fail" | "unknown";
};
