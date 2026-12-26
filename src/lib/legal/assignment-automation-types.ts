/**
 * P2.15: Assignment Automation Policies, Routing Presets & Triage Playbooks
 */

import type { CaseType } from "./resolution-workflow";
import type { LegalWorkQueueFilter, LegalWorkQueueSort } from "./governance-work-queue";

export type AssignmentAutomationLevel =
  | "suggestion_only"
  | "allow_quick_assign"
  | "allow_preset_routing"
  | "auto_assign_disabled";

export type EffectiveAssignmentAutomationPolicy = {
  tenantId: string;
  automationLevel: AssignmentAutomationLevel;
  allowQuickAssign: boolean;
  allowPresetRouting: boolean;
  autoAssignDisabled: boolean;
  isDefault: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
};

export type RoutingPresetConfig = {
  caseTypes?: CaseType[];
  governanceState?: "any" | "escalated" | "not_escalated";
  dueBucket?: "any" | "overdue" | "due_soon" | "on_track";
  teamPreference?: string;
  assigneePreference?: string;
  fallbackTeamKey?: string;
};

export type RoutingPresetVisibility = "personal" | "tenant";

export type RoutingPreset = {
  id: string;
  tenantId: string;
  createdBy: string;
  name: string;
  visibility: RoutingPresetVisibility;
  config: RoutingPresetConfig;
  createdAt: string;
  updatedAt: string;
};

export type TriagePlaybookApplicabilityConditions = {
  caseTypes?: CaseType[];
  governanceState?: "any" | "escalated" | "not_escalated";
  dueBucket?: "any" | "overdue" | "due_soon" | "on_track";
};

export type TriagePlaybookConfig = {
  applicabilityConditions?: TriagePlaybookApplicabilityConditions;
  recommendedActions?: string[];
  recommendedFilter?: Partial<LegalWorkQueueFilter>;
  recommendedSort?: LegalWorkQueueSort;
  priorityHint?: string;
};

export type TriagePlaybookVisibility = "personal" | "tenant";

export type TriagePlaybook = {
  id: string;
  tenantId: string;
  createdBy: string;
  name: string;
  visibility: TriagePlaybookVisibility;
  config: TriagePlaybookConfig;
  createdAt: string;
  updatedAt: string;
};

export type AutomationVisibilityMetrics = {
  presetUsageCount: number;
  playbookUsageCount: number;
  quickAssignAllowedCases: number;
  routedByPresetCount: number;
  blockedByPolicyCount: number;
};
