"use client";

import type { RecommendationCardViewModel } from "@/lib/documents/document-operations-knowledge-view-model";

export type DocumentOperationsKnowledgePanelLabels = {
  title: string;
  recommendations: string;
  empty: string;
  advisory: string;
};

type Props = {
  recommendations: RecommendationCardViewModel[];
  labels: DocumentOperationsKnowledgePanelLabels;
};

export function DocumentOperationsKnowledgePanel({ recommendations, labels }: Props) {
  return (
    <section className="rounded-lg border border-dashed border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/50 p-4">
      <h3 className="text-sm font-semibold text-[var(--status-warn-fg)]">{labels.title}</h3>
      <p className="text-[10px] text-[var(--status-warn-fg)] mb-2">{labels.advisory}</p>
      {recommendations.length === 0 ? (
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      ) : (
        <ul className="space-y-1">
          {recommendations.map((r) => (
            <li key={r.patternId} className="rounded-lg border border-[var(--status-warn-border)] p-2 text-xs bg-white">
              <span className="font-medium">{r.patternTitle}</span>
              {r.summary && <p className="text-muted-foreground mt-0.5">{r.summary}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
