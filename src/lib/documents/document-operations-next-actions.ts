/**
 * P43a: Deterministic helpers for next-best-action resolution, urgency grouping, blocked reasons, and availability badges.
 */

export type NextBestAction = {
  id: string;
  actionType: string;
  labelKey: string;
  urgency: "critical" | "high" | "medium" | "low";
  blockedReason: string | null;
  availabilityBadge: "available" | "blocked" | "requires_approval" | "hidden";
  requiresApproval: boolean;
};

export type NextActionContext = {
  hasBreachedSla: boolean;
  hasOpenEscalation: boolean;
  hasPendingApproval: boolean;
  hasActiveMajorIncident: boolean;
  hasActivePlaybook: boolean;
  severity: string | null;
  ownershipState: "assigned" | "unassigned";
};

export function resolveNextBestActions(
  context: NextActionContext,
  candidateActions: Array<{ id: string; actionType: string; labelKey: string; requiresApproval?: boolean }>
): NextBestAction[] {
  const actions: NextBestAction[] = [];
  for (const c of candidateActions) {
    const blockedReason = computeActionBlockedReason(c, context);
    const availabilityBadge = computeActionAvailabilityBadge(c, context, blockedReason);
    const urgency = inferUrgency(c.actionType, context);
    actions.push({
      id: c.id,
      actionType: c.actionType,
      labelKey: c.labelKey,
      urgency,
      blockedReason,
      availabilityBadge,
      requiresApproval: c.requiresApproval ?? false,
    });
  }
  return groupActionsByUrgency(actions);
}

export function groupActionsByUrgency(actions: NextBestAction[]): NextBestAction[] {
  const order: Array<NextBestAction["urgency"]> = ["critical", "high", "medium", "low"];
  return [...actions].sort((a, b) => order.indexOf(a.urgency) - order.indexOf(b.urgency));
}

export function computeActionBlockedReason(
  action: { actionType: string; requiresApproval?: boolean },
  context: NextActionContext
): string | null {
  if (context.hasActiveMajorIncident && !["major_incident_close", "major_incident_mitigate"].includes(action.actionType)) {
    return "operationWorkspace.blocked.majorIncidentActive";
  }
  if (context.hasPendingApproval && action.requiresApproval) {
    return "operationWorkspace.blocked.pendingApproval";
  }
  if (context.hasBreachedSla && ["escalation_dismiss", "playbook_skip_step"].includes(action.actionType)) {
    return "operationWorkspace.blocked.slaBreach";
  }
  return null;
}

export function computeActionAvailabilityBadge(
  action: { actionType: string; requiresApproval?: boolean },
  context: NextActionContext,
  blockedReason: string | null
): "available" | "blocked" | "requires_approval" | "hidden" {
  if (blockedReason) return "blocked";
  if (action.requiresApproval && context.hasPendingApproval) return "requires_approval";
  return "available";
}

function inferUrgency(actionType: string, context: NextActionContext): NextBestAction["urgency"] {
  if (context.hasBreachedSla || context.hasActiveMajorIncident) return "critical";
  if (context.hasOpenEscalation && actionType.includes("escalation")) return "high";
  if (context.hasPendingApproval && actionType.includes("approval")) return "high";
  if (context.hasActivePlaybook && actionType.includes("playbook")) return "medium";
  return "low";
}
