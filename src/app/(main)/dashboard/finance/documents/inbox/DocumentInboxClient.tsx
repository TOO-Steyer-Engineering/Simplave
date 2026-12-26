"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useState, useCallback } from "react";
import type { DocumentInboxSummary, DocumentWorkItem, DocumentQueueSortKey } from "@/lib/documents/document-work-queue-types";
import { applyDocumentQueueFilters, type DocumentQueueFilterState } from "@/lib/documents/document-work-queue-filters";
import { sortDocumentWorkItems } from "@/lib/documents/document-work-queue";
import { DocumentInboxSummaryPanel, type DocumentInboxSummaryPanelLabels } from "@/components/documents/DocumentInboxSummaryPanel";
import { DocumentWorkQueueTable, type DocumentWorkQueueTableLabels } from "@/components/documents/DocumentWorkQueueTable";
import { DocumentExceptionPanel, type DocumentExceptionPanelLabels } from "@/components/documents/DocumentExceptionPanel";
import { DocumentQueueBulkActionBar, type DocumentQueueBulkActionBarLabels } from "@/components/documents/DocumentQueueBulkActionBar";
import { DocumentBulkOperationResultsPanel, type DocumentBulkOperationResultsPanelLabels } from "@/components/documents/DocumentBulkOperationResultsPanel";
import type { BulkExecutionResultsViewModel } from "@/lib/documents/document-bulk-operation-view-model";

type Props = {
  inbox: DocumentInboxSummary;
  summaryLabels: DocumentInboxSummaryPanelLabels;
  tableLabels: DocumentWorkQueueTableLabels;
  exceptionLabels: DocumentExceptionPanelLabels;
  filterLabels: { search: string; all: string; sortBy: string };
  sortLabels: Record<string, string>;
  bulkActionLabels?: DocumentQueueBulkActionBarLabels;
  bulkResultsLabels?: DocumentBulkOperationResultsPanelLabels;
};

export function DocumentInboxClient({ inbox, summaryLabels, tableLabels, exceptionLabels, filterLabels, sortLabels, bulkActionLabels, bulkResultsLabels }: Props) {
  const [filters, setFilters] = useState<DocumentQueueFilterState>({});
  const [sortKey, setSortKey] = useState<DocumentQueueSortKey>("priority");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [bulkResults, setBulkResults] = useState<BulkExecutionResultsViewModel | null>(null);

  const filtered = applyDocumentQueueFilters(inbox.workItems, filters);
  const sorted = sortDocumentWorkItems(filtered, sortKey);

  const toggleSelection = useCallback((key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => { setSelectedKeys(new Set()); setBulkResults(null); }, []);

  return (
    <div className="space-y-4">
      <DocumentInboxSummaryPanel stats={inbox.stats} exceptions={inbox.exceptions} labels={summaryLabels} />
      <DocumentExceptionPanel summary={inbox.exceptions} labels={exceptionLabels} />

      {bulkActionLabels && selectedKeys.size > 0 && (
        <DocumentQueueBulkActionBar
          selectedCount={selectedKeys.size}
          legalityPreview={null}
          labels={bulkActionLabels}
          onCancel={clearSelection}
        />
      )}

      {bulkResultsLabels && bulkResults && (
        <DocumentBulkOperationResultsPanel results={bulkResults} labels={bulkResultsLabels} />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder={filterLabels.search}
          className="px-3 py-1.5 text-sm rounded-[5px] border bg-background w-full sm:w-64"
          value={filters.search ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value || undefined }))}
        />
        <NativeSelect
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as DocumentQueueSortKey)}
        >
          {(["priority", "severity", "createdAt", "documentType", "status"] as DocumentQueueSortKey[]).map((k) => (
            <option key={k} value={k}>{sortLabels[k] ?? k}</option>
          ))}
        </NativeSelect>
      </div>

      <DocumentWorkQueueTable items={sorted} labels={tableLabels} />
    </div>
  );
}
