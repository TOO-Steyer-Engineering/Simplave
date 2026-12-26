"use client";
import { NativeSelect } from "@/components/ui/native-select";

import type { BulkLegalityPreviewViewModel } from "@/lib/documents/document-bulk-operation-view-model";

export type DocumentQueueBulkActionBarLabels = {
  title: string;
  selectedCount: string;
  legalCount: string;
  illegalCount: string;
  executeAction: string;
  cancelAction: string;
  noteLabel: string;
  notePlaceholder: string;
  actions: Record<string, string>;
};

type Props = {
  selectedCount: number;
  legalityPreview: BulkLegalityPreviewViewModel | null;
  labels: DocumentQueueBulkActionBarLabels;
  onExecute?: (actionCode: string, batchNote: string | null) => void;
  onCancel?: () => void;
};

export function DocumentQueueBulkActionBar({ selectedCount, legalityPreview, labels, onExecute, onCancel }: Props) {
  if (selectedCount === 0) return null;

  return (
    <div className="rounded-lg border bg-card p-3 flex items-center gap-3 text-xs">
      <span className="font-medium">{labels.selectedCount.replace("{count}", String(selectedCount))}</span>

      {legalityPreview && (
        <span className="text-muted-foreground">
          {labels.legalCount.replace("{count}", String(legalityPreview.legalCount))} / {labels.illegalCount.replace("{count}", String(legalityPreview.illegalCount))}
        </span>
      )}

      <div className="flex-1" />

      <NativeSelect id="bulk-action-select">
        {Object.entries(labels.actions).map(([code, label]) => (
          <option key={code} value={code}>{label}</option>
        ))}
      </NativeSelect>

      <button onClick={() => { const sel = (document.getElementById("bulk-action-select") as HTMLSelectElement)?.value; onExecute?.(sel, null); }} className="px-3 py-1 rounded-lg border bg-primary text-primary-foreground hover:bg-primary/90">
        {labels.executeAction}
      </button>
      <button onClick={() => onCancel?.()} className="px-3 py-1 rounded-lg border hover:bg-muted">
        {labels.cancelAction}
      </button>
    </div>
  );
}
