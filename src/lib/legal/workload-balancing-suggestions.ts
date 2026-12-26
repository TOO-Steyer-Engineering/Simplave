/**
 * P2.14: Workload Balancing, Assignment Suggestions & Escalation Routing
 */

import type { LegalWorkQueueItem } from "./governance-work-queue";
import type { AssignableUser } from "./governance-work-queue";

/** Schwellwert: Assignee gilt als überlastet, wenn aktive Fälle >= diesem Wert */
export const OVERLOAD_THRESHOLD = 15;

/** Schwellwert: Assignee gilt als unterlastet, wenn aktive Fälle <= diesem Wert */
export const UNDERLOAD_THRESHOLD = 3;

export type AssigneeWorkloadDetail = {
  assigneeUserId: string;
  assigneeName: string;
  assignedOpenCount: number;
  assignedCriticalCount: number;
  overdueAssignedCount: number;
  backlogShare: number;
  isOverloaded: boolean;
  isUnderloaded: boolean;
};

export type WorkloadBalancingMetrics = {
  totalAssigned: number;
  overloadedAssignees: number;
  underloadedAssignees: number;
  assigneeDetails: AssigneeWorkloadDetail[];
};

export type AssignmentSuggestionReason =
  | "lower_workload"
  | "team_match"
  | "escalated_unassigned"
  | "underloaded"
  | "last_known_team";

export type AssignmentSuggestion = {
  assigneeUserId: string;
  assigneeName: string;
  reason: AssignmentSuggestionReason;
  reasonLabel: string;
  score: number;
};

export type EscalationRoutingHint = {
  type: "escalated_unassigned" | "critical_unassigned" | "overdue_unassigned";
  suggestedAssignees: AssignmentSuggestion[];
  fallbackTeamKey: string | null;
};

export type RoutingVisibilityMetrics = {
  overloadedAssignees: number;
  unassignedCriticalWithSuggestion: number;
  routedEscalationsCount: number;
  suggestionCoverage: number;
};

/**
 * Berechnet Workload-Balancing-Metriken aus Queue-Items und Workload-by-Assignee.
 */
export function computeWorkloadBalancingMetrics(
  items: LegalWorkQueueItem[],
  workloadByAssignee: Array<{ assigneeUserId: string; assigneeName: string; activeCount: number }>,
  totalActive: number
): WorkloadBalancingMetrics {
  const assigneeDetails: AssigneeWorkloadDetail[] = [];
  const assigneeCritical = new Map<string, number>();
  const assigneeOverdue = new Map<string, number>();

  for (const item of items) {
    if (!item.assigneeUserId) continue;
    assigneeCritical.set(item.assigneeUserId, (assigneeCritical.get(item.assigneeUserId) ?? 0) + (item.queuePriorityBand === "critical" ? 1 : 0));
    const isOverdue = item.slaStatus === "overdue" || item.slaStatus === "governance_escalated";
    if (isOverdue) {
      assigneeOverdue.set(item.assigneeUserId, (assigneeOverdue.get(item.assigneeUserId) ?? 0) + 1);
    }
  }

  for (const w of workloadByAssignee) {
    const assignedOpenCount = w.activeCount;
    const assignedCriticalCount = assigneeCritical.get(w.assigneeUserId) ?? 0;
    const overdueAssignedCount = assigneeOverdue.get(w.assigneeUserId) ?? 0;
    const backlogShare = totalActive > 0 ? assignedOpenCount / totalActive : 0;
    const isOverloaded = assignedOpenCount >= OVERLOAD_THRESHOLD;
    const isUnderloaded = assignedOpenCount <= UNDERLOAD_THRESHOLD;
    assigneeDetails.push({
      assigneeUserId: w.assigneeUserId,
      assigneeName: w.assigneeName,
      assignedOpenCount,
      assignedCriticalCount,
      overdueAssignedCount,
      backlogShare,
      isOverloaded,
      isUnderloaded,
    });
  }

  const overloadedAssignees = assigneeDetails.filter((d) => d.isOverloaded).length;
  const underloadedAssignees = assigneeDetails.filter((d) => d.isUnderloaded).length;

  return {
    totalAssigned: workloadByAssignee.reduce((s, w) => s + w.activeCount, 0),
    overloadedAssignees,
    underloadedAssignees,
    assigneeDetails,
  };
}

/**
 * Erzeugt Assignment-Vorschläge für einen unassigned Fall.
 */
