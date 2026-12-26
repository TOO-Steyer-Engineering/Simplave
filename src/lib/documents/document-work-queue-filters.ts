/**
 * P42l: Queue filtering helpers.
 */

import type { DocumentWorkItem, DocumentQueueFilterKey } from "./document-work-queue-types";

export type DocumentQueueFilterState = Partial<Record<DocumentQueueFilterKey, string>>;

export function applyDocumentQueueFilters(
  workItems: DocumentWorkItem[],
  filters: DocumentQueueFilterState
): DocumentWorkItem[] {
  let result = workItems;

  if (filters.documentType) result = result.filter((i) => i.documentType === filters.documentType);
  if (filters.severity) result = result.filter((i) => i.severity === filters.severity);
  if (filters.priority) result = result.filter((i) => i.priority === filters.priority);
  if (filters.status) result = result.filter((i) => i.status === filters.status);
  if (filters.dueState) result = result.filter((i) => i.dueState === filters.dueState);
  if (filters.sourceDomain) result = result.filter((i) => i.sourceDomain === filters.sourceDomain);
  if (filters.exceptionCategory) result = result.filter((i) => i.exceptionCategory === filters.exceptionCategory);
  if (filters.search) {
    const q = filters.search.toLowerCase();
    result = result.filter((i) => i.documentLabel.toLowerCase().includes(q) || i.documentId.toLowerCase().includes(q) || i.reasons.some((r) => r.code.toLowerCase().includes(q)));
  }

  return result;
}

export function buildDocumentQueueFilterOptions(workItems: DocumentWorkItem[]): Record<DocumentQueueFilterKey, string[]> {
  return {
    documentType: [...new Set(workItems.map((i) => i.documentType))],
    severity: [...new Set(workItems.map((i) => i.severity))],
    priority: [...new Set(workItems.map((i) => i.priority))],
    status: [...new Set(workItems.map((i) => i.status))],
    dueState: [...new Set(workItems.map((i) => i.dueState))],
    sourceDomain: [...new Set(workItems.map((i) => i.sourceDomain))],
    exceptionCategory: [...new Set(workItems.map((i) => i.exceptionCategory))],
    search: [],
  };
}
