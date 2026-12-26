"use client";

import { useState } from "react";
import { importOperationalBaseline } from "@/app/(main)/dashboard/finance/_actions/document-operations-baselines";
import type { BaselineLibraryRowViewModel } from "@/lib/documents/document-operations-baselines-view-model";
import { buttonClasses } from "@/components/ui/button-classes";

export type DocumentOperationsBaselinesPanelLabels = {
  title: string;
  domain: string;
  version: string;
  importAction: string;
  empty: string;
  statusLabels: Record<string, string>;
};

type Props = {
  libraryRows: BaselineLibraryRowViewModel[];
  labels: DocumentOperationsBaselinesPanelLabels;
};

export function DocumentOperationsBaselinesPanel({
  libraryRows,
  labels,
}: Props) {
  const [importing, setImporting] = useState<string | null>(null);

  const handleImport = async (baselineId: string) => {
    setImporting(baselineId);
    await importOperationalBaseline(baselineId, "playbook_authoring");
    setImporting(null);
    window.location.reload();
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {libraryRows.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
          {libraryRows.map((row) => (
            <li
              key={row.id}
              className="flex items-center justify-between rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs"
            >
              <div>
                <span className="font-medium">{row.baselineCode}</span>
                <span className="ml-2 text-[var(--shell-text-secondary)]">{row.title}</span>
                <span className="ml-2 px-1.5 py-0.5 rounded bg-[var(--color-neutral-100)]">{row.domain}</span>
                <span className="ml-2 text-[var(--shell-text-muted)]">{row.version}</span>
              </div>
              <button
                type="button"
                onClick={() => handleImport(row.id)}
                disabled={importing !== null || row.status !== "published"}
                className={buttonClasses({ variant: "secondary", size: "sm" })}
              >
                {labels.importAction}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