export function computeAssignmentSuggestions(
  resolutionId: string,
  item: LegalWorkQueueItem,
  assignableUsers: AssignableUser[],
  workloadBalancing: WorkloadBalancingMetrics,
  teamKeysInUse: string[]
): AssignmentSuggestion[] {
  const suggestions: AssignmentSuggestion[] = [];
  const isEscalated = Boolean(item.governanceEscalatedAt) || item.slaStatus === "governance_escalated";

  for (const user of assignableUsers) {
    const detail = workloadBalancing.assigneeDetails.find((d) => d.assigneeUserId === user.id);
    const assignedOpenCount = detail?.assignedOpenCount ?? 0;
    const isUnderloaded = detail?.isUnderloaded ?? (assignedOpenCount <= UNDERLOAD_THRESHOLD);
    const maxLoad = workloadBalancing.assigneeDetails.reduce((a, d) => Math.max(a, d.assignedOpenCount), 0);
    const hasLowerWorkload = !detail || detail.assignedOpenCount < Math.max(maxLoad, 1);

    let score = 0;
    let reason: AssignmentSuggestionReason = "lower_workload";
    let reasonLabel = "lower_workload";

    if (isUnderloaded) {
      score += 50;
      reason = "underloaded";
      reasonLabel = "underloaded";
    } else if (hasLowerWorkload) {
      score += 30;
      reason = "lower_workload";
      reasonLabel = "lower_workload";
    }

    const teamMatch = item.assigneeTeamKey && teamKeysInUse.includes(item.assigneeTeamKey);
    if (teamMatch) {
      score += 20;
      reason = "team_match";
      reasonLabel = "team_match";
    }

    if (isEscalated && !item.assigneeUserId) {
      score += 10;
      if (reason === "lower_workload") {
        reason = "escalated_unassigned";
        reasonLabel = "escalated_unassigned";
      }
    }

    if (score > 0) {
      suggestions.push({
        assigneeUserId: user.id,
        assigneeName: user.label,
        reason,
        reasonLabel,
        score,
      });
    }
  }

  return suggestions.sort((a, b) => b.score - a.score).slice(0, 5);
}

/**
 * Erzeugt Escalation-Routing-Hinweise für einen Fall.
 */
export function computeEscalationRoutingHint(
  item: LegalWorkQueueItem,
  suggestions: AssignmentSuggestion[],
  fallbackTeamKey: string | null
): EscalationRoutingHint | null {
  if (item.assigneeUserId) return null;
  const isCritical = item.queuePriorityBand === "critical";
  const isEscalated = Boolean(item.governanceEscalatedAt) || item.slaStatus === "governance_escalated";
  const isOverdue = item.slaStatus === "overdue" || item.slaStatus === "governance_escalated";

  if (isEscalated) {
    return { type: "escalated_unassigned", suggestedAssignees: suggestions, fallbackTeamKey };
  }
  if (isCritical && isOverdue) {
    return { type: "critical_unassigned", suggestedAssignees: suggestions, fallbackTeamKey };
  }
  if (isOverdue) {
    return { type: "overdue_unassigned", suggestedAssignees: suggestions, fallbackTeamKey };
  }
  return null;
}

/**
 * Berechnet Routing-Visibility-Metriken.
 */
export function computeRoutingVisibilityMetrics(
  items: LegalWorkQueueItem[],
  suggestionsByResolution: Map<string, AssignmentSuggestion[]>,
  workloadBalancing: WorkloadBalancingMetrics
): RoutingVisibilityMetrics {
  let unassignedCriticalWithSuggestion = 0;
  let routedEscalationsCount = 0;

  for (const item of items) {
    if (!item.assigneeUserId) {
      const isCritical = item.queuePriorityBand === "critical";
      const isEscalated = Boolean(item.governanceEscalatedAt) || item.slaStatus === "governance_escalated";
      const suggestions = suggestionsByResolution.get(item.resolutionId) ?? [];
      if (suggestions.length > 0) {
        if (isCritical) unassignedCriticalWithSuggestion++;
        if (isEscalated) routedEscalationsCount++;
      }
    }
  }

  const unassignedTotal = items.filter((i) => !i.assigneeUserId).length;
  const withSuggestion = items.filter((i) => !i.assigneeUserId && (suggestionsByResolution.get(i.resolutionId) ?? []).length > 0).length;
  const suggestionCoverage = unassignedTotal > 0 ? withSuggestion / unassignedTotal : 0;

  return {
    overloadedAssignees: workloadBalancing.overloadedAssignees,
    unassignedCriticalWithSuggestion,
    routedEscalationsCount,
    suggestionCoverage,
  };
}
