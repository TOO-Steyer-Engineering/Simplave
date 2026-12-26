"use client";

import type { EmptyStateViewModel } from "@/lib/documents/document-operations-ui-polish-view-model";

export type OperationEmptyStatePanelLabels = {
  title: string;
  description: string;
  suggestedAction?: string;
  loading: string;
  error: string;
  blocked: string;
};

type Props = {
  viewModel: EmptyStateViewModel;
  labels: OperationEmptyStatePanelLabels;
};

export function OperationEmptyStatePanel({ viewModel, labels }: Props) {
  const { guidance } = viewModel;
  const title = labels.title || guidance.titleKey;
  const description = labels.description || guidance.descriptionKey;

  const bgClass =
    guidance.type === "error"
      ? "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]"
      : guidance.type === "blocked"
        ? "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]"
        : guidance.type === "loading"
          ? "border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]"
          : "border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]";

  return (
    <div className={`rounded-lg border border-[var(--shell-border-subtle)] p-4 ${bgClass}`}>
      <h4 className="text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h4>
      <p className="text-xs text-[var(--shell-text-secondary)] mt-1">{description}</p>
      {viewModel.suggestedAction && (
        <p className="text-xs text-[var(--shell-text-muted)] mt-2 italic">{viewModel.suggestedAction}</p>
      )}
    </div>
  );
}
