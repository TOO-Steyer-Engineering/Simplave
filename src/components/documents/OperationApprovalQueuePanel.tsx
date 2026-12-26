"use client";

import type { ApprovalQueueItemViewModel } from "@/lib/documents/document-governance-view-model";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";

export type OperationApprovalQueuePanelLabels = {
  title: string;
  empty: string;
  document: string;
  action: string;
  source: string;
  requestedBy: string;
  due: string;
  approve: string;
  reject: string;
  requestSourceLabels: Record<string, string>;
};

type Props = {
  queue: ApprovalQueueItemViewModel[];
  labels: OperationApprovalQueuePanelLabels;
  onApprove?: (requestId: string) => void;
  onReject?: (requestId: string) => void;
};

export function OperationApprovalQueuePanel({ queue, labels, onApprove, onReject }: Props) {
  const fmt = useRegionalFormatters();
  const openItems = queue.filter((q) => q.status === "open");

  if (openItems.length === 0) {
    return (
      <section className="rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold mb-2">{labels.title}</h3>
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      <ul className="space-y-2">
        {openItems.map((item) => (
          <li key={item.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-3 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-medium">{item.documentType}/{item.documentId}</span>
              <span className="text-muted-foreground">{labels.requestSourceLabels[item.requestSource] ?? item.requestSource}</span>
            </div>
            <div className="text-muted-foreground">{labels.action}: {item.requestedActionType}</div>
            <div className="text-muted-foreground">{labels.requestedBy}: {item.requestedByLabel ?? "—"}</div>
            {item.dueAt && <div className="text-muted-foreground">{labels.due}: {fmt.dateTime(item.dueAt)}</div>}
            <div className="flex gap-2 pt-2">
              <button onClick={() => onApprove?.(item.id)} className="ui-status ui-status--ok">{labels.approve}</button>
              <button onClick={() => onReject?.(item.id)} className="ui-status ui-status--bad">{labels.reject}</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
