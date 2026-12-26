/**
 * P42l: Queue statistics helpers.
 */

import type { DocumentWorkItem, DocumentWorkQueueStats } from "./document-work-queue-types";

export function computeDocumentWorkQueueStats(workItems: DocumentWorkItem[]): DocumentWorkQueueStats {
  const byPriority: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};
  const byDocumentType: Record<string, number> = {};
  const bySourceDomain: Record<string, number> = {};
  const byDueState: Record<string, number> = {};

  for (const item of workItems) {
    byPriority[item.priority] = (byPriority[item.priority] ?? 0) + 1;
    bySeverity[item.severity] = (bySeverity[item.severity] ?? 0) + 1;
    byDocumentType[item.documentType] = (byDocumentType[item.documentType] ?? 0) + 1;
    bySourceDomain[item.sourceDomain] = (bySourceDomain[item.sourceDomain] ?? 0) + 1;
    byDueState[item.dueState] = (byDueState[item.dueState] ?? 0) + 1;
  }

  return {
    totalItems: workItems.length,
    totalOpen: workItems.filter((i) => i.status === "open" || i.status === "in_progress").length,
    totalResolved: workItems.filter((i) => i.status === "resolved").length,
    byPriority,
    bySeverity,
    byDocumentType,
    bySourceDomain,
    byDueState,
  };
}

export type InboxBucket = { label: string; count: number };

export function computeInboxSummaryBuckets(workItems: DocumentWorkItem[]): InboxBucket[] {
  const open = workItems.filter((i) => i.status === "open" || i.status === "in_progress");
  return [
    { label: "critical", count: open.filter((i) => i.priority === "critical").length },
    { label: "high", count: open.filter((i) => i.priority === "high").length },
    { label: "medium", count: open.filter((i) => i.priority === "medium").length },
    { label: "low", count: open.filter((i) => i.priority === "low").length },
  ];
}
