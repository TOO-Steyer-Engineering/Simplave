/**
 * P42j: Escalation engine – derives escalation items from critical or persistent issues.
 */

import type {
  DocumentEscalationItem,
  DocumentNotificationBuildContext,
} from "./document-notification-types";
import { evaluateEscalationTriggers } from "./document-notification-policy";

let escIdCounter = 0;
function nextEscId(): string {
  return `esc_${Date.now()}_${++escIdCounter}`;
}

export function buildDocumentEscalations(
  ctx: DocumentNotificationBuildContext
): DocumentEscalationItem[] {
  const triggered = evaluateEscalationTriggers(ctx);
  const now = new Date().toISOString();

  return triggered.map((rule) => ({
    id: nextEscId(),
    documentType: ctx.documentType,
    documentId: ctx.documentId,
    code: rule.code,
    severity: rule.severity,
    titleKey: `documentEscalations.code.${rule.code}`,
    descriptionKey: null,
    recommendedActionKey: rule.recommendedActionKey,
    reasonCodes: ctx.openReasonCodes.slice(0, 5),
    metadata: {},
    createdAt: now,
  }));
}

export function summarizeDocumentEscalations(
  escalations: DocumentEscalationItem[]
): { total: number; bySeverity: Record<string, number>; byCode: Record<string, number> } {
  const bySeverity: Record<string, number> = {};
  const byCode: Record<string, number> = {};

  for (const e of escalations) {
    bySeverity[e.severity] = (bySeverity[e.severity] ?? 0) + 1;
    byCode[e.code] = (byCode[e.code] ?? 0) + 1;
  }

  return { total: escalations.length, bySeverity, byCode };
}
