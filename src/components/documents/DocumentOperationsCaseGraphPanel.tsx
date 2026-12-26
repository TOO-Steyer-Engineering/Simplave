"use client";

import type { CaseGraphCardViewModel } from "@/lib/documents/document-operations-case-graph-view-model";
import type { DependencyBlockerDto } from "@/lib/documents/document-operations-case-graph-types";

export type DocumentOperationsCaseGraphPanelLabels = {
  title: string;
  empty: string;
  relatedCases: string;
  blockers: string;
  dependencies: string;
  badgeLabels: Record<string, string>;
};

type Props = {
  groups: CaseGraphCardViewModel[];
  blockers: DependencyBlockerDto[];
  dependencies: Array<{ id: string; sourceDocumentId: string; targetDocumentId: string; dependencyType: string; status: string }>;
  labels: DocumentOperationsCaseGraphPanelLabels;
};

export function DocumentOperationsCaseGraphPanel({ groups, blockers, dependencies, labels }: Props) {
  if (groups.length === 0 && blockers.length === 0 && dependencies.length === 0) {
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
      <div className="mt-3 space-y-3">
        {groups.length > 0 && (
          <div>
            <h4 className="text-xs font-medium text-company-primary">{labels.relatedCases}</h4>
            <ul className="space-y-1 mt-1">
              {groups.map((g) => (
                <li key={g.id} className="rounded-lg border border-[var(--theme-card-accent-border)] p-2 bg-white text-xs">
                  <span className="font-medium">{g.name}</span>
                  <span className={`ml-2 px-1.5 py-0.5 rounded ${g.badge === "active" ? "bg-[var(--status-ok-bg)]" : "bg-[var(--color-neutral-100)]"}`}>
                    {labels.badgeLabels[g.badge] ?? g.badge}
                  </span>
                  <span className="text-muted-foreground ml-2">· {g.itemCount} items · {g.openDependencies} open deps</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {blockers.length > 0 && (
          <div>
            <h4 className="text-xs font-medium text-[var(--status-bad-fg)]">{labels.blockers}</h4>
            <ul className="space-y-1 mt-1">
              {blockers.map((b, i) => (
                <li key={i} className="rounded-lg border border-[var(--status-bad-border)] p-2 bg-[var(--status-bad-bg)] text-xs">
                  {b.documentId} · {b.dependencyType} · {b.status}
                </li>
              ))}
            </ul>
          </div>
        )}
        {dependencies.length > 0 && (
          <div>
            <h4 className="text-xs font-medium text-company-primary">{labels.dependencies}</h4>
            <ul className="space-y-1 mt-1">
              {dependencies.map((d) => (
                <li key={d.id} className="text-xs text-muted-foreground">
                  {d.sourceDocumentId} → {d.targetDocumentId} · {d.dependencyType} · {d.status}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
