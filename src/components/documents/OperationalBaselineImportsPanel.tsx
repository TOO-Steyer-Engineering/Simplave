"use client";

import type { ImportCardViewModel } from "@/lib/documents/document-operations-baselines-view-model";
import type { DivergenceBannerViewModel } from "@/lib/documents/document-operations-baselines-view-model";

export type OperationalBaselineImportsPanelLabels = {
  title: string;
  sourceVersion: string;
  localVersion: string;
  status: string;
  compatibility: string;
  empty: string;
  divergenceBanner: string;
  statusLabels: Record<string, string>;
};

type Props = {
  importCards: ImportCardViewModel[];
  divergenceBanner: DivergenceBannerViewModel;
  labels: OperationalBaselineImportsPanelLabels;
};

export function OperationalBaselineImportsPanel({
  importCards,
  divergenceBanner,
  labels,
}: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {divergenceBanner.hasDivergence && (
        <div className="mt-2 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-2 text-xs text-[var(--status-warn-fg)]">
          {labels.divergenceBanner}: {divergenceBanner.message}
        </div>
      )}
      {importCards.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
          {importCards.map((card) => (
            <li
              key={card.id}
              className="rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{card.baselineCode}</span>
                <span
                  className={`px-1.5 py-0.5 rounded ${
                    card.status === "diverged"
                      ? "bg-[var(--status-warn-bg)]"
                      : card.status === "imported"
                        ? "bg-[var(--status-ok-bg)]"
                        : "bg-[var(--color-neutral-100)]"
                  }`}
                >
                  {labels.statusLabels[card.status] ?? card.status}
                </span>
              </div>
              <p className="text-[var(--shell-text-secondary)] mt-0.5">{card.title}</p>
              <div className="mt-1 text-[var(--shell-text-muted)]">
                {labels.sourceVersion}: {card.sourceVersion}
                {card.localVersion && ` · ${labels.localVersion}: ${card.localVersion}`}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
