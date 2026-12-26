"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { MessageHistoryRowViewModel } from "@/lib/documents/document-operations-communication-view-model";

export type OperationMessageHistoryListLabels = {
  title: string;
  empty: string;
  subject: string;
  status: string;
  channel: string;
  createdAt: string;
  respondedAt: string;
  badgeLabels: Record<string, string>;
};

type Props = {
  rows: MessageHistoryRowViewModel[];
  labels: OperationMessageHistoryListLabels;
};

export function OperationMessageHistoryList({ rows, labels }: Props) {
  const fmt = useRegionalFormatters();
  if (rows.length === 0) {
    return (
      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)] mb-3">{labels.title}</h3>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-3 bg-white text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{r.subject ?? r.messageType}</span>
              <span
                className={`px-2 py-0.5 rounded text-xs ${
                  r.badge === "responded"
                    ? "ui-status ui-status--ok"
                    : r.badge === "overdue"
                      ? "ui-status ui-status--bad"
                      : r.badge === "expired"
                        ? "bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]"
                        : "bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]"
                }`}
              >
                {labels.badgeLabels[r.badge] ?? r.badge}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-2 text-xs text-muted-foreground">
              <span>{labels.channel}: {r.channelType}</span>
              <span>{labels.createdAt}: {fmt.dateTime(r.createdAt)}</span>
              {r.respondedAt && (
                <span className="col-span-2">{labels.respondedAt}: {fmt.dateTime(r.respondedAt)}</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
