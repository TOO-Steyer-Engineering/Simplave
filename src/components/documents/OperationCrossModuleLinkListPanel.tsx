"use client";

import type { CrossModuleLinkRowViewModel } from "@/lib/documents/document-operations-cross-module-view-model";

export type OperationCrossModuleLinkListPanelLabels = {
  title: string;
  linkType: string;
  externalReference: string;
  status: string;
  empty: string;
  linkTypeLabels: Record<string, string>;
};

type Props = {
  linkRows: CrossModuleLinkRowViewModel[];
  labels: OperationCrossModuleLinkListPanelLabels;
};

export function OperationCrossModuleLinkListPanel({ linkRows, labels }: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {linkRows.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
          {linkRows.map((row) => (
            <li
              key={row.id}
              className="flex items-center justify-between rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs"
            >
              <div>
                <span className="font-medium">{labels.linkTypeLabels[row.linkType] ?? row.linkType}</span>
                <span className="ml-2 text-[var(--shell-text-secondary)]">{row.summaryLabel}</span>
              </div>
              <span className="px-1.5 py-0.5 rounded bg-[var(--color-neutral-100)]">{row.status}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
