"use client";

import type { ReleaseCardViewModel } from "@/lib/documents/document-operations-change-view-model";
import type { RollbackReferenceDto } from "@/lib/documents/document-operations-change-types";

export type DocumentOperationsChangeManagementPanelLabels = {
  title: string;
  packageStatus: string;
  affectedDomains: string;
  rolloutReadiness: string;
  activationWindow: string;
  rollbackReferences: string;
  empty: string;
  statusLabels: Record<string, string>;
  readinessLabels: Record<string, string>;
};

type Props = {
  releaseCards: ReleaseCardViewModel[];
  rollbackRefs: RollbackReferenceDto[];
  labels: DocumentOperationsChangeManagementPanelLabels;
};

export function DocumentOperationsChangeManagementPanel({
  releaseCards,
  rollbackRefs,
  labels,
}: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {releaseCards.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3 space-y-3 max-h-64 overflow-y-auto">
          {releaseCards.map((card) => (
            <div
              key={card.id}
              className="rounded-lg border border-[var(--shell-border-subtle)] p-3 bg-white text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{card.packageCode}</span>
                <span
                  className={`px-1.5 py-0.5 rounded ${
                    card.status === "active"
                      ? "bg-[var(--status-ok-bg)]"
                      : card.status === "scheduled"
                        ? "bg-[var(--status-warn-bg)]"
                        : "bg-[var(--color-neutral-100)]"
                  }`}
                >
                  {labels.statusLabels[card.status] ?? card.status}
                </span>
              </div>
              <p className="mt-1 text-[var(--shell-text-secondary)]">{card.title}</p>
              <div className="mt-2 space-y-1">
                <div>
                  <span className="font-medium text-[var(--shell-text-secondary)]">{labels.affectedDomains}: </span>
                  {card.affectedDomains.length > 0
                    ? card.affectedDomains.join(", ")
                    : "—"}
                </div>
                <div>
                  <span className="font-medium text-[var(--shell-text-secondary)]">{labels.rolloutReadiness}: </span>
                  {labels.readinessLabels[card.readinessLabel] ?? card.readinessLabel}
                </div>
                <div>
                  <span className="font-medium text-[var(--shell-text-secondary)]">{labels.activationWindow}: </span>
                  {card.activationWindowLabel}
                </div>
              </div>
            </div>
          ))}
          {rollbackRefs.length > 0 && (
            <div className="mt-2 pt-2 border-t border-[var(--shell-border-subtle)]">
              <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.rollbackReferences}</h4>
              <ul className="mt-1 space-y-1">
                {rollbackRefs.map((r) => (
                  <li key={r.packageId} className="text-xs">
                    <span className="font-medium">{r.packageCode}</span>
                    {r.rollbackNotes && ` · ${r.rollbackNotes}`}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
