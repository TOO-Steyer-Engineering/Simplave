/**
 * P42j: Follow-up engine – derives actionable follow-up tasks from open issues.
 */

import type {
  DocumentFollowUpTask,
  DocumentFollowUpSummary,
  DocumentNotificationBuildContext,
} from "./document-notification-types";
import { evaluateFollowUpTriggers } from "./document-notification-policy";

let fuIdCounter = 0;
function nextFuId(): string {
  return `fu_${Date.now()}_${++fuIdCounter}`;
}

export function buildDocumentFollowUps(
  ctx: DocumentNotificationBuildContext
): DocumentFollowUpTask[] {
  const triggered = evaluateFollowUpTriggers(ctx);
  const now = new Date().toISOString();

  return triggered.map((rule) => ({
    id: nextFuId(),
    documentType: ctx.documentType,
    documentId: ctx.documentId,
    kind: rule.kind,
    status: "open" as const,
    titleKey: rule.titleKey,
    descriptionKey: null,
    urgency: rule.urgency,
    reasonCodes: ctx.openReasonCodes.slice(0, 5),
    metadata: {},
    createdAt: now,
    dueAt: null,
  }));
}

export function summarizeDocumentFollowUps(
  documentType: string,
  documentId: string,
  tasks: DocumentFollowUpTask[]
): DocumentFollowUpSummary {
  return {
    documentType,
    documentId,
    tasks,
    totalOpen: tasks.filter((t) => t.status === "open" || t.status === "in_progress").length,
    totalResolved: tasks.filter((t) => t.status === "resolved").length,
    totalOverdue: tasks.filter((t) => t.status === "overdue").length,
  };
}

export function getOpenFollowUpCount(tasks: DocumentFollowUpTask[]): number {
  return tasks.filter((t) => t.status === "open" || t.status === "in_progress" || t.status === "overdue").length;
}
