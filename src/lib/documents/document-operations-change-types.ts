/**
 * P43s: Strict types for change packages, package items, rollout states, release summaries, rollback hints, and badges.
 */

export type OperationChangePackageStatus =
  | "draft"
  | "review"
  | "approved"
  | "scheduled"
  | "active"
  | "rolled_back"
  | "archived";

export type OperationChangePackage = {
  id: string;
  tenantId: string;
  packageCode: string;
  title: string;
  status: OperationChangePackageStatus;
  releaseNotes: Record<string, unknown>;
  activationWindow: Record<string, unknown>;
  rollbackReference: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationChangePackageItem = {
  id: string;
  tenantId: string;
  packageId: string;
  itemOrder: number;
  itemDomain: string;
  itemReferenceId: string | null;
  intendedChangeType: string;
  payload: Record<string, unknown>;
  validationStatus: string;
  createdAt: string;
};

export type OperationChangeEvent = {
  id: string;
  tenantId: string;
  packageId: string;
  eventType: string;
  payload: Record<string, unknown>;
  actorType: string | null;
  actorLabel: string | null;
  createdAt: string;
};

export type ReleaseSummaryDto = {
  affectedDomains: string[];
  affectedRulesCount: number;
  affectedProfilesCount: number;
  affectedTemplatesCount: number;
  affectedPlaybooksCount: number;
  affectedControlsCount: number;
  affectedOptimizationProfilesCount: number;
  expectedImpact: string;
};

export type RolloutReadinessDto = {
  ready: boolean;
  blockers: string[];
  warnings: string[];
};

export type RollbackReferenceDto = {
  packageId: string;
  packageCode: string;
  rollbackSteps: string[];
  rollbackNotes: string;
};

export type ChangeBadge = "draft" | "pending_review" | "approved" | "scheduled" | "active" | "rolled_back" | "archived";
