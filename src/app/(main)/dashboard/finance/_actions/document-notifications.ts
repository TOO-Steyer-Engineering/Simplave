"use server";

import { buildNotificationBuildContext } from "@/lib/documents/document-notification-adapter";
import { buildDocumentNotifications, summarizeDocumentNotifications } from "@/lib/documents/document-notifications";
import { buildDocumentEscalations } from "@/lib/documents/document-escalations";
import { buildDocumentFollowUps, summarizeDocumentFollowUps } from "@/lib/documents/document-followups";
import type { DocumentNotificationSummary } from "@/lib/documents/document-notification-types";
import type { NotificationAdapterInput } from "@/lib/documents/document-notification-adapter";

export async function loadDocumentNotificationSummary(
  input: NotificationAdapterInput
): Promise<DocumentNotificationSummary> {
  const ctx = buildNotificationBuildContext(input);
  const notifications = buildDocumentNotifications(ctx);
  const escalations = buildDocumentEscalations(ctx);
  const followUpTasks = buildDocumentFollowUps(ctx);
  const followUps = summarizeDocumentFollowUps(ctx.documentType, ctx.documentId, followUpTasks);
  const summary = summarizeDocumentNotifications(notifications);

  return {
    documentType: ctx.documentType,
    documentId: ctx.documentId,
    notifications,
    escalations,
    followUps,
    totalNotifications: summary.total,
    totalEscalations: escalations.length,
    bySeverity: summary.bySeverity,
    byKind: summary.byKind,
  };
}
