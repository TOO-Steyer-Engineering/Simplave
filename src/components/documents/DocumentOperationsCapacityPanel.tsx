"use client";

import type { CapacityCardViewModel } from "@/lib/documents/document-operations-queue-view-model";

export type DocumentOperationsCapacityPanelLabels = {
  title: string;
  openCount: string;
  breachedCount: string;
  pressure: string;
  empty: string;
};

type Props = {
  cards: CapacityCardViewModel[];
  labels: DocumentOperationsCapacityPanelLabels;
};

export function DocumentOperationsCapacityPanel({ cards, labels }: Props) {
  if (cards.length === 0) {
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
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {cards.map((c) => (
          <div
            key={`${c.scope}-${c.referenceId}`}
            className={`rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs ${
              c.pressure === "critical" ? "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]" :
              c.pressure === "high" ? "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]" :
              "bg-muted/30"
            }`}
          >
            <div className="font-medium">{c.scope}: {c.referenceId.slice(0, 8)}…</div>
            <div className="text-muted-foreground mt-0.5">
              {labels.openCount}: {c.openCount} · {labels.breachedCount}: {c.breachedCount}
            </div>
            <div className="text-[10px] mt-0.5">{labels.pressure}: {c.pressure}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
