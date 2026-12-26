"use client";

import type { GroupSummaryPanelViewModel } from "@/lib/documents/document-operations-case-graph-view-model";

export type OperationCaseGroupSummaryPanelLabels = {
  title: string;
  empty: string;
  itemCount: string;
  openDependencies: string;
  escalations: string;
  approvals: string;
};

type Props = {
  summary: GroupSummaryPanelViewModel | null;
  labels: OperationCaseGroupSummaryPanelLabels;
};

export function OperationCaseGroupSummaryPanel({ summary, labels }: Props) {
  if (!summary) {
    return (
      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--theme-card-accent-border)] ui-surface-brand-tint p-4">
      <h3 className="text-sm font-semibold text-company-primary">{labels.title}</h3>
      <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
        <div><span className="text-muted-foreground">{labels.itemCount}:</span> {summary.itemCount}</div>
        <div><span className="text-muted-foreground">{labels.openDependencies}:</span> {summary.openDependencies}</div>
        <div><span className="text-muted-foreground">{labels.escalations}:</span> {summary.escalationCount}</div>
        <div><span className="text-muted-foreground">{labels.approvals}:</span> {summary.approvalCount}</div>
      </div>
    </section>
  );
}
