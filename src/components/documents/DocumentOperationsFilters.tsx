"use client";
import { NativeSelect } from "@/components/ui/native-select";

import type { DocumentOperationsCockpitFilters, OperationsFilterKey } from "@/lib/documents/document-operations-cockpit-types";

type Props = {
  filters: DocumentOperationsCockpitFilters;
  onFilterChange: (key: OperationsFilterKey, value: string | undefined) => void;
  labels: { timeWindow: string; documentType: string; severity: string; reset: string; timeWindowOptions: Record<string, string> };
};

export function DocumentOperationsFilters({ filters, onFilterChange, labels }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <NativeSelect value={filters.timeWindow ?? "last_30_days"} onChange={(e) => onFilterChange("timeWindow", e.target.value)}>
        {(["today", "last_7_days", "last_30_days", "last_90_days", "all_time"] as const).map((tw) => <option key={tw} value={tw}>{labels.timeWindowOptions[tw] ?? tw}</option>)}
      </NativeSelect>
      <button className="px-3 py-1.5 text-xs rounded-lg border bg-background hover:bg-muted" onClick={() => { onFilterChange("timeWindow", undefined); onFilterChange("documentType", undefined); onFilterChange("severity", undefined); }}>{labels.reset}</button>
    </div>
  );
}
