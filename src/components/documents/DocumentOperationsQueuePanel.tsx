"use client";

import Link from "next/link";

function resolveDocumentHref(documentType: string, documentId: string): string {
  const m: Record<string, string> = {
    invoice: "/dashboard/finance/invoices",
    order: "/dashboard/finance/finance-core-orders",
    offer: "/dashboard/finance/finance-core-offers",
    receipt: "/dashboard/finance/finance-core-receipts",
    credit_note: "/dashboard/finance/finance-core-credit-notes",
  };
  const base = m[documentType] ?? "/dashboard/finance/document-registry";
  return `${base}/${documentId}`;
}
import type { QueueRowViewModel, SavedViewChipViewModel, TriagePresetChipViewModel } from "@/lib/documents/document-operations-queue-view-model";

export type DocumentOperationsQueuePanelLabels = {
  title: string;
  savedViews: string;
  triagePresets: string;
  empty: string;
  buckets: Record<string, string>;
};

type Props = {
  items: QueueRowViewModel[];
  savedViews: SavedViewChipViewModel[];
  triagePresets: TriagePresetChipViewModel[];
  buckets: Record<string, number>;
  labels: DocumentOperationsQueuePanelLabels;
  onSavedViewSelect?: (id: string) => void;
  onTriagePresetSelect?: (id: string) => void;
};

export function DocumentOperationsQueuePanel({ items, savedViews, triagePresets, buckets, labels, onSavedViewSelect, onTriagePresetSelect }: Props) {
  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>

      {(savedViews.length > 0 || triagePresets.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {savedViews.map((v) => (
            <button
              key={v.id}
              onClick={() => onSavedViewSelect?.(v.id)}
              className="px-2 py-1 text-xs rounded-lg border bg-muted hover:bg-muted/80"
            >
              {v.name}{v.isDefault && " ★"}
            </button>
          ))}
          {triagePresets.map((p) => (
            <button
              key={p.id}
              onClick={() => onTriagePresetSelect?.(p.id)}
              className="px-2 py-1 text-xs rounded-lg border bg-muted hover:bg-muted/80"
            >
              {p.name}
            </button>
          ))}
        </div>
      )}

      {Object.keys(buckets).length > 0 && (
        <div className="flex gap-2 text-xs">
          {Object.entries(buckets).map(([k, v]) => (
            <span key={k} className="text-muted-foreground">
              {labels.buckets[k] ?? k}: {v}
            </span>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      ) : (
        <ul className="space-y-1 max-h-64 overflow-y-auto">
          {items.slice(0, 20).map((i) => (
            <li key={i.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs flex items-center justify-between">
              <Link href={resolveDocumentHref(i.documentType, i.documentId)} className="font-medium hover:underline">
                {i.documentType}/{i.documentId}
              </Link>
              <span className="text-muted-foreground">{labels.buckets[i.attentionBucket] ?? i.attentionBucket}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
