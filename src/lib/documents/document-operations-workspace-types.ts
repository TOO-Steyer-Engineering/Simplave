/**
 * P43a: Shared workspace composition contract for unified document-operations operator surface.
 * Strict section IDs, section priorities, quick-action definitions, operator-state summaries, and role-visibility rules.
 */

export type WorkspaceSectionId =
  | "overview"
  | "attention"
  | "action-center"
  | "governance"
  | "escalations"
  | "playbooks"
  | "collaboration"
  | "review-and-analytics"
  | "audit-and-reporting"
  | "history";

export type WorkspaceSectionPriority = number;

export const WORKSPACE_SECTION_ORDER: WorkspaceSectionId[] = [
  "overview",
  "attention",
  "action-center",
  "governance",
  "escalations",
  "playbooks",
  "collaboration",
  "review-and-analytics",
  "audit-and-reporting",
  "history",
];

export type WorkspaceSection = {
  id: WorkspaceSectionId;
  priority: WorkspaceSectionPriority;
  titleKey: string;
  visible: boolean;
  pinned: boolean;
  roleVisibility: RoleVisibilityRule;
  stateConditions: SectionStateCondition[];
};

export type RoleVisibilityRule = "all" | "finance.read" | "finance.write" | "finance.manage" | "admin";

export type SectionStateCondition = {
  documentState?: string[];
  severity?: string[];
  ownershipState?: "assigned" | "unassigned" | "any";
  slaState?: "ok" | "risk" | "breach" | "any";
  hasActiveMajorIncident?: boolean;
  hasOpenEscalation?: boolean;
  hasPendingApproval?: boolean;
};

export type WorkspaceQuickAction = {
  id: string;
  actionType: string;
  labelKey: string;
  iconKey?: string;
  targetSection?: WorkspaceSectionId;
  requiresApproval?: boolean;
  blockedReasonKey?: string | null;
  availabilityBadge?: "available" | "blocked" | "requires_approval" | "hidden";
};

export type OperatorStateSummary = {
  slaRiskCount: number;
  slaBreachCount: number;
  unassignedCount: number;
  criticalEscalationCount: number;
  pendingApprovalCount: number;
  activeIncidentCount: number;
  overdueReviewActionCount: number;
  integrityWarningCount: number;
};

export type WorkspaceCompositionContext = {
  documentType: string;
  documentId: string;
  documentStatus: string;
  severity: string | null;
  ownershipState: "assigned" | "unassigned";
  slaState: "ok" | "risk" | "breach" | "unknown";
  hasActiveMajorIncident: boolean;
  hasOpenEscalation: boolean;
  hasPendingApproval: boolean;
  hasActivePlaybook: boolean;
  userRoles: string[];
};
