/**
 * P42j: Document-type agnostic adapter that builds a NotificationBuildContext
 * from existing detail page data (compliance, chain, readiness).
 */

import type { DocumentNotificationBuildContext } from "./document-notification-types";
import type { DocumentComplianceMatrix } from "./document-compliance-types";
import type { DocumentChainEvaluation } from "./document-chain-enforcement-types";
import type { DocumentConsequenceSummary } from "./document-chain-enforcement-types";

export type NotificationAdapterInput = {
  documentType: string;
  documentId: string;
  currentStatus: string;
  complianceMatrix: DocumentComplianceMatrix | null;
  chainEvaluation: DocumentChainEvaluation | null;
  consequenceSummary: DocumentConsequenceSummary | null;
  missingAttachmentCodes: string[];
};

export function buildNotificationBuildContext(
  input: NotificationAdapterInput
): DocumentNotificationBuildContext {
  const openReasonCodes: string[] = [...input.missingAttachmentCodes];

  const complianceReady = input.complianceMatrix?.overallReady ?? true;
  const chainReady = input.chainEvaluation?.chainReady ?? true;

  const hasBlockingGuardIssues = !complianceReady || !chainReady;

  if (!complianceReady && input.complianceMatrix) {
    for (const entry of input.complianceMatrix.entries) {
      for (const rule of entry.rules) {
        if (rule.status === "violated") {
          openReasonCodes.push(rule.ruleCode);
        }
      }
    }
  }

  if (!chainReady && input.chainEvaluation) {
    for (const issue of input.chainEvaluation.issues) {
      openReasonCodes.push(issue.code);
    }
  }

  const hasConsequenceFailures = input.consequenceSummary
    ? input.consequenceSummary.totalFailed > 0
    : false;

  if (hasConsequenceFailures && input.consequenceSummary) {
    for (const c of input.consequenceSummary.consequences) {
      if (c.status === "failed" && c.errorCode) {
        openReasonCodes.push(c.errorCode);
      }
    }
  }

  return {
    documentType: input.documentType,
    documentId: input.documentId,
    currentStatus: input.currentStatus,
    complianceReady,
    chainReady,
    hasBlockingGuardIssues,
    hasConsequenceFailures,
    missingAttachmentCodes: input.missingAttachmentCodes,
    openReasonCodes: [...new Set(openReasonCodes)],
    evaluatedAt: new Date().toISOString(),
  };
}
