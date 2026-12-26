"use client";

import type { BlockedStateViewModel } from "@/lib/documents/document-operations-ui-polish-view-model";

export type OperationBlockedStatePanelLabels = {
  reason: string;
  suggestedAction?: string;
};

type Props = {
  viewModel: BlockedStateViewModel;
  labels: OperationBlockedStatePanelLabels;
};

export function OperationBlockedStatePanel({ viewModel, labels }: Props) {
  return (
    <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-3">
      <p className="text-xs font-medium text-[var(--status-warn-fg)]">{labels.reason}</p>
      {viewModel.suggestedAction && (
        <p className="text-xs text-[var(--status-warn-fg)] mt-1">{viewModel.suggestedAction}</p>
      )}
    </div>
  );
}
