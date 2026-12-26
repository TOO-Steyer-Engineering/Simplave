/**
 * P42j: Notification engine – builds deduplicated notification events from existing domain data.
 */

import type {
  DocumentNotificationEvent,
  DocumentNotificationSummary,
  DocumentNotificationBuildContext,
  DocumentNotificationRecipient,
  DocumentNotificationChannel,
} from "./document-notification-types";
import { evaluateNotificationTriggers } from "./document-notification-policy";

let notifIdCounter = 0;
function nextNotifId(): string {
  return `notif_${Date.now()}_${++notifIdCounter}`;
}

export function buildDocumentNotifications(
  ctx: DocumentNotificationBuildContext
): DocumentNotificationEvent[] {
  const decisions = evaluateNotificationTriggers(ctx);
  const events: DocumentNotificationEvent[] = [];
  const now = new Date().toISOString();

  for (const decision of decisions) {
    if (!decision.shouldNotify) continue;

    const recipients: DocumentNotificationRecipient[] = decision.recipientKinds.map((kind) => ({
      kind,
      label: null,
      userId: null,
    }));

    for (const channel of decision.channels) {
      events.push({
        id: nextNotifId(),
        documentType: ctx.documentType,
        documentId: ctx.documentId,
        kind: mapTriggerToKind(decision.triggerCode),
        triggerCode: decision.triggerCode,
        severity: decision.severity,
        channel,
        recipients,
        titleKey: `documentNotifications.trigger.${decision.triggerCode}`,
        descriptionKey: null,
        reasonCodes: decision.reasonCodes,
        metadata: {},
        deliveryStatus: "pending",
        createdAt: now,
      });
    }
  }

  return dedupeNotifications(events);
}

export function summarizeDocumentNotifications(
  notifications: DocumentNotificationEvent[]
): { total: number; bySeverity: Record<string, number>; byKind: Record<string, number> } {
  const bySeverity: Record<string, number> = {};
  const byKind: Record<string, number> = {};

  for (const n of notifications) {
    bySeverity[n.severity] = (bySeverity[n.severity] ?? 0) + 1;
    byKind[n.kind] = (byKind[n.kind] ?? 0) + 1;
  }

  return { total: notifications.length, bySeverity, byKind };
}

export function groupNotificationsByChannel(
  notifications: DocumentNotificationEvent[]
): Record<string, DocumentNotificationEvent[]> {
  const grouped: Record<string, DocumentNotificationEvent[]> = {};

  for (const n of notifications) {
    if (!grouped[n.channel]) grouped[n.channel] = [];
    grouped[n.channel].push(n);
  }

  return grouped;
}

export function getNotificationRecipientsForContext(
  ctx: DocumentNotificationBuildContext
): DocumentNotificationRecipient[] {
  const decisions = evaluateNotificationTriggers(ctx);
  const seen = new Set<string>();
  const recipients: DocumentNotificationRecipient[] = [];

  for (const d of decisions) {
    for (const kind of d.recipientKinds) {
      if (!seen.has(kind)) {
        seen.add(kind);
        recipients.push({ kind, label: null, userId: null });
      }
    }
  }

  return recipients;
}

function dedupeNotifications(events: DocumentNotificationEvent[]): DocumentNotificationEvent[] {
  const seen = new Set<string>();
  return events.filter((e) => {
    const key = `${e.triggerCode}:${e.channel}:${e.reasonCodes.join(",")}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function mapTriggerToKind(triggerCode: string): DocumentNotificationEvent["kind"] {
  switch (triggerCode) {
    case "guard_blocked": return "readiness_blocked";
    case "compliance_violated": return "compliance_violation";
    case "chain_blocked": return "chain_conflict";
    case "consequence_execution_failed": return "consequence_failed";
    case "attachment_requirement_unmet": return "attachment_missing";
    case "status_changed": return "status_transition";
    case "followup_overdue": return "overdue_followup";
    case "escalation_age_threshold":
    case "escalation_repeated_block": return "escalation_triggered";
    default: return "status_transition";
  }
}
