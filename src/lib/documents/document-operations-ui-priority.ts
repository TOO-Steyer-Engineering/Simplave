/**
 * OPS_OPTIONAL_UX_01: Pure helpers for operator prioritization, quick paths,
 * attention tiers, blocked guidance, and compact panel ordering.
 */

import type {
  UiAttentionTier,
  OperatorQuickPathItem,
  CompactCardConfig,
  BlockedStateGuidance,
} from "./document-operations-ui-priority-types";

/** Minimal shape for priority computation; satisfied by QueueItem and QueueRowViewModel */
export type PriorityAwareItem = {
  id: string;
  severity: string;
  slaState: string;
  hasOpenEscalation: boolean;
  hasPendingApproval: boolean;
  ownershipState?: string;
  attentionBucket?: string;
};

export function prioritizeOperatorActions<T extends PriorityAwareItem>(
  items: T[],
  tierOrder: UiAttentionTier[] = ["urgent", "blocked", "pending_approval", "recommended", "informational", "historical"]
): T[] {
  const orderMap = tierOrder.reduce((acc, t, i) => {
    acc[t] = i;
    return acc;
  }, {} as Record<string, number>);

  const tierForItem = (i: PriorityAwareItem): UiAttentionTier => {
    if (i.slaState === "breach" || i.severity === "critical") return "urgent";
    if (i.hasPendingApproval) return "pending_approval";
    if (i.hasOpenEscalation) return "blocked";
    if (i.ownershipState === "unassigned" || i.attentionBucket === "unassigned") return "recommended";
    return "informational";
  };

  return [...items].sort((a, b) => {
    const ta = orderMap[tierForItem(a)] ?? 99;
    const tb = orderMap[tierForItem(b)] ?? 99;
    return ta - tb;
  });
}

export function buildOperatorQuickPaths(
  context: {
    hasQueueAccess: boolean;
    hasApprovalAccess: boolean;
    hasEscalationAccess: boolean;
  }
): OperatorQuickPathItem[] {
  const paths: OperatorQuickPathItem[] = [];
  if (context.hasQueueAccess) {
    paths.push({
      id: "queue-triage",
      actionType: "triage",
      labelKey: "operationUiPolish.quickPaths.triage",
      tier: "recommended",
      clickDepth: 1,
      requiresApproval: false,
    });
    paths.push({
      id: "queue-bulk",
      actionType: "bulk_assign",
      labelKey: "operationUiPolish.quickPaths.bulkAssign",
      tier: "recommended",
      clickDepth: 2,
      requiresApproval: false,
    });
  }
  if (context.hasApprovalAccess) {
    paths.push({
      id: "approval-pending",
      actionType: "approval_pending",
      labelKey: "operationUiPolish.quickPaths.approvalPending",
      tier: "pending_approval",
      clickDepth: 1,
      requiresApproval: true,
    });
  }
  if (context.hasEscalationAccess) {
    paths.push({
      id: "escalation-review",
      actionType: "escalation_review",
      labelKey: "operationUiPolish.quickPaths.escalationReview",
      tier: "urgent",
      clickDepth: 2,
      requiresApproval: false,
    });
  }
  return paths;
}

export function computeOperatorAttentionTiers(
  items: PriorityAwareItem[]
): Record<UiAttentionTier, number> {
  const tiers: Record<UiAttentionTier, number> = {
    urgent: 0,
    blocked: 0,
    pending_approval: 0,
    recommended: 0,
    informational: 0,
    historical: 0,
  };
  for (const i of items) {
    if (i.slaState === "breach" || i.severity === "critical") tiers.urgent++;
    else if (i.hasPendingApproval) tiers.pending_approval++;
    else if (i.hasOpenEscalation) tiers.blocked++;
    else if (i.ownershipState === "unassigned" || i.attentionBucket === "unassigned") tiers.recommended++;
    else tiers.informational++;
  }
  return tiers;
}

export function buildBlockedStateGuidance(
  blockedReason: string | null,
  context?: { hasApproval?: boolean }
): BlockedStateGuidance | null {
  if (!blockedReason) return null;
  return {
    type: "blocked",
    reasonKey: blockedReason,
    suggestedActionKey: context?.hasApproval ? "operationUiPolish.blocked.approvalRequired" : undefined,
  };
}

export function resolveCompactPanelOrdering(
  panels: CompactCardConfig[],
  compactMode: boolean
): CompactCardConfig[] {
  return [...panels]
    .filter((p) => p.visible)
    .sort((a, b) => a.order - b.order)
    .map((p) =>
      compactMode
        ? { ...p, density: "compact" as const }
        : p
    );
}
