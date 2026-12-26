"use client";

import { useState, useTransition } from "react";
import { loadOperationsQueue } from "../../_actions/document-operations-queue";
import { DocumentOperationsQueuePanel } from "@/components/documents/DocumentOperationsQueuePanel";
import type { QueueRowViewModel, SavedViewChipViewModel, TriagePresetChipViewModel } from "@/lib/documents/document-operations-queue-view-model";

export type OperationsQueueSectionLabels = {
  title: string;
  savedViews: string;
  triagePresets: string;
  empty: string;
  buckets: Record<string, string>;
};

type Props = {
  initialItems: QueueRowViewModel[];
  initialBuckets: Record<string, number>;
  savedViews: SavedViewChipViewModel[];
  triagePresets: TriagePresetChipViewModel[];
  labels: OperationsQueueSectionLabels;
};

export function OperationsQueueSection({
  initialItems,
  initialBuckets,
  savedViews,
  triagePresets,
  labels,
}: Props) {
  const [items, setItems] = useState(initialItems);
  const [buckets, setBuckets] = useState(initialBuckets);
  const [selectedSavedViewId, setSelectedSavedViewId] = useState<string | null>(null);
  const [selectedTriagePresetId, setSelectedTriagePresetId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const handleSavedViewSelect = (id: string) => {
    const nextSavedView = selectedSavedViewId === id ? null : id;
    setSelectedSavedViewId(nextSavedView);
    startTransition(async () => {
      const { items: nextItems, buckets: nextBuckets } = await loadOperationsQueue({
        savedViewId: nextSavedView ?? undefined,
        triagePresetId: selectedTriagePresetId ?? undefined,
      });
      setItems(nextItems);
      setBuckets(nextBuckets);
    });
  };

  const handleTriagePresetSelect = (id: string) => {
    const nextTriagePreset = selectedTriagePresetId === id ? null : id;
    setSelectedTriagePresetId(nextTriagePreset);
    startTransition(async () => {
      const { items: nextItems, buckets: nextBuckets } = await loadOperationsQueue({
        savedViewId: selectedSavedViewId ?? undefined,
        triagePresetId: nextTriagePreset ?? undefined,
      });
      setItems(nextItems);
      setBuckets(nextBuckets);
    });
  };

  return (
    <DocumentOperationsQueuePanel
      items={items}
      savedViews={savedViews}
      triagePresets={triagePresets}
      buckets={buckets}
      labels={labels}
      onSavedViewSelect={handleSavedViewSelect}
      onTriagePresetSelect={handleTriagePresetSelect}
    />
  );
}
