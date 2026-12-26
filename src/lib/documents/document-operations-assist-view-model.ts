/**
 * P43e: View models for workspace cards, action-center items, run history, and bundle previews.
 */

import type { AssistFlowTemplate, AssistRecommendationSummary, AssistActionBundle } from "./document-operations-assist-types";

export type AssistFlowCardViewModel = {
  templateId: string;
  templateCode: string;
  templateName: string;
  actionCount: number;
  blockedReason: string | null;
  canApply: boolean;
};

export type AssistBundlePreviewViewModel = {
  actions: Array<{ actionType: string; labelKey: string }>;
  blockedReason: string | null;
  canApply: boolean;
};

export function mapSummaryToCardViewModel(summary: AssistRecommendationSummary): AssistFlowCardViewModel {
  return {
    templateId: summary.templateId,
    templateCode: summary.templateCode,
    templateName: summary.templateName,
    actionCount: summary.actionCount,
    blockedReason: summary.blockedReason,
    canApply: summary.canApply,
  };
}

export function mapBundleToPreviewViewModel(bundle: AssistActionBundle): AssistBundlePreviewViewModel {
  return {
    actions: bundle.actions.map((a) => ({ actionType: a.actionType, labelKey: `operationAssist.actions.${a.actionType}` })),
    blockedReason: bundle.blockedReason,
    canApply: bundle.canApply,
  };
}
