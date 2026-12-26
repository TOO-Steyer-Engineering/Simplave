"use client";

import type { GateListRowViewModel } from "@/lib/documents/document-operations-certification-view-model";

export type OperationReadinessGatesPanelLabels = {
  title: string;
  gateCode: string;
  gateType: string;
  result: string;
  rationale: string;
  requirementView: string;
  empty: string;
};

type Props = {
  gateRows: GateListRowViewModel[];
  labels: OperationReadinessGatesPanelLabels;
};

export function OperationReadinessGatesPanel({ gateRows, labels }: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {gateRows.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
          {gateRows.map((g) => (
            <li
              key={g.gateId}
              className="rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{g.gateCode}</span>
                <span
                  className={`px-1.5 py-0.5 rounded ${
                    g.result === "pass" ? "bg-[var(--status-ok-bg)]" : g.result === "warn" ? "bg-[var(--status-warn-bg)]" : g.result === "fail" ? "bg-[var(--status-bad-bg)]" : "bg-[var(--color-neutral-100)]"
                  }`}
                >
                  {g.result}
                </span>
              </div>
              <p className="text-[var(--shell-text-secondary)] mt-0.5">
                {labels.gateType}: {g.gateType}
              </p>
              <p className="text-[var(--shell-text-muted)] mt-0.5">{g.rationale}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
