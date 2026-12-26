/**
 * P43i: View models for scenario cards, comparison tables, delta badges, and manager-control summaries.
 */

import type { ScenarioProfile, ScenarioRun, ScenarioDeltaSummary, ManagerControl } from "./document-operations-scenarios-types";

export type ScenarioCardViewModel = {
  id: string;
  code: string;
  name: string;
  scenarioType: string;
  status: string;
  runCount: number;
  lastRunAt: string | null;
};

export type ScenarioComparisonRowViewModel = {
  metric: string;
  baseline: number;
  proposed: number;
  delta: number;
  deltaPercent: number;
  deltaBadge: "improved" | "worsened" | "neutral";
};

export type ManagerControlSummaryViewModel = {
  controlCode: string;
  controlScope: string;
  valueSummary: string;
  updatedAt: string;
};

export function mapProfileToCardViewModel(profile: ScenarioProfile, runCount: number, lastRunAt: string | null): ScenarioCardViewModel {
  return {
    id: profile.id,
    code: profile.code,
    name: profile.name,
    scenarioType: profile.scenarioType,
    status: profile.status,
    runCount,
    lastRunAt,
  };
}

export function mapDeltaToComparisonRow(d: ScenarioDeltaSummary): ScenarioComparisonRowViewModel {
  let deltaBadge: "improved" | "worsened" | "neutral" = "neutral";
  if (d.metric.includes("risk") || d.metric.includes("pressure") || d.metric.includes("backlog")) {
    deltaBadge = d.delta > 0 ? "worsened" : d.delta < 0 ? "improved" : "neutral";
  } else {
    deltaBadge = d.delta > 0 ? "improved" : d.delta < 0 ? "worsened" : "neutral";
  }
  return {
    metric: d.metric,
    baseline: d.baseline,
    proposed: d.proposed,
    delta: d.delta,
    deltaPercent: d.deltaPercent,
    deltaBadge,
  };
}

export function mapManagerControlToSummary(c: ManagerControl): ManagerControlSummaryViewModel {
  const valueSummary = typeof c.controlValue === "object" ? JSON.stringify(c.controlValue) : String(c.controlValue);
  return {
    controlCode: c.controlCode,
    controlScope: c.controlScope,
    valueSummary,
    updatedAt: c.updatedAt,
  };
}
