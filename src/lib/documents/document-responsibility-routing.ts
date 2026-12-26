/**
 * P42m: Declarative responsibility routing rules.
 */

import type { DocumentRoutingDecision, ResponsibilityBuildContext, RoutingRuleCode, ResponsibilityKind, ResponsibilityActorKind, ResponsibilityReasonCode, AssignmentUrgency } from "./document-responsibility-types";

type RoutingRule = {
  code: RoutingRuleCode;
  targetKind: ResponsibilityKind;
  targetActorKind: ResponsibilityActorKind;
  targetActorLabel: string;
  reasonCode: ResponsibilityReasonCode;
  urgency: AssignmentUrgency;
  condition: (ctx: ResponsibilityBuildContext) => boolean;
};

const ROUTING_RULES: RoutingRule[] = [
  { code: "default_owner", targetKind: "owner", targetActorKind: "role", targetActorLabel: "Document Owner", reasonCode: "document_creator", urgency: "low", condition: () => true },
  { code: "escalation_to_finance", targetKind: "escalation_owner", targetActorKind: "team", targetActorLabel: "Finance Team", reasonCode: "escalation_severity", urgency: "critical", condition: (ctx) => ctx.hasEscalations },
  { code: "compliance_to_reviewer", targetKind: "reviewer", targetActorKind: "role", targetActorLabel: "Compliance Reviewer", reasonCode: "compliance_violation", urgency: "high", condition: (ctx) => !ctx.complianceReady },
  { code: "chain_to_finance", targetKind: "primary_actor", targetActorKind: "team", targetActorLabel: "Finance Team", reasonCode: "chain_conflict", urgency: "high", condition: (ctx) => !ctx.chainReady },
  { code: "consequence_to_finance", targetKind: "primary_actor", targetActorKind: "team", targetActorLabel: "Finance Team", reasonCode: "consequence_failure", urgency: "critical", condition: (ctx) => ctx.hasConsequenceFailures },
  { code: "followup_to_creator", targetKind: "followup_owner", targetActorKind: "role", targetActorLabel: "Document Creator", reasonCode: "followup_urgency", urgency: "medium", condition: (ctx) => ctx.hasOpenFollowUps },
  { code: "attachment_to_owner", targetKind: "primary_actor", targetActorKind: "role", targetActorLabel: "Document Owner", reasonCode: "attachment_requirement", urgency: "medium", condition: (ctx) => ctx.hasMissingAttachments },
];

export function getResponsibilityRoutingRules(): RoutingRule[] {
  return [...ROUTING_RULES];
}

export function resolveRoutingRuleMatches(ctx: ResponsibilityBuildContext): DocumentRoutingDecision[] {
  return ROUTING_RULES.filter((r) => r.condition(ctx)).map((r) => ({
    ruleCode: r.code,
    targetKind: r.targetKind,
    targetActorKind: r.targetActorKind,
    targetActorLabel: r.targetActorLabel,
    reasonCode: r.reasonCode,
    urgency: r.urgency,
  }));
}

export function getDefaultResponsibilityTargets(): DocumentRoutingDecision[] {
  return ROUTING_RULES.filter((r) => r.code === "default_owner").map((r) => ({
    ruleCode: r.code, targetKind: r.targetKind, targetActorKind: r.targetActorKind, targetActorLabel: r.targetActorLabel, reasonCode: r.reasonCode, urgency: r.urgency,
  }));
}
