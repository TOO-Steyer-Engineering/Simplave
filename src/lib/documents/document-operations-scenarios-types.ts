/**
 * P43i: Strict types for scenario profiles, manager controls, baseline inputs, intervention configs, forecast outputs, and delta summaries.
 */

export type ScenarioProfileStatus = "draft" | "active" | "archived";

export type ScenarioType = "capacity" | "sla" | "review_backlog" | "escalation_mix" | "composite";

export type ScenarioRunStatus = "generated" | "applied" | "archived";

export type ScenarioProfile = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  status: ScenarioProfileStatus;
  scenarioType: ScenarioType;
  assumptionConfig: Record<string, unknown>;
  thresholdProfile: Record<string, unknown>;
  createdBy: string | null;
  updatedAt: string;
};

export type ScenarioRun = {
  id: string;
  tenantId: string;
  profileId: string;
  runScope: string;
  baselineReference: Record<string, unknown>;
  interventionConfig: Record<string, unknown>;
  resultPayload: Record<string, unknown>;
  runStatus: ScenarioRunStatus;
  createdBy: string | null;
  createdAt: string;
};

export type ManagerControl = {
  id: string;
  tenantId: string;
  controlScope: string;
  controlCode: string;
  controlValue: Record<string, unknown>;
  status: string;
  updatedBy: string | null;
  updatedAt: string;
};

export type ScenarioBaselineInput = {
  queueMetrics?: Record<string, number>;
  capacityMetrics?: Record<string, number>;
  predictiveSignals?: Record<string, number>;
  reviewBacklog?: number;
};

export type ScenarioInterventionConfig = {
  capacityAdjustments?: Record<string, number>;
  thresholdOverrides?: Record<string, number>;
  assignmentShifts?: Record<string, unknown>;
};

export type ScenarioDeltaSummary = {
  metric: string;
  baseline: number;
  proposed: number;
  delta: number;
  deltaPercent: number;
};
