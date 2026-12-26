/**
 * P42w: Type contract for operational analytics snapshots, review cadence, and continuous improvement.
 */

export type AnalyticsPeriodType = "daily" | "weekly" | "monthly" | "custom";
export type AnalyticsSnapshotStatus = "generated" | "archived";
export type ReviewSessionStatus = "open" | "in_review" | "closed";
export type ReviewFindingSeverity = "critical" | "high" | "medium" | "low" | "info";
export type ReviewFindingCategory = "throughput" | "aging" | "breach" | "escalation" | "reassignment" | "collaboration" | "bulk_action" | "playbook" | "compliance" | "other";
export type ReviewActionStatus = "open" | "in_progress" | "completed" | "cancelled";

export type OperationalMetricPayload = {
  openedCount: number;
  closedCount: number;
  avgAgeOpenMinutes: number;
  overdueCount: number;
  breachedCount: number;
  escalatedCount: number;
  unassignedCount: number;
  reassignmentCount: number;
  collaborationTouchCount: number;
  bulkActionSuccessCount: number;
  bulkActionFailureCount: number;
  playbookExecutionCount: number;
  playbookCompletionCount: number;
};

export type AnalyticsSnapshot = {
  id: string;
  tenantId: string;
  periodType: AnalyticsPeriodType;
  periodStart: string;
  periodEnd: string;
  status: AnalyticsSnapshotStatus;
  metrics: OperationalMetricPayload;
  generatedBy: string | null;
  generatedAt: string;
};

export type ReviewSession = {
  id: string;
  tenantId: string;
  title: string;
  periodType: AnalyticsPeriodType;
  periodStart: string;
  periodEnd: string;
  snapshotIds: string[];
  status: ReviewSessionStatus;
  summary: string | null;
  participants: string[];
  createdBy: string | null;
  createdAt: string;
  closedAt: string | null;
};

export type ReviewFinding = {
  id: string;
  sessionId: string;
  severity: ReviewFindingSeverity;
  category: ReviewFindingCategory;
  description: string;
  linkedDocumentId: string | null;
  linkedDocumentType: string | null;
};

export type ReviewAction = {
  id: string;
  sessionId: string;
  findingId: string | null;
  title: string;
  description: string | null;
  owner: string | null;
  dueDate: string | null;
  status: ReviewActionStatus;
  completedAt: string | null;
};

export type AnalyticsBuildContext = {
  tenantId: string;
  periodType: AnalyticsPeriodType;
  periodStart: string;
  periodEnd: string;
};
