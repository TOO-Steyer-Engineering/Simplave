/**
 * P42w: Review session, findings, and improvement action helpers.
 */

import type { ReviewSession, ReviewFinding, ReviewAction, ReviewSessionStatus, ReviewActionStatus } from "./document-analytics-types";

export function canTransitionReviewSession(current: ReviewSessionStatus, target: ReviewSessionStatus): boolean {
  const LEGAL: Record<ReviewSessionStatus, ReviewSessionStatus[]> = {
    open: ["in_review", "closed"],
    in_review: ["closed"],
    closed: [],
  };
  return (LEGAL[current] ?? []).includes(target);
}

export function summarizeReviewSession(session: ReviewSession, findings: ReviewFinding[], actions: ReviewAction[]): {
  findingCount: number;
  criticalFindings: number;
  actionCount: number;
  openActions: number;
  completedActions: number;
  overallHealth: "good" | "needs_attention" | "critical";
} {
  const criticalFindings = findings.filter((f) => f.severity === "critical" || f.severity === "high").length;
  const openActions = actions.filter((a) => a.status === "open" || a.status === "in_progress").length;
  const completedActions = actions.filter((a) => a.status === "completed").length;
  const health = criticalFindings > 0 ? "critical" : openActions > 0 ? "needs_attention" : "good";
  return { findingCount: findings.length, criticalFindings, actionCount: actions.length, openActions, completedActions, overallHealth: health };
}

export function groupFindingsByCategory(findings: ReviewFinding[]): Record<string, ReviewFinding[]> {
  const groups: Record<string, ReviewFinding[]> = {};
  for (const f of findings) {
    if (!groups[f.category]) groups[f.category] = [];
    groups[f.category].push(f);
  }
  return groups;
}

export function getOverdueActions(actions: ReviewAction[]): ReviewAction[] {
  const now = new Date();
  return actions.filter((a) => {
    if (a.status === "completed" || a.status === "cancelled") return false;
    if (!a.dueDate) return false;
    return new Date(a.dueDate) < now;
  });
}
