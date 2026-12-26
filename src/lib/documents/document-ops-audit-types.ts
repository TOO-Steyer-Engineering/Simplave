/**
 * P42z: Type contract for unified operational audit exports, management reporting, and integrity checks.
 */

export type AuditExportScope = "full" | "assignments" | "collaborations" | "bulk" | "playbooks" | "escalations" | "major_incidents" | "orchestration" | "governance" | "reviews" | "analytics";

export type AuditExportStatus = "pending" | "completed" | "failed" | "partial";

export type IntegrityCheckScope = "full" | "orchestration" | "governance" | "escalations" | "reviews";

export type IntegrityCheckStatus = "completed" | "failed" | "partial";

export type IntegrityFindingKind =
  | "orphaned_runs"
  | "inconsistent_statuses"
  | "unresolved_criticals"
  | "approval_gaps"
  | "stale_review_actions";

export type OperationalAuditRow = {
  id: string;
  subsystem: "assignment" | "collaboration" | "bulk" | "playbook" | "escalation" | "major_incident" | "orchestration" | "governance" | "review" | "analytics";
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  eventType: string;
  eventAt: string;
  actorId: string | null;
  actorLabel: string | null;
  payload: Record<string, unknown>;
  severity: "critical" | "high" | "medium" | "low" | "info";
};

export type OperationalAuditExportPayload = {
  exportId: string;
  tenantId: string;
  exportScope: AuditExportScope;
  generatedAt: string;
  generatedBy: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  filters: Record<string, unknown>;
  rows: OperationalAuditRow[];
  summary: OperationalAuditSummary;
};

export type OperationalAuditSummary = {
  totalRows: number;
  bySubsystem: Record<string, number>;
  bySeverity: Record<string, number>;
  periodStart: string | null;
  periodEnd: string | null;
};

export type OperationalManagementReport = {
  generatedAt: string;
  kpis: ManagementReportKpi[];
  openEscalations: number;
  openMajorIncidents: number;
  approvalBacklog: number;
  overdueReviewActions: number;
  bottlenecks: ManagementReportBottleneck[];
  integrityWarnings: IntegrityFindingSummary[];
};

export type ManagementReportKpi = {
  code: string;
  titleKey: string;
  value: number;
  severity: "critical" | "warning" | "info" | "success";
  linkHref: string | null;
};

export type ManagementReportBottleneck = {
  kind: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  description: string;
  severity: "critical" | "warning" | "info";
};

export type IntegrityFinding = {
  kind: IntegrityFindingKind;
  documentType: string | null;
  documentId: string | null;
  workItemKey: string | null;
  description: string;
  count: number;
  severity: "critical" | "warning" | "info";
};

export type IntegrityFindingSummary = {
  kind: IntegrityFindingKind;
  titleKey: string;
  count: number;
  severity: "critical" | "warning" | "info";
};

export type IntegrityCheckResult = {
  scope: IntegrityCheckScope;
  executedAt: string;
  status: IntegrityCheckStatus;
  issueCount: number;
  findings: IntegrityFinding[];
  summary: Record<string, number>;
};

export type ReportFilters = {
  periodStart: string | null;
  periodEnd: string | null;
  documentType: string | null;
  subsystem: string | null;
  severity: string | null;
};
