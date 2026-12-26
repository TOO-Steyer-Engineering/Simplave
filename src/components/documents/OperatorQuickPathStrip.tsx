"use client";

import type { QuickPathStripViewModel } from "@/lib/documents/document-operations-ui-polish-view-model";

export type OperatorQuickPathStripLabels = {
  title: string;
  triage: string;
  bulkAssign: string;
  approvalPending: string;
  escalationReview: string;
};

type Props = {
  viewModel: QuickPathStripViewModel;
  labels: OperatorQuickPathStripLabels;
};

const LABEL_KEYS: Record<string, keyof OperatorQuickPathStripLabels> = {
  "operationUiPolish.quickPaths.triage": "triage",
  "operationUiPolish.quickPaths.bulkAssign": "bulkAssign",
  "operationUiPolish.quickPaths.approvalPending": "approvalPending",
  "operationUiPolish.quickPaths.escalationReview": "escalationReview",
};

function resolveLabel(key: string, labels: OperatorQuickPathStripLabels): string {
  const k = LABEL_KEYS[key];
  return k ? labels[k] ?? key : key;
}

export function OperatorQuickPathStrip({ viewModel, labels }: Props) {
  if (!viewModel.visible || viewModel.items.length === 0) return null;

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/50 p-3">
      <h3 className="text-xs font-semibold text-[var(--shell-text-secondary)] mb-2">{labels.title}</h3>
      <div className="flex flex-wrap gap-2">
        {viewModel.items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              item.tier === "urgent"
                ? "ui-status ui-status--bad"
                : item.tier === "pending_approval"
                  ? "ui-status ui-status--warn"
                  : "bg-[var(--shell-muted-bg)] text-[var(--shell-text-primary)] hover:bg-[var(--color-neutral-300)]"
            }`}
          >
            {resolveLabel(item.labelKey, labels)}
          </button>
        ))}
      </div>
    </section>
  );
}
