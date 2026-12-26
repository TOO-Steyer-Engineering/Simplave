"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useState } from "react";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { restoreOperationalRecord } from "@/app/(main)/dashboard/finance/_actions/document-operations-lifecycle";
import type { ArchiveListRowViewModel } from "@/lib/documents/document-operations-lifecycle-view-model";

export type OperationalArchiveListPanelLabels = {
  title: string;
  lifecycleState: string;
  archivedAt: string;
  restoreUntil: string;
  restore: string;
  empty: string;
  filterByState: string;
};

type Props = {
  items: ArchiveListRowViewModel[];
  labels: OperationalArchiveListPanelLabels;
};

export function OperationalArchiveListPanel({ items, labels }: Props) {
  const fmt = useRegionalFormatters();
  const [filter, setFilter] = useState<string>("");
  const [restoring, setRestoring] = useState<string | null>(null);

  const filtered = filter ? items.filter((i) => i.lifecycleState === filter) : items;

  const handleRestore = async (recordId: string) => {
    setRestoring(recordId);
    await restoreOperationalRecord(recordId);
    setRestoring(null);
    window.location.reload();
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <NativeSelect
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="text-xs border border-[var(--shell-border-subtle)] rounded px-2 py-1"
        >
          <option value="">{labels.filterByState}</option>
          <option value="archived">archived</option>
          <option value="restorable">restorable</option>
        </NativeSelect>
      </div>
      {filtered.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-64 overflow-y-auto">
          {filtered.map((item) => (
            <li key={item.recordId} className="flex items-center justify-between rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
              <div>
                <span className="font-medium">{item.entityRef}</span>
                <span className="text-muted-foreground ml-2">({item.entityType})</span>
                {item.archivedAt && (
                  <div className="text-muted-foreground mt-0.5">{fmt.dateTime(item.archivedAt)}</div>
                )}
              </div>
              {(item.lifecycleState === "archived" || item.lifecycleState === "restorable") && (
                <button
                  type="button"
                  onClick={() => handleRestore(item.recordId)}
                  disabled={restoring === item.recordId}
                  className="px-2 py-1 rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] hover:bg-[var(--status-ok-bg)] disabled:opacity-50"
                >
                  {labels.restore}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
