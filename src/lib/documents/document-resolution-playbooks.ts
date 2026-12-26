/**
 * P42n: Operational playbook definitions and recommendation engine.
 */

import type { DocumentOperationalPlaybook, ResolutionBuildContext, PlaybookCode, ResolutionPriority, DocumentResolutionAction } from "./document-resolution-types";

type PlaybookRule = {
  code: PlaybookCode;
  titleKey: string;
  descriptionKey: string;
  priority: ResolutionPriority;
  applicableWhen: string;
  condition: (ctx: ResolutionBuildContext) => boolean;
  actions: DocumentResolutionAction[];
};

const PLAYBOOK_RULES: PlaybookRule[] = [
  {
    code: "fix_missing_attachment", titleKey: "documentPlaybooks.fix_missing_attachment", descriptionKey: "documentPlaybooks.desc.fix_missing_attachment", priority: "medium", applicableWhen: "missing_attachments",
    condition: (ctx) => ctx.hasMissingAttachments,
    actions: [{ code: "request_attachment", kind: "corrective", titleKey: "documentResolutionActions.request_attachment", descriptionKey: null, priority: "medium", status: "recommended" }],
  },
  {
    code: "resolve_compliance_violation", titleKey: "documentPlaybooks.resolve_compliance_violation", descriptionKey: "documentPlaybooks.desc.resolve_compliance_violation", priority: "high", applicableWhen: "compliance_not_ready",
    condition: (ctx) => !ctx.complianceReady,
    actions: [{ code: "review_policy_violation", kind: "investigative", titleKey: "documentResolutionActions.review_policy_violation", descriptionKey: null, priority: "high", status: "recommended" }],
  },
  {
    code: "resolve_chain_conflict", titleKey: "documentPlaybooks.resolve_chain_conflict", descriptionKey: "documentPlaybooks.desc.resolve_chain_conflict", priority: "high", applicableWhen: "chain_not_ready",
    condition: (ctx) => !ctx.chainReady,
    actions: [{ code: "resolve_chain_conflict", kind: "corrective", titleKey: "documentResolutionActions.resolve_chain_conflict", descriptionKey: null, priority: "high", status: "recommended" }],
  },
  {
    code: "investigate_consequence_failure", titleKey: "documentPlaybooks.investigate_consequence_failure", descriptionKey: "documentPlaybooks.desc.investigate_consequence_failure", priority: "critical", applicableWhen: "consequence_failures",
    condition: (ctx) => ctx.hasConsequenceFailures,
    actions: [{ code: "manual_review_required", kind: "investigative", titleKey: "documentResolutionActions.manual_review_required", descriptionKey: null, priority: "critical", status: "recommended" }],
  },
  {
    code: "complete_open_followup", titleKey: "documentPlaybooks.complete_open_followup", descriptionKey: "documentPlaybooks.desc.complete_open_followup", priority: "medium", applicableWhen: "open_followups",
    condition: (ctx) => ctx.hasOpenFollowUps,
    actions: [{ code: "close_followup", kind: "confirmatory", titleKey: "documentResolutionActions.close_followup", descriptionKey: null, priority: "medium", status: "recommended" }],
  },
  {
    code: "handle_escalation", titleKey: "documentPlaybooks.handle_escalation", descriptionKey: "documentPlaybooks.desc.handle_escalation", priority: "critical", applicableWhen: "escalations",
    condition: (ctx) => ctx.hasEscalations,
    actions: [{ code: "acknowledge_escalation", kind: "confirmatory", titleKey: "documentResolutionActions.acknowledge_escalation", descriptionKey: null, priority: "critical", status: "recommended" }],
  },
  {
    code: "review_readiness_block", titleKey: "documentPlaybooks.review_readiness_block", descriptionKey: "documentPlaybooks.desc.review_readiness_block", priority: "high", applicableWhen: "blocking_issues",
    condition: (ctx) => ctx.hasBlockingIssues,
    actions: [{ code: "manual_review_required", kind: "manual", titleKey: "documentResolutionActions.manual_review_required", descriptionKey: null, priority: "high", status: "recommended" }],
  },
];

export function getApplicableResolutionPlaybooks(ctx: ResolutionBuildContext): DocumentOperationalPlaybook[] {
  return PLAYBOOK_RULES.filter((r) => r.condition(ctx)).map((r) => ({
    code: r.code, titleKey: r.titleKey, descriptionKey: r.descriptionKey, actions: r.actions, priority: r.priority, applicableWhen: r.applicableWhen,
  }));
}

export function summarizePlaybookRecommendations(playbooks: DocumentOperationalPlaybook[]): { total: number; byPriority: Record<string, number> } {
  const byPriority: Record<string, number> = {};
  for (const p of playbooks) { byPriority[p.priority] = (byPriority[p.priority] ?? 0) + 1; }
  return { total: playbooks.length, byPriority };
}
