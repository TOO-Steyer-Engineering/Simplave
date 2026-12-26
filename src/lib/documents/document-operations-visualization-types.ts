/**
 * OPS_OPTIONAL_VIS_02: Strict chart, scorecard, trend data types,
 * fallback summary types, and section metadata.
 */

export type TrendDataPoint = {
  period: string;
  value: number;
  label?: string;
};

export type TrendSeries = {
  id: string;
  label: string;
  dataPoints: TrendDataPoint[];
};

export type HealthScorecardItem = {
  dimension: string;
  value: number;
  label: string;
  severity: "ok" | "warning" | "critical";
};

export type ScenarioComparisonItem = {
  dimension: string;
  baselineValue: number;
  simulationValue: number;
  delta: number;
  label: string;
};

export type DependencyAdjacencyItem = {
  sourceId: string;
  targetId: string;
  dependencyType: string;
  status: string;
};

export type RiskProgressItem = {
  id: string;
  label: string;
  totalCount: number;
  completedCount: number;
  progressPercent: number;
};

export type FallbackSummary = {
  title: string;
  items: Array<{ label: string; value: string | number }>;
};

export type SectionMetadata = {
  id: string;
  titleKey: string;
  fallbackSummary: FallbackSummary;
};
