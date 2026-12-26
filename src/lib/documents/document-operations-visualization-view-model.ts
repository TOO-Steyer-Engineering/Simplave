/**
 * OPS_OPTIONAL_VIS_02: View model for UI-ready scorecards, trend widgets,
 * heat summaries, and dependency views.
 */

import type {
  HealthScorecardItem,
  TrendSeries,
  ScenarioComparisonItem,
  DependencyAdjacencyItem,
  RiskProgressItem,
  FallbackSummary,
} from "./document-operations-visualization-types";
import {
  buildHealthScorecards,
  buildTrendSeries,
  buildScenarioComparisonVisuals,
  buildDependencyAdjacencyView,
  buildRiskProgressVisuals,
} from "./document-operations-visualization";
import type { HealthIndexDto } from "./document-operations-benchmark-types";

export type ScorecardWidgetViewModel = {
  items: HealthScorecardItem[];
  fallbackSummary: FallbackSummary;
};

export type TrendWidgetViewModel = {
  series: TrendSeries[];
  fallbackSummary: FallbackSummary;
};

export type ScenarioComparisonViewModel = {
  items: ScenarioComparisonItem[];
  fallbackSummary: FallbackSummary;
};

export type DependencyViewViewModel = {
  adjacency: DependencyAdjacencyItem[];
  fallbackSummary: FallbackSummary;
};

export type RiskProgressViewModel = {
  items: RiskProgressItem[];
  fallbackSummary: FallbackSummary;
};

export function mapToScorecardWidget(
  healthSlices: Array<{ dimension: string; value: number; severity: string; label?: string }>,
  healthIndices?: HealthIndexDto[]
): ScorecardWidgetViewModel {
  const items = buildHealthScorecards(healthSlices, healthIndices);
  return {
    items,
    fallbackSummary: {
      title: "Health",
      items: items.map((i) => ({ label: i.label, value: i.value })),
    },
  };
}

export function mapToTrendWidget(
  dataPoints: Array<{ period: string; value: number }>[],
  labels: string[]
): TrendWidgetViewModel {
  const series = dataPoints.map((pts, i) =>
    buildTrendSeries(
      pts.map((p) => ({ period: p.period, value: p.value })),
      `series-${i}`,
      labels[i] ?? `Series ${i}`
    )
  );
  const allItems = series.flatMap((s) =>
    s.dataPoints.map((p) => ({ label: `${s.label} (${p.period})`, value: p.value }))
  );
  return {
    series,
    fallbackSummary: { title: "Trend", items: allItems.slice(0, 10) },
  };
}

export function mapToScenarioComparison(
  baseline: Record<string, number>,
  simulation: Record<string, number>
): ScenarioComparisonViewModel {
  const items = buildScenarioComparisonVisuals(baseline, simulation);
  return {
    items,
    fallbackSummary: {
      title: "Comparison",
      items: items.map((i) => ({ label: i.label, value: `Δ ${i.delta}` })),
    },
  };
}

export function mapToDependencyView(
  dependencies: Array<{ sourceDocumentId: string; targetDocumentId: string; dependencyType: string; dependencyStatus: string }>
): DependencyViewViewModel {
  const adjacency = buildDependencyAdjacencyView(dependencies);
  return {
    adjacency,
    fallbackSummary: {
      title: "Dependencies",
      items: adjacency.map((a) => ({ label: `${a.sourceId} → ${a.targetId}`, value: a.status })),
    },
  };
}

export function mapToRiskProgress(
  items: Array<{ id: string; label: string; totalCount: number; completedCount: number }>
): RiskProgressViewModel {
  const progress = buildRiskProgressVisuals(items);
  return {
    items: progress,
    fallbackSummary: {
      title: "Progress",
      items: progress.map((p) => ({ label: p.label, value: `${p.progressPercent}%` })),
    },
  };
}
