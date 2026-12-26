/**
 * P42n: Exception closure evaluator.
 */

import type { DocumentClosureDecision, ResolutionBuildContext, ClosureDecisionCode, ClosureReasonCode } from "./document-resolution-types";

export function evaluateExceptionClosure(ctx: ResolutionBuildContext): DocumentClosureDecision {
  const hasAnyOpen = !ctx.complianceReady || !ctx.chainReady || ctx.hasBlockingIssues || ctx.hasConsequenceFailures || ctx.hasMissingAttachments || ctx.hasOpenFollowUps || ctx.hasEscalations;

  if (!hasAnyOpen) {
    return { code: "auto_resolved", reasonCode: "all_issues_resolved", isResolved: true, remainingIssueCount: 0 };
  }

  if (ctx.hasEscalations) {
    return { code: "escalated_further", reasonCode: "remaining_open_issues", isResolved: false, remainingIssueCount: ctx.openIssueCount };
  }

  return { code: "still_open", reasonCode: "remaining_open_issues", isResolved: false, remainingIssueCount: ctx.openIssueCount };
}

export function summarizeClosureDecisions(decisions: DocumentClosureDecision[]): { totalResolved: number; totalOpen: number; totalEscalated: number } {
  return {
    totalResolved: decisions.filter((d) => d.isResolved).length,
    totalOpen: decisions.filter((d) => d.code === "still_open").length,
    totalEscalated: decisions.filter((d) => d.code === "escalated_further").length,
  };
}
