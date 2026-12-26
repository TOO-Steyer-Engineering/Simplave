/**
 * P43l: View models for executive cards, drilldown lists, heat/risk summaries, and scenario-vs-live comparison sections.
 */

import type { HealthSlice, OversightCardDto } from "./document-operations-executive-types";

export type ExecutiveCardViewModel = {
  title: string;
  value: number | string;
  trend: "up" | "down" | "neutral";
  severity: string;
};

export type HeatSummaryViewModel = {
  dimension: string;
  value: number;
  severity: string;
};

export type ScenarioVsLiveComparisonViewModel = {
  metric: string;
  live: number;
  scenario: number;
  delta: number;
  deltaLabel: string;
};

export function mapToExecutiveCard(card: OversightCardDto): ExecutiveCardViewModel {
  return {
    title: card.title,
    value: card.value,
    trend: card.trend,
    severity: card.severity,
  };
}

export function mapToHeatSummary(slice: HealthSlice): HeatSummaryViewModel {
  return {
    dimension: slice.dimension,
    value: typeof slice.value === "number" ? slice.value : 0,
    severity: slice.severity,
  };
}

export function mapToScenarioVsLiveRow(
  d: { metric: string; live: number; scenario: number; delta: number }
): ScenarioVsLiveComparisonViewModel {
  const sign = d.delta >= 0 ? "+" : "";
  return {
    metric: d.metric,
    live: d.live,
    scenario: d.scenario,
    delta: d.delta,
    deltaLabel: `${sign}${d.delta}`,
  };
}
