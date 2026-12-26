"use client";

import type { CollaborationSummaryViewModel } from "@/lib/documents/document-collaboration-view-model";

type Props = {
  summary: CollaborationSummaryViewModel;
  labels: { comments: string; noComments: string };
};

export function DocumentQueueCollaborationCell({ summary, labels }: Props) {
  if (!summary.hasActivity) {
    return <span className="text-xs text-muted-foreground">{labels.noComments}</span>;
  }

  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span className="inline-flex items-center rounded bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-[var(--theme-badge-soft-text)] px-1.5 py-0.5 text-[10px] font-medium">
        {summary.totalComments}
      </span>
      <span className="text-muted-foreground">{labels.comments}</span>
    </span>
  );
}
