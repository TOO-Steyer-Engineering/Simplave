"use client";

import type { PackageSummaryViewModel } from "@/lib/documents/document-operations-setup-view-model";

export type OperationStarterPackagesPanelLabels = {
  title: string;
  packageName: string;
  matchScore: string;
  compatibility: string;
  empty: string;
};

type Props = {
  packages: PackageSummaryViewModel[];
  labels: OperationStarterPackagesPanelLabels;
};

export function OperationStarterPackagesPanel({ packages, labels }: Props) {
  if (packages.length === 0) {
    return (
      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      <ul className="mt-3 space-y-2">
        {packages.map((p) => (
          <li key={p.packageId} className="rounded-lg border border-[var(--shell-border-subtle)] bg-white p-2 text-xs">
            <span className="font-medium">{p.packageName}</span>
            <span className="ml-2 text-[var(--shell-text-muted)]">{labels.matchScore}: {p.matchScore}</span>
            {p.compatibility.length > 0 && (
              <div className="mt-1 text-[var(--shell-text-secondary)]">
                {labels.compatibility}: {p.compatibility.map((c) => c.messageKey).join(", ")}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
