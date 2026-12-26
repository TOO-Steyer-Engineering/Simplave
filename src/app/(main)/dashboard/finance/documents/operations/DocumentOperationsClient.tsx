"use client";

import { useState } from "react";
import type { DocumentOperationsCockpitData, DocumentOperationsCockpitFilters, OperationsFilterKey } from "@/lib/documents/document-operations-cockpit-types";
import { DocumentOperationsKpiCards } from "@/components/documents/DocumentOperationsKpiCards";
import { DocumentOperationsTrendPanel } from "@/components/documents/DocumentOperationsTrendPanel";
import { DocumentOperationsWorkloadPanel } from "@/components/documents/DocumentOperationsWorkloadPanel";
import { DocumentOperationsFilters } from "@/components/documents/DocumentOperationsFilters";

type Props = {
  data: DocumentOperationsCockpitData;
  kpiLabels: Record<string, string>;
  trendLabels: { title: string; seriesLabels: Record<string, string> };
  workloadLabels: { title: string; dimensionLabels: Record<string, string>; columns: { label: string; count: string; highSeverity: string } };
  filterLabels: { timeWindow: string; documentType: string; severity: string; reset: string; timeWindowOptions: Record<string, string> };
};

export function DocumentOperationsClient({ data, kpiLabels, trendLabels, workloadLabels, filterLabels }: Props) {
  const [filters, setFilters] = useState<DocumentOperationsCockpitFilters>({ timeWindow: "last_30_days" });

  const handleFilterChange = (key: OperationsFilterKey, value: string | undefined) => {
    setFilters((f) => { const next = { ...f }; if (value) next[key] = value; else delete next[key]; return next; });
  };

  return (
    <div className="space-y-4">
      <DocumentOperationsFilters filters={filters} onFilterChange={handleFilterChange} labels={filterLabels} />
      <DocumentOperationsKpiCards kpis={data.kpis} labels={kpiLabels} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsTrendPanel trends={data.trends} labels={trendLabels} />
        <DocumentOperationsWorkloadPanel workload={data.workload} labels={workloadLabels} />
      </div>
    </div>
  );
}
