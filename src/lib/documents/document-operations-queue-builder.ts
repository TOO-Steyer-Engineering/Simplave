/**
 * P43b: Pure logic for operations queue, saved-view filters, triage presets, sorting, and attention grouping.
 * Composes existing signals from inbox, assignment, SLA, escalation, governance, incident, review, and integrity sources.
 */

import type {
  OperationSavedView,
  OperationTriagePreset,
  QueueItem,
  AttentionBucket,
} from "./document-operations-queue-types";

export function buildOperationsQueue(
  items: QueueItem[],
  savedView: OperationSavedView | null,
  triagePreset: OperationTriagePreset | null
): QueueItem[] {
  let out = [...items];
  if (savedView) out = applySavedViewFilters(out, savedView);
  if (triagePreset) out = applyTriagePreset(out, triagePreset);
  return sortQueueItems(out, triagePreset?.sortConfig ?? {});
}

export function applySavedViewFilters(items: QueueItem[], view: OperationSavedView): QueueItem[] {
  const filters = view.filters as Record<string, unknown>;
  let out = [...items];
  if (filters.severity && typeof filters.severity === "string") {
    out = out.filter((i) => i.severity === filters.severity);
  }
  if (filters.slaState && typeof filters.slaState === "string") {
    out = out.filter((i) => i.slaState === filters.slaState);
  }
  if (filters.documentType && typeof filters.documentType === "string") {
    out = out.filter((i) => i.documentType === filters.documentType);
  }
  return out;
}

export function applyTriagePreset(items: QueueItem[], preset: OperationTriagePreset): QueueItem[] {
  const filters = preset.filters as Record<string, unknown>;
  let out = [...items];
  if (filters.breachedFirst) {
    out = [...out].sort((a, b) => {
      const aBreach = a.slaState === "breach" ? 1 : 0;
      const bBreach = b.slaState === "breach" ? 1 : 0;
      return bBreach - aBreach;
    });
  }
  if (filters.approvalBlockedFirst) {
    out = [...out].sort((a, b) => {
      const aApp = a.hasPendingApproval ? 1 : 0;
      const bApp = b.hasPendingApproval ? 1 : 0;
      return bApp - aApp;
    });
  }
  return out;
}

export function sortQueueItems(items: QueueItem[], sortConfig: Record<string, unknown>): QueueItem[] {
  const sortBy = (sortConfig.sortBy as string) ?? "createdAt";
  const sortOrder = (sortConfig.order as string) ?? "desc";
  return [...items].sort((a, b) => {
    let cmp = 0;
    if (sortBy === "severity") {
      const severityOrder = ["critical", "high", "medium", "low", "info"];
      cmp = severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity);
    } else if (sortBy === "createdAt") {
      cmp = a.createdAt.localeCompare(b.createdAt);
    } else if (sortBy === "slaState") {
      const slaOrder = ["breach", "risk", "ok", "unknown"];
      cmp = slaOrder.indexOf(a.slaState) - slaOrder.indexOf(b.slaState);
      return sortOrder === "desc" ? cmp : -cmp;
    }
    return sortOrder === "asc" ? cmp : -cmp;
  });
}

export function groupQueueByAttentionBucket(items: QueueItem[]): Map<AttentionBucket, QueueItem[]> {
  const map = new Map<AttentionBucket, QueueItem[]>();
  map.set("breached", []);
  map.set("approval_blocked", []);
  map.set("escalated", []);
  map.set("unassigned", []);
  map.set("normal", []);

  for (const i of items) {
    if (i.slaState === "breach") map.get("breached")!.push(i);
    else if (i.hasPendingApproval) map.get("approval_blocked")!.push(i);
    else if (i.hasOpenEscalation) map.get("escalated")!.push(i);
    else if (i.ownershipState === "unassigned") map.get("unassigned")!.push(i);
    else map.get("normal")!.push(i);
  }

  return map;
}
