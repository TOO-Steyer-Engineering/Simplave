/**
 * P43a: View model mapping existing P42 subsystem data into a unified UI view model.
 * Does not duplicate subsystem business logic; composes from playbooks, escalations, orchestration, governance, analytics, reviews, audit/reporting.
 */

import type {
  DocumentOperationsWorkspace,
} from "./document-operations-workspace-builder";
import type {
  WorkspaceSection,
  WorkspaceQuickAction,
  OperatorStateSummary,
} from "./document-operations-workspace-types";
import type { NextBestAction } from "./document-operations-next-actions";

export type WorkspacePanelViewModel = {
  documentType: string;
  documentId: string;
  sections: WorkspaceSectionViewModel[];
  quickActions: WorkspaceQuickActionViewModel[];
  attentionRail: AttentionRailViewModel;
  actionCenter: ActionCenterViewModel;
};

export type WorkspaceSectionViewModel = {
  id: string;
  titleKey: string;
  visible: boolean;
  pinned: boolean;
  priority: number;
};

export type WorkspaceQuickActionViewModel = {
  id: string;
  actionType: string;
  labelKey: string;
  availabilityBadge: string;
  blockedReasonKey: string | null;
  urgency: string;
};

export type AttentionRailViewModel = {
  slaRiskCount: number;
  slaBreachCount: number;
  unassignedCount: number;
  criticalEscalationCount: number;
  pendingApprovalCount: number;
  activeIncidentCount: number;
  overdueReviewActionCount: number;
  integrityWarningCount: number;
  hasCritical: boolean;
};

export type ActionCenterViewModel = {
  nextActions: NextBestActionViewModel[];
  blockedCount: number;
  availableCount: number;
};

export type NextBestActionViewModel = {
  id: string;
  actionType: string;
  labelKey: string;
  urgency: string;
  blockedReasonKey: string | null;
  availabilityBadge: string;
};

export function mapWorkspaceToPanelViewModel(
  workspace: DocumentOperationsWorkspace,
  nextActions: NextBestAction[]
): WorkspacePanelViewModel {
  return {
    documentType: workspace.documentType,
    documentId: workspace.documentId,
    sections: workspace.sections.map(mapSectionToViewModel),
    quickActions: workspace.quickActions.map(mapQuickActionToViewModel),
    attentionRail: mapAttentionSummaryToRailViewModel(workspace.attentionSummary),
    actionCenter: mapNextActionsToActionCenterViewModel(nextActions),
  };
}

function mapSectionToViewModel(s: WorkspaceSection): WorkspaceSectionViewModel {
  return {
    id: s.id,
    titleKey: s.titleKey,
    visible: s.visible,
    pinned: s.pinned,
    priority: s.priority,
  };
}

function mapQuickActionToViewModel(a: WorkspaceQuickAction): WorkspaceQuickActionViewModel {
  return {
    id: a.id,
    actionType: a.actionType,
    labelKey: a.labelKey,
    availabilityBadge: a.availabilityBadge ?? "available",
    blockedReasonKey: a.blockedReasonKey ?? null,
    urgency: "medium",
  };
}

function mapAttentionSummaryToRailViewModel(s: OperatorStateSummary): AttentionRailViewModel {
  const hasCritical =
    s.slaBreachCount > 0 ||
    s.criticalEscalationCount > 0 ||
    s.activeIncidentCount > 0 ||
    s.integrityWarningCount > 0;
  return {
    slaRiskCount: s.slaRiskCount,
    slaBreachCount: s.slaBreachCount,
    unassignedCount: s.unassignedCount,
    criticalEscalationCount: s.criticalEscalationCount,
    pendingApprovalCount: s.pendingApprovalCount,
    activeIncidentCount: s.activeIncidentCount,
    overdueReviewActionCount: s.overdueReviewActionCount,
    integrityWarningCount: s.integrityWarningCount,
    hasCritical,
  };
}

function mapNextActionsToActionCenterViewModel(actions: NextBestAction[]): ActionCenterViewModel {
  const blockedCount = actions.filter((a) => a.availabilityBadge === "blocked").length;
  const availableCount = actions.filter((a) => a.availabilityBadge === "available").length;
  return {
    nextActions: actions.map((a) => ({
      id: a.id,
      actionType: a.actionType,
      labelKey: a.labelKey,
      urgency: a.urgency,
      blockedReasonKey: a.blockedReason,
      availabilityBadge: a.availabilityBadge,
    })),
    blockedCount,
    availableCount,
  };
}
