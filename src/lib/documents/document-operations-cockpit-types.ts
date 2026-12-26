/**
 * P42q: Type contract for the global document operations cockpit, KPIs, and management views.
 */

export type OperationsMetricCode = "open_work_items" | "open_blockers" | "acknowledged_items" | "snoozed_items" | "breached_slas" | "escalated_items" | "unresolved_high_severity" | "resolved_items" | "reopened_items" | "compliance_risk";

export type OperationsTrendBucket = "day" | "week" | "month";

export type OperationsWorkloadDimension = "responsibility" | "document_type" | "severity" | "sla_state";

export type OperationsTimeWindow = "today" | "last_7_days" | "last_30_days" | "last_90_days" | "all_time";

export type OperationsFilterKey = "timeWindow" | "documentType" | "severity" | "slaState" | "exceptionCategory" | "responsibilityKind";

export type OperationsKpiSeverity = "critical" | "warning" | "info" | "success";

export type OperationsChartKind = "bar" | "line" | "pie" | "donut";

export type DocumentOperationsKpiCard = {
  metricCode: OperationsMetricCode;
  titleKey: string;
  value: number;
  previousValue: number | null;
  severity: OperationsKpiSeverity;
  linkHref: string | null;
};

export type DocumentOperationsTrendSeries = {
  seriesKey: string;
  titleKey: string;
  buckets: { label: string; value: number }[];
  chartKind: OperationsChartKind;
};

export type DocumentOperationsWorkloadSummary = {
  dimension: OperationsWorkloadDimension;
  entries: { label: string; count: number; highSeverityCount: number }[];
};

export type DocumentOperationsCockpitData = {
  kpis: DocumentOperationsKpiCard[];
  trends: DocumentOperationsTrendSeries[];
  workload: DocumentOperationsWorkloadSummary[];
};

export type DocumentOperationsCockpitFilters = Partial<Record<OperationsFilterKey, string>>;

export type DocumentOperationsBuildContext = {
  workItems: { status: string; priority: string; severity: string; documentType: string; sourceDomain: string; exceptionCategory: string; kind: string; createdAt: string }[];
  slaBreachCount: number;
  escalatedCount: number;
  resolvedCount: number;
  reopenedCount: number;
  acknowledgedCount: number;
  snoozedCount: number;
};
