/**
 * OPS_LATER_RUNTIME_02: Pure helpers for loader cost risk, telemetry severity,
 * permission exposure, and runtime diagnostic summary.
 */

import type {
  PerformanceFinding,
  SecurityFinding,
  TelemetryMarker,
  ObservabilitySummary,
} from "./document-operations-runtime-diagnostics-types";

export function summarizeLoaderCostRisk(
  findings: PerformanceFinding[]
): { highCount: number; mediumCount: number; total: number; topAreas: string[] } {
  const highCount = findings.filter((f) => f.severity === "high").length;
  const mediumCount = findings.filter((f) => f.severity === "medium").length;
  const areas = [...new Set(findings.map((f) => f.area))];
  return {
    highCount,
    mediumCount,
    total: findings.length,
    topAreas: areas.slice(0, 5),
  };
}

export function classifyTelemetrySeverity(
  eventType: string,
  payload?: Record<string, unknown>
): "critical" | "high" | "medium" | "low" | "info" {
  if (eventType.includes("error") || eventType.includes("fail")) return "critical";
  if (eventType.includes("timeout") || eventType.includes("blocked")) return "high";
  if (eventType.includes("retry") || eventType.includes("degraded")) return "medium";
  if (payload?.severity === "high") return "high";
  return "info";
}

export function summarizePermissionExposure(
  findings: SecurityFinding[]
): { highCount: number; areas: string[]; exposureSummary: string } {
  const highCount = findings.filter((f) => f.severity === "high").length;
  const areas = [...new Set(findings.map((f) => f.area))];
  const exposureSummary =
    highCount > 0
      ? `${highCount} high-severity exposure(s) in ${areas.join(", ")}`
      : areas.length > 0
        ? `Reviewed ${areas.length} area(s); no high-severity exposure`
        : "No security findings";
  return { highCount, areas, exposureSummary };
}

export function buildRuntimeDiagnosticSummary(
  performanceFindings: PerformanceFinding[],
  securityFindings: SecurityFinding[],
  markers: TelemetryMarker[]
): {
  performance: ReturnType<typeof summarizeLoaderCostRisk>;
  security: ReturnType<typeof summarizePermissionExposure>;
  observability: ObservabilitySummary[];
} {
  const byFlow = new Map<string, TelemetryMarker[]>();
  for (const m of markers) {
    const arr = byFlow.get(m.flowKey) ?? [];
    arr.push(m);
    byFlow.set(m.flowKey, arr);
  }
  const observability: ObservabilitySummary[] = Array.from(byFlow.entries()).map(([flowKey, events]) => {
    const severityBreakdown: Record<string, number> = {};
    let lastEventAt: string | null = null;
    for (const e of events) {
      severityBreakdown[e.severity] = (severityBreakdown[e.severity] ?? 0) + 1;
      if (!lastEventAt || e.timestamp > lastEventAt) lastEventAt = e.timestamp;
    }
    return { flowKey, eventCount: events.length, lastEventAt, severityBreakdown };
  });

  return {
    performance: summarizeLoaderCostRisk(performanceFindings),
    security: summarizePermissionExposure(securityFindings),
    observability,
  };
}
