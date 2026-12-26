"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { GovernanceSummaryViewModel, ApprovalQueueItemViewModel, ExceptionCardViewModel, OverrideHistoryViewModel } from "@/lib/documents/document-governance-view-model";

export type DocumentGovernancePanelLabels = {
  title: string;
  empty: string;
  pendingApprovals: string;
  exceptions: string;
  overrides: string;
  decisionHistory: string;
  governedActionLabels: Record<string, string>;
  approvalStatusLabels: Record<string, string>;
  exceptionStatusLabels: Record<string, string>;
};

type Props = {
  summary: GovernanceSummaryViewModel;
  approvalQueue: ApprovalQueueItemViewModel[];
  exceptions: ExceptionCardViewModel[];
  overrides: OverrideHistoryViewModel[];
  labels: DocumentGovernancePanelLabels;
  onApprove?: (requestId: string) => void;
  onReject?: (requestId: string) => void;
};

export function DocumentGovernancePanel({ summary, approvalQueue, exceptions, overrides, labels, onApprove, onReject }: Props) {
  const fmt = useRegionalFormatters();
  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <span className={`text-[10px] rounded px-1.5 py-0.5 font-medium ${
          summary.badge.severity === "warn" ? "ui-status ui-status--warn" :
          summary.badge.severity === "info" ? "bg-[var(--theme-badge-soft-bg)] text-company-primary" :
          "bg-muted text-muted-foreground"
        }`}>{summary.badge.label}</span>
      </div>

      {summary.openApprovals > 0 && (
        <div>
          <h4 className="text-xs font-semibold mb-1">{labels.pendingApprovals} ({summary.openApprovals})</h4>
          <ul className="space-y-1 max-h-32 overflow-y-auto">
            {approvalQueue.filter((a) => a.status === "open").map((a) => (
              <li key={a.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs flex items-center justify-between">
                <div>
                  <span>{labels.governedActionLabels[a.requestedActionType] ?? a.requestedActionType}</span>
                  <span className="text-muted-foreground ml-1">{a.documentType}/{a.documentId}</span>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => onApprove?.(a.id)} className="px-2 py-0.5 text-[10px] rounded-lg border bg-[var(--status-ok-bg)] hover:bg-[var(--status-ok-bg)]">Approve</button>
                  <button onClick={() => onReject?.(a.id)} className="px-2 py-0.5 text-[10px] rounded-lg border bg-[var(--status-bad-bg)] hover:bg-[var(--status-bad-bg)]">Reject</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {exceptions.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold mb-1">{labels.exceptions}</h4>
          <ul className="space-y-1">
            {exceptions.map((e) => (
              <li key={e.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs">
                <span className="font-medium">{e.exceptionType}</span>
                <span className="text-muted-foreground ml-1">{labels.exceptionStatusLabels[e.status] ?? e.status}</span>
                <p className="text-muted-foreground mt-0.5">{e.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {overrides.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold mb-1">{labels.overrides}</h4>
          <ul className="space-y-1">
            {overrides.map((o) => (
              <li key={o.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs">
                <span>{labels.governedActionLabels[o.governedActionType] ?? o.governedActionType}</span>
                <span className="text-muted-foreground ml-1">– {o.overrideReason}</span>
                <span className="text-[10px] text-muted-foreground block">{o.executedByLabel} · {fmt.dateTime(o.executedAt)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.openApprovals === 0 && exceptions.length === 0 && overrides.length === 0 && (
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      )}
    </section>
  );
}
