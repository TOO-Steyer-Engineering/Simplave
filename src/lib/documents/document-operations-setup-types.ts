/**
 * OPS_OPTIONAL_SETUP_03: Strict types for starter packages, setup steps,
 * recommendation summaries, and compatibility findings.
 */

export type SetupStepState =
  | "not_started"
  | "ready_to_import"
  | "imported"
  | "configured"
  | "ready_for_certification"
  | "completed";

export type TenantEnablementTrack = "minimal" | "recommended" | "advanced" | "compliance_heavy";

export type OperationStarterPackage = {
  id: string;
  code: string;
  name: string;
  track: TenantEnablementTrack;
  baselineIds: string[];
  benchmarkProfileIds: string[];
  certificationGoalIds: string[];
};

export type SetupStep = {
  id: string;
  stepKey: string;
  state: SetupStepState;
  order: number;
  dependsOn: string[];
};

export type RecommendationSummary = {
  packageId: string;
  packageCode: string;
  packageName: string;
  matchScore: number;
  reasonKeys: string[];
};

export type CompatibilityFinding = {
  packageId: string;
  findingType: "compatible" | "partial" | "blocked";
  messageKey: string;
};
