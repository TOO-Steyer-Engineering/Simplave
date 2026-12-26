/**
 * OPS_OPTIONAL_VIS_02: Pure helpers for trend series, health scorecards,
 * scenario comparison visuals, dependency adjacency view, and risk progress visuals.
 * Uses existing benchmark, scenario, executive, case-graph, and risk/remediation data.
 */

import type { TrendDataPoint, TrendSeries, HealthScorecardItem, ScenarioComparisonItem, DependencyAdjacencyItem, RiskProgressItem } from "./document-operations-visualization-types";
import type { HealthIndexDto } from "./document-operations-benchmark-types";

export function buildTrendSeries(
  dataPoints: TrendDataPoint[],
  id: string,
  label: string
): TrendSeries {
  return {
    id,
    label,
    dataPoints: [...dataPoints].sort((a, b) => a.period.localeCompare(b.period)),
  };
}

export function buildHealthScorecards(
  healthSlices: Array<{ dimension: string; value: number; label?: string; severity: string }>,
  healthIndices?: HealthIndexDto[]
): HealthScorecardItem[] {
  const items: HealthScorecardItem[] = healthSlices.map((s) => ({
    dimension: s.dimension,
    value: s.value,
    label: s.label ?? s.dimension,
    severity: (s.severity === "critical" || s.severity === "warning" ? s.severity : "ok") as "ok" | "warning" | "critical",
  }));
  if (healthIndices?.length) {
    for (const h of healthIndices) {
      if (!items.some((i) => i.dimension === h.domain)) {
        items.push({
          dimension: h.domain,
          value: h.score,
          label: h.label,
          severity: h.score >= 80 ? "ok" : h.score >= 50 ? "warning" : "critical",
        });
      }
    }
  }
  return items;
}

export function buildScenarioComparisonVisuals(
  baseline: Record<string, number>,
  simulation: Record<string, number>
): ScenarioComparisonItem[] {
  const dims = new Set([...Object.keys(baseline), ...Object.keys(simulation)]);
  return Array.from(dims).map((dim) => {
    const b = baseline[dim] ?? 0;
    const s = simulation[dim] ?? 0;
    return {
      dimension: dim,
      baselineValue: b,
      simulationValue: s,
      delta: s - b,
      label: dim,
    };
  });
}

export function buildDependencyAdjacencyView(
  dependencies: Array<{ sourceDocumentId: string; targetDocumentId: string; dependencyType: string; dependencyStatus: string }>
): DependencyAdjacencyItem[] {
  return dependencies.map((d) => ({
    sourceId: d.sourceDocumentId,
    targetId: d.targetDocumentId,
    dependencyType: d.dependencyType,
    status: d.dependencyStatus,
  }));
}

export function buildRiskProgressVisuals(
  items: Array<{ id: string; label: string; totalCount: number; completedCount: number }>
): RiskProgressItem[] {
  return items.map((i) => ({
    id: i.id,
    label: i.label,
    totalCount: i.totalCount,
    completedCount: i.completedCount,
    progressPercent: i.totalCount > 0 ? Math.round((i.completedCount / i.totalCount) * 100) : 0,
  }));
}
