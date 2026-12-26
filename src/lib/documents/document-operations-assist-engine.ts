/**
 * P43e: Pure helpers for assist-flow applicability, bundle building, blocked reason, and summary.
 */

import type {
  AssistFlowTemplate,
  AssistActionBundle,
  AssistRecommendationSummary,
} from "./document-operations-assist-types";

export type AssistContext = {
  documentType: string;
  documentId: string;
  operationType?: string | null;
  severity?: string | null;
  hasOpenEscalation?: boolean;
  hasPendingApproval?: boolean;
};

export function resolveApplicableAssistFlows(
  templates: AssistFlowTemplate[],
  context: AssistContext
): AssistFlowTemplate[] {
  return templates
    .filter((t) => t.status === "active")
    .filter((t) => {
      const tc = t.triggerContext as Record<string, unknown>;
      if (tc.documentType && tc.documentType !== context.documentType) return false;
      if (tc.severity && tc.severity !== context.severity) return false;
      return true;
    });
}

export function buildAssistActionBundle(template: AssistFlowTemplate): AssistActionBundle {
  const actions = (template.recommendedActions ?? []).map((actionType) => ({
    actionType: typeof actionType === "string" ? actionType : String(actionType),
    prefill: (template.prefillPayload as Record<string, unknown>) ?? {},
  }));
  const blockedReason = computeAssistBlockedReason(template, {});
  return {
    actions,
    blockedReason,
    canApply: !blockedReason && actions.length > 0,
  };
}

export function computeAssistBlockedReason(template: AssistFlowTemplate, context: { hasPendingApproval?: boolean }): string | null {
  if (template.governanceSensitive && context.hasPendingApproval) {
    return "operationAssist.blocked.pendingApproval";
  }
  return null;
}

export function canApplyAssistFlow(template: AssistFlowTemplate, context: { hasPendingApproval?: boolean }): boolean {
  return computeAssistBlockedReason(template, context) === null;
}

export function computeAssistSummary(template: AssistFlowTemplate, context: { hasPendingApproval?: boolean }): AssistRecommendationSummary {
  const bundle = buildAssistActionBundle(template);
  const blockedReason = computeAssistBlockedReason(template, context);
  return {
    templateId: template.id,
    templateCode: template.code,
    templateName: template.name,
    actionCount: bundle.actions.length,
    blockedReason,
    canApply: !blockedReason && bundle.actions.length > 0,
  };
}
