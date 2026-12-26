/**
 * OPS_LATER_RUNTIME_02: Strict types for performance findings, security findings,
 * telemetry markers, and observability summaries.
 */

export type PerformanceFinding = {
  area: string;
  findingType: "slow_aggregation" | "repeated_fetching" | "heavy_rendering" | "other";
  severity: "high" | "medium" | "low";
  description: string;
  remediationHint?: string;
};

export type SecurityFinding = {
  area: string;
  findingType: "exposed_admin_context" | "external_session_safety" | "portal_safety" | "cross_module_link_safety" | "permission_assumption" | "other";
  severity: "high" | "medium" | "low";
  description: string;
  remediationHint?: string;
};

export type TelemetryMarker = {
  flowKey: string;
  eventType: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  timestamp: string;
  payload?: Record<string, unknown>;
};

export type ObservabilitySummary = {
  flowKey: string;
  eventCount: number;
  lastEventAt: string | null;
  severityBreakdown: Record<string, number>;
};
