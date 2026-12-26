/**
 * P42m: Assignment and responsibility resolver.
 */

import type { DocumentResponsibility, DocumentAssignmentSummary, ResponsibilityBuildContext } from "./document-responsibility-types";
import type { DocumentWorkItem } from "./document-work-queue-types";
import { resolveRoutingRuleMatches } from "./document-responsibility-routing";

let respIdCounter = 0;
function nextRespId(): string { return `resp_${Date.now()}_${++respIdCounter}`; }

export function buildDocumentResponsibilities(ctx: ResponsibilityBuildContext): DocumentResponsibility[] {
  const decisions = resolveRoutingRuleMatches(ctx);
  return decisions.map((d) => ({
    id: nextRespId(),
    documentType: ctx.documentType,
    documentId: ctx.documentId,
    kind: d.targetKind,
    actorKind: d.targetActorKind,
    actorLabel: d.targetActorLabel,
    actorId: null,
    source: d.ruleCode === "default_owner" ? "default" as const : "routing_rule" as const,
    routingRuleCode: d.ruleCode,
    reasonCode: d.reasonCode,
    urgency: d.urgency,
    status: "assigned" as const,
  }));
}

export function buildDocumentAssignmentSummary(responsibilities: DocumentResponsibility[]): DocumentAssignmentSummary {
  return {
    documentType: responsibilities[0]?.documentType ?? "",
    documentId: responsibilities[0]?.documentId ?? "",
    responsibilities,
    totalAssigned: responsibilities.filter((r) => r.status === "assigned").length,
    totalUnassigned: responsibilities.filter((r) => r.status === "unassigned").length,
    hasEscalationOwner: responsibilities.some((r) => r.kind === "escalation_owner"),
    hasReviewer: responsibilities.some((r) => r.kind === "reviewer"),
  };
}

export function resolveDocumentResponsibilityForWorkItem(workItem: DocumentWorkItem): DocumentResponsibility[] {
  const ctx: ResponsibilityBuildContext = {
    documentType: workItem.documentType,
    documentId: workItem.documentId,
    currentStatus: "unknown",
    hasBlockingIssues: workItem.exceptionCategory === "blocking",
    complianceReady: workItem.exceptionCategory !== "policy_violation",
    chainReady: workItem.exceptionCategory !== "chain_conflict",
    hasConsequenceFailures: workItem.exceptionCategory === "consequence_failure",
    hasEscalations: workItem.kind === "escalation",
    hasOpenFollowUps: workItem.kind === "followup",
    hasMissingAttachments: workItem.kind === "attachment_missing",
  };
  return buildDocumentResponsibilities(ctx);
}
