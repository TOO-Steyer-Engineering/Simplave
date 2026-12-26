"use client";

import { useT } from "@/i18n/useT";
import type { DocumentFollowUpSummary } from "@/lib/documents/document-notification-types";
import { resolveDocumentI18nKey } from "@/lib/documents/resolve-document-i18n-key";

export type DocumentFollowUpPanelLabels = {
  title: string;
  empty: string;
  columns: { kind: string; urgency: string; status: string; title: string };
  urgencyLabels: Record<string, string>;
  kindLabels: Record<string, string>;
  statusLabels: Record<string, string>;
  stats: { open: string; resolved: string; overdue: string };
};

type Props = {
  summary: DocumentFollowUpSummary | null;
  labels: DocumentFollowUpPanelLabels;
};

export function DocumentFollowUpPanel({ summary, labels }: Props) {
  const t = useT();
  if (!summary || summary.tasks.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-4 space-y-2">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <div className="flex gap-3 text-xs text-muted-foreground">
          <span>{labels.stats.open}: {summary.totalOpen}</span>
          <span>{labels.stats.resolved}: {summary.totalResolved}</span>
          <span>{labels.stats.overdue}: {summary.totalOverdue}</span>
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground text-xs">
            <th className="pb-1 pr-2">{labels.columns.kind}</th>
            <th className="pb-1 pr-2">{labels.columns.urgency}</th>
            <th className="pb-1 pr-2">{labels.columns.status}</th>
            <th className="pb-1">{labels.columns.title}</th>
          </tr>
        </thead>
        <tbody>
          {summary.tasks.map((task) => (
            <tr key={task.id} className="border-b last:border-0">
              <td className="py-1 pr-2 text-xs">{labels.kindLabels[task.kind] ?? task.kind}</td>
              <td className="py-1 pr-2">
                <span className={
                  task.urgency === "critical" || task.urgency === "high" ? "text-destructive text-xs"
                    : task.urgency === "medium" ? "text-[var(--status-warn-fg)] text-xs"
                      : "text-muted-foreground text-xs"
                }>
                  {labels.urgencyLabels[task.urgency] ?? task.urgency}
                </span>
              </td>
              <td className="py-1 pr-2 text-xs">
                <span className={
                  task.status === "overdue" ? "text-destructive"
                    : task.status === "resolved" ? "text-[var(--status-ok-fg)]"
                      : ""
                }>
                  {labels.statusLabels[task.status] ?? task.status}
                </span>
              </td>
              <td className="py-1 text-xs">{resolveDocumentI18nKey(t, task.titleKey)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
