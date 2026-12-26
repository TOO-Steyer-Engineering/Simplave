"use client";

import type { PatternCardViewModel } from "@/lib/documents/document-operations-knowledge-view-model";

export type DocumentResolutionPatternLibraryPanelLabels = {
  title: string;
  empty: string;
  statusLabels: Record<string, string>;
};

type Props = {
  patterns: PatternCardViewModel[];
  labels: DocumentResolutionPatternLibraryPanelLabels;
};

export function DocumentResolutionPatternLibraryPanel({ patterns, labels }: Props) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <h3 className="text-sm font-semibold mb-2">{labels.title}</h3>
      {patterns.length === 0 ? (
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      ) : (
        <ul className="space-y-2">
          {patterns.map((p) => (
            <li key={p.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium">{p.title}</span>
                <span className="text-muted-foreground">{labels.statusLabels[p.status] ?? p.status}</span>
              </div>
              {p.summary && <p className="text-muted-foreground mt-0.5">{p.summary}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
