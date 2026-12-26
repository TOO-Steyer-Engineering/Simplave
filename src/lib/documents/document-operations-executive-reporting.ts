/**
 * P43l: Pure helpers for portfolio snapshot building, executive report generation, health summarization, and scenario comparison.
 */

import type { HealthSlice, OversightCardDto, ExecutiveReportFilter } from "./document-operations-executive-types";

export function buildOperationPortfolioSnapshot(
  scope: string,
  periodType: string,
  periodStart: string,
  periodEnd: string,
  metrics: Record<string, number>
): Record<string, unknown> {
  return {
    scope,
    periodType,
    periodStart,
    periodEnd,
    metrics,
    generatedAt: new Date().toISOString(),
  };
}

export function buildExecutiveOperationsReport(
  filters: ExecutiveReportFilter,
  metrics: Record<string, number>
): Record<string, unknown> {
  return {
    filters,
    metrics,
    generatedAt: new Date().toISOString(),
  };
}

export function summarizePortfolioHealth(metrics: Record<string, number>): HealthSlice[] {
  const slices: HealthSlice[] = [];
  for (const [dim, val] of Object.entries(metrics)) {
    let severity: HealthSlice["severity"] = "ok";
    if (typeof val === "number") {
      if (dim.includes("breach") || dim.includes("critical")) severity = val > 0 ? "critical" : "ok";
      else if (dim.includes("risk") || dim.includes("pressure")) severity = val > 5 ? "warning" : val > 10 ? "critical" : "ok";
    }
    slices.push({ dimension: dim, value: val, label: dim, severity });
  }
  return slices;
}

export function groupPortfolioByDimension(slices: HealthSlice[], dimensionKey: string): HealthSlice[] {
  return slices.filter((s) => s.dimension.startsWith(dimensionKey));
}

export function compareLiveVsScenarioPortfolioState(
  live: Record<string, number>,
  scenario: Record<string, number>
): Array<{ metric: string; live: number; scenario: number; delta: number }> {
  const keys = new Set([...Object.keys(live), ...Object.keys(scenario)]);
  const out: Array<{ metric: string; live: number; scenario: number; delta: number }> = [];
  for (const k of keys) {
    const l = live[k] ?? 0;
    const s = scenario[k] ?? 0;
    out.push({ metric: k, live: l, scenario: s, delta: s - l });
  }
  return out;
}
