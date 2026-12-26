"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { LifecycleCardViewModel } from "@/lib/documents/document-operations-lifecycle-view-model";

export type DocumentOperationsLifecyclePanelLabels = {
  title: string;
  lifecycleState: string;
  retentionPolicy: string;
  archiveEligibility: string;
  restoreAvailability: string;
  archiveSummary: string;
  empty: string;
  stateLabels: Record<string, string>;
};

type Props = {
  card: LifecycleCardViewModel | null;
  labels: DocumentOperationsLifecyclePanelLabels;
};

export function DocumentOperationsLifecyclePanel({ card, labels }: Props) {
  const fmt = useRegionalFormatters();
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {!card ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-medium text-[var(--shell-text-secondary)]">{labels.lifecycleState}:</span>
            <span className={`px-1.5 py-0.5 rounded ${card.lifecycleState === "archived" ? "bg-[var(--shell-muted-bg)]" : card.lifecycleState === "active" ? "bg-[var(--status-ok-bg)]" : "bg-[var(--status-warn-bg)]"}`}>
              {labels.stateLabels[card.lifecycleState] ?? card.lifecycleState}
            </span>
          </div>
          {card.retentionPolicyCode && (
            <div className="text-xs text-muted-foreground">
              {labels.retentionPolicy}: {card.retentionPolicyCode}
            </div>
          )}
          {card.archivedAt && (
            <div className="text-xs text-muted-foreground">
              {labels.archiveSummary}: {fmt.dateTime(card.archivedAt)}
            </div>
          )}
          {card.canRestore && (
            <div className="text-xs text-[var(--status-ok-fg)] font-medium">{labels.restoreAvailability}</div>
          )}
        </div>
      )}
    </section>
  );
}
