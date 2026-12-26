"use client";

import type { CollaborationSummaryViewModel, CollaborationThreadViewModel } from "@/lib/documents/document-collaboration-view-model";

export type DocumentCollaborationPanelLabels = {
  title: string;
  empty: string;
  totalComments: string;
  totalThreads: string;
  activeComments: string;
  mentionCount: string;
  threadStates: Record<string, string>;
};

type Props = {
  summary: CollaborationSummaryViewModel;
  threads: CollaborationThreadViewModel[];
  labels: DocumentCollaborationPanelLabels;
};

export function DocumentCollaborationPanel({ summary, threads, labels }: Props) {
  if (!summary.hasActivity) {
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
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div><span className="text-muted-foreground">{labels.totalComments}:</span> {summary.totalComments}</div>
        <div><span className="text-muted-foreground">{labels.totalThreads}:</span> {summary.totalThreads}</div>
        <div><span className="text-muted-foreground">{labels.activeComments}:</span> {summary.activeComments}</div>
        <div><span className="text-muted-foreground">{labels.mentionCount}:</span> {summary.mentionCount}</div>
      </div>
      <ul className="space-y-2 max-h-64 overflow-y-auto">
        {threads.map((t) => (
          <li key={t.rootComment.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-medium">{t.rootComment.authorLabel ?? "—"}</span>
              <span className={`text-[10px] rounded px-1 py-0.5 ${t.state === "open" ? "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-[var(--theme-badge-soft-text)]" : "bg-muted text-muted-foreground"}`}>
                {labels.threadStates[t.state] ?? t.state}
              </span>
            </div>
            <p className="text-muted-foreground">{t.rootComment.bodyText}</p>
            {t.replyCount > 0 && <span className="text-[10px] text-muted-foreground">{t.replyCount} {t.replyCount === 1 ? "reply" : "replies"}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
