/**
 * P17: Document KPI and Reporting Logic
 * Pure functions for computing document-based KPIs from count/status data.
 */

export type DocumentStatusCounts = Record<string, number>;

export type DocumentTypeKPI = {
  documentType: string;
  total: number;
  statusBreakdown: DocumentStatusCounts;
  draftRate: number;
  completionRate: number;
};

export type DocumentPlatformKPI = {
  totalDocuments: number;
  byType: DocumentTypeKPI[];
  overallDraftRate: number;
  overallCompletionRate: number;
};

const COMPLETED_STATUSES = new Set(["paid", "finalized", "accepted", "completed", "sent", "approved", "confirmed"]);
const DRAFT_STATUSES = new Set(["draft"]);

export function computeTypeKPI(
  documentType: string,
  statusCounts: DocumentStatusCounts
): DocumentTypeKPI {
  const total = Object.values(statusCounts).reduce((s, c) => s + c, 0);
  const draftCount = Object.entries(statusCounts)
    .filter(([k]) => DRAFT_STATUSES.has(k))
    .reduce((s, [, c]) => s + c, 0);
  const completedCount = Object.entries(statusCounts)
    .filter(([k]) => COMPLETED_STATUSES.has(k))
    .reduce((s, [, c]) => s + c, 0);

  return {
    documentType,
    total,
    statusBreakdown: statusCounts,
    draftRate: total > 0 ? draftCount / total : 0,
    completionRate: total > 0 ? completedCount / total : 0,
  };
}

export function computePlatformKPI(
  typeData: Array<{ documentType: string; statusCounts: DocumentStatusCounts }>
): DocumentPlatformKPI {
  const byType = typeData.map((d) => computeTypeKPI(d.documentType, d.statusCounts));
  const totalDocuments = byType.reduce((s, t) => s + t.total, 0);
  const totalDraft = byType.reduce((s, t) => s + t.draftRate * t.total, 0);
  const totalCompleted = byType.reduce((s, t) => s + t.completionRate * t.total, 0);

  return {
    totalDocuments,
    byType,
    overallDraftRate: totalDocuments > 0 ? totalDraft / totalDocuments : 0,
    overallCompletionRate: totalDocuments > 0 ? totalCompleted / totalDocuments : 0,
  };
}
