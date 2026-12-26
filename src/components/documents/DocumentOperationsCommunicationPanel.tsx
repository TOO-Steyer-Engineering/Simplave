"use client";

import { cancelOperationMessage } from "@/app/(main)/dashboard/finance/_actions/document-operations-communication";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { buttonClasses } from "@/components/ui/button-classes";
import type {
  MessageHistoryRowViewModel,
  PendingResponseCardViewModel,
  CommunicationWorkspaceSummaryViewModel,
} from "@/lib/documents/document-operations-communication-view-model";

export type DocumentOperationsCommunicationPanelLabels = {
  title: string;
  empty: string;
  messageHistory: string;
  pendingResponses: string;
  overdueResponses: string;
  reminderDue: string;
  followUp: string;
  cancel: string;
  statusLabels: Record<string, string>;
  badgeLabels: Record<string, string>;
};

type Props = {
  summary: CommunicationWorkspaceSummaryViewModel;
  historyRows: MessageHistoryRowViewModel[];
  pendingCards: PendingResponseCardViewModel[];
  documentId: string;
  labels: DocumentOperationsCommunicationPanelLabels;
};

export function DocumentOperationsCommunicationPanel({
  summary,
  historyRows,
  pendingCards,
  documentId,
  labels,
}: Props) {
  const fmt = useRegionalFormatters();
  const handleCancel = async (messageId: string) => {
    await cancelOperationMessage(messageId);
    window.location.reload();
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>

      {summary.totalMessages === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2 text-xs">
            {summary.pendingResponses > 0 && (
              <span className="px-2 py-0.5 rounded bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)]">
                {labels.pendingResponses}: {summary.pendingResponses}
              </span>
            )}
            {summary.overdueResponses > 0 && (
              <span className="px-2 py-0.5 rounded bg-[var(--status-bad-bg)] text-[var(--status-bad-fg)]">
                {labels.overdueResponses}: {summary.overdueResponses}
              </span>
            )}
            {summary.reminderDueCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-[var(--theme-badge-soft-bg)] text-company-primary">
                {labels.reminderDue}: {summary.reminderDueCount}
              </span>
            )}
          </div>

          {pendingCards.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{labels.pendingResponses}</h4>
              <ul className="space-y-1">
                {pendingCards.map((c) => (
                  <li key={c.id} className="flex items-center justify-between rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
                    <div>
                      <span className="font-medium">{c.subject ?? c.messageType}</span>
                      <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] ${c.badge === "overdue" ? "bg-[var(--status-bad-bg)]" : "bg-[var(--status-warn-bg)]"}`}>
                        {labels.badgeLabels[c.badge] ?? c.badge}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCancel(c.id)}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      {labels.cancel}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h4 className="text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{labels.messageHistory}</h4>
            <ul className="space-y-1 max-h-40 overflow-y-auto">
              {historyRows.slice(0, 10).map((r) => (
                <li key={r.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{r.subject ?? r.messageType}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] ${r.badge === "responded" ? "bg-[var(--status-ok-bg)]" : r.badge === "overdue" ? "bg-[var(--status-bad-bg)]" : "bg-[var(--color-neutral-100)]"}`}>
                      {labels.badgeLabels[r.badge] ?? r.badge}
                    </span>
                  </div>
                  <div className="text-muted-foreground mt-0.5">
                    {fmt.dateTime(r.createdAt)} · {r.channelType}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
