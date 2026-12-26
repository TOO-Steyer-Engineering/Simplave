"use client";

import type { WorkspaceContextCardViewModel, FallbackBannerViewModel } from "@/lib/documents/document-operations-cross-module-view-model";

export type DocumentOperationsCrossModulePanelLabels = {
  title: string;
  projectContext: string;
  hrContext: string;
  financeContext: string;
  gapIndicator: string;
  empty: string;
};

type Props = {
  contextCard: WorkspaceContextCardViewModel | null;
  fallbackBanner: FallbackBannerViewModel | null;
  labels: DocumentOperationsCrossModulePanelLabels;
};

export function DocumentOperationsCrossModulePanel({
  contextCard,
  fallbackBanner,
  labels,
}: Props) {
  if (!contextCard) {
    return (
      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      </section>
    );
  }

  const hasAnyContext = contextCard.projectLabel || contextCard.hrLabel || contextCard.financeLabel;

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {fallbackBanner?.hasGaps && fallbackBanner?.message && (
        <div className="mt-2 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-2 text-xs text-[var(--status-warn-fg)]">
          {fallbackBanner.message}
        </div>
      )}
      {!hasAnyContext ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3 space-y-2 text-xs">
          {contextCard.projectLabel && (
            <div>
              <span className="font-medium text-[var(--shell-text-secondary)]">{labels.projectContext}: </span>
              {contextCard.projectLabel}
            </div>
          )}
          {contextCard.hrLabel && (
            <div>
              <span className="font-medium text-[var(--shell-text-secondary)]">{labels.hrContext}: </span>
              {contextCard.hrLabel}
            </div>
          )}
          {contextCard.financeLabel && (
            <div>
              <span className="font-medium text-[var(--shell-text-secondary)]">{labels.financeContext}: </span>
              {contextCard.financeLabel}
            </div>
          )}
          {contextCard.gapCount > 0 && (
            <p className="text-[var(--shell-text-muted)]">{labels.gapIndicator}: {contextCard.gapCount}</p>
          )}
        </div>
      )}
    </section>
  );
}
