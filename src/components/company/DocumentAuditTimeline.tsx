"use client";

import type { LucideIcon } from "lucide-react";
import {
  Ban,
  Building2,
  Camera,
  Check,
  FileText,
  GitBranch,
  Inbox,
  Mail,
  RefreshCw,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useT } from "@/i18n/useT";
import { DOCUMENT_DETAIL_SECTION_TITLE_CLASS } from "@/lib/ui/document-detail-chrome";

export type DocumentTimelineEvent = {
  type:
    | "created"
    | "snapshot_created"
    | "status_changed"
    | "sent"
    | "revision_created"
    | "legal_entity_assigned"
    | "mail_prepared"
    | "mail_queued"
    | "mail_send_attempted"
    | "mail_sent"
    | "mail_failed"
    | "mail_retried"
    | "mail_cancelled";
  timestamp: string | null;
  detail?: string;
};

export type DocumentAuditTimelineProps = {
  events: DocumentTimelineEvent[];
};

export type CommunicationEvent = {
  type: "mail_prepared" | "mail_queued" | "mail_send_attempted" | "mail_sent" | "mail_failed" | "mail_retried" | "mail_cancelled";
  timestamp: string | null;
  detail?: string;
};

export function buildTimelineEvents(input: {
  createdAt: string;
  status: string;
  sentAt: string | null;
  snapshotPresent: boolean;
  revisionNumber: number;
  parentDocumentId: string | null;
  legalEntityName: string | null;
  communicationEvents?: CommunicationEvent[];
}): DocumentTimelineEvent[] {
  const events: DocumentTimelineEvent[] = [];

  events.push({
    type: "created",
    timestamp: input.createdAt,
  });

  if (input.legalEntityName) {
    events.push({
      type: "legal_entity_assigned",
      timestamp: input.createdAt,
      detail: input.legalEntityName,
    });
  }

  if (input.snapshotPresent) {
    events.push({
      type: "snapshot_created",
      timestamp: input.sentAt ?? input.createdAt,
    });
  }

  if (input.sentAt) {
    events.push({
      type: "sent",
      timestamp: input.sentAt,
    });
  }

  if (input.status !== "draft" && input.status !== "request") {
    events.push({
      type: "status_changed",
      timestamp: input.sentAt ?? input.createdAt,
      detail: input.status,
    });
  }

  if (input.revisionNumber > 1 && input.parentDocumentId) {
    events.push({
      type: "revision_created",
      timestamp: input.createdAt,
      detail: `Rev. ${input.revisionNumber}`,
    });
  }

  if (input.communicationEvents) {
    for (const ce of input.communicationEvents) {
      events.push({
        type: ce.type,
        timestamp: ce.timestamp,
        detail: ce.detail,
      });
    }
  }

  events.sort((a, b) => {
    const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return ta - tb;
  });

  return events;
}

const EVENT_ICONS: Record<DocumentTimelineEvent["type"], LucideIcon> = {
  created: FileText,
  snapshot_created: Camera,
  status_changed: RefreshCw,
  sent: Send,
  revision_created: GitBranch,
  legal_entity_assigned: Building2,
  mail_prepared: Mail,
  mail_queued: Inbox,
  mail_send_attempted: RefreshCw,
  mail_sent: Check,
  mail_failed: X,
  mail_retried: RotateCcw,
  mail_cancelled: Ban,
};

export function DocumentAuditTimeline({ events }: DocumentAuditTimelineProps) {
  const t = useT();
  const fmt = useRegionalFormatters();

  if (events.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg border bg-[var(--color-neutral-100)] p-4 text-sm space-y-0">
      <div className={`${DOCUMENT_DETAIL_SECTION_TITLE_CLASS} mb-3`}>{t("company.timeline.title")}</div>
      <div className="relative pl-6 space-y-6">
        <div className="absolute left-2.5 top-1 bottom-1 w-px bg-[var(--shell-muted-bg)]" />
        {events.map((event, i) => {
          const Icon = EVENT_ICONS[event.type];
          return (
          <div key={i} className="relative flex items-start gap-3">
            <div className="relative z-10 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]">
              <Icon className="size-3.5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[var(--shell-text-primary)]">
                {t(`company.timeline.events.${event.type}`)}
                {event.detail && (
                  <span className="ml-1 text-[var(--shell-text-muted)]">
                    ({event.detail})
                  </span>
                )}
              </div>
              {event.timestamp && (
                <div className="text-xs text-[var(--shell-text-muted)]">
                  {fmt.dateTime(event.timestamp)}
                </div>
              )}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}
