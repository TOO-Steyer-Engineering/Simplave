/**
 * P43a: Pure builders for document operations workspace composition.
 * Reuses existing summaries and badges from playbooks, escalations, orchestration, governance, analytics, reviews, and audit/reporting.
 */

import type {
  WorkspaceSection,
  WorkspaceSectionId,
  WorkspaceQuickAction,
  OperatorStateSummary,
  WorkspaceCompositionContext,
} from "./document-operations-workspace-types";
import { WORKSPACE_SECTION_ORDER } from "./document-operations-workspace-types";

export type WorkspaceBuildInput = {
  context: WorkspaceCompositionContext;
  attentionSummary: OperatorStateSummary;
  quickActions: WorkspaceQuickAction[];
};

export type DocumentOperationsWorkspace = {
  documentType: string;
  documentId: string;
  sections: WorkspaceSection[];
  quickActions: WorkspaceQuickAction[];
  attentionSummary: OperatorStateSummary;
};

export function buildDocumentOperationsWorkspace(input: WorkspaceBuildInput): DocumentOperationsWorkspace {
  const sections = resolveWorkspaceSections(input.context);
  const quickActions = resolveWorkspaceQuickActions(input.quickActions, input.context);
  const attentionSummary = computeWorkspaceAttentionSummary(input.attentionSummary);
  const sortedSections = sortWorkspaceSections(sections, input.context);

  return {
    documentType: input.context.documentType,
    documentId: input.context.documentId,
    sections: sortedSections,
    quickActions,
    attentionSummary,
  };
}

export function resolveWorkspaceSections(ctx: WorkspaceCompositionContext): WorkspaceSection[] {
  const sections: WorkspaceSection[] = WORKSPACE_SECTION_ORDER.map((id, idx) => ({
    id,
    priority: idx,
    titleKey: `operationWorkspace.sections.${id}`,
    visible: true,
    pinned: shouldPinSection(id, ctx),
    roleVisibility: "all",
    stateConditions: [],
  }));
  return sections;
}

function shouldPinSection(id: WorkspaceSectionId, ctx: WorkspaceCompositionContext): boolean {
  if (id === "attention" && (ctx.slaState === "breach" || ctx.hasActiveMajorIncident || ctx.hasPendingApproval)) return true;
  if (id === "action-center" && (ctx.hasOpenEscalation || ctx.hasActivePlaybook)) return true;
  if (id === "governance" && ctx.hasPendingApproval) return true;
  if (id === "escalations" && ctx.hasOpenEscalation) return true;
  return false;
}

export function resolveWorkspaceQuickActions(
  actions: WorkspaceQuickAction[],
  ctx: WorkspaceCompositionContext
): WorkspaceQuickAction[] {
  return actions.filter((a) => a.availabilityBadge !== "hidden");
}

export function computeWorkspaceAttentionSummary(summary: OperatorStateSummary): OperatorStateSummary {
  return { ...summary };
}

export function sortWorkspaceSections(
  sections: WorkspaceSection[],
  ctx: WorkspaceCompositionContext
): WorkspaceSection[] {
  const pinned = sections.filter((s) => s.pinned);
  const unpinned = sections.filter((s) => !s.pinned);
  const byPriority = (a: WorkspaceSection, b: WorkspaceSection) => a.priority - b.priority;
  pinned.sort(byPriority);
  unpinned.sort(byPriority);
  return [...pinned, ...unpinned];
}
