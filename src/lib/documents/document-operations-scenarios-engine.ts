/**
 * P43i: Pure helpers for baseline building, intervention application, scenario outcome, delta comparison, and risk summarization.
 */

import type {
  ScenarioBaselineInput,
  ScenarioInterventionConfig,
  ScenarioDeltaSummary,
} from "./document-operations-scenarios-types";

export function buildScenarioBaseline(input: ScenarioBaselineInput): Record<string, number> {
  const out: Record<string, number> = {};
  if (input.queueMetrics) for (const [k, v] of Object.entries(input.queueMetrics)) out[`queue.${k}`] = Number(v);
  if (input.capacityMetrics) for (const [k, v] of Object.entries(input.capacityMetrics)) out[`capacity.${k}`] = Number(v);
  if (input.predictiveSignals) for (const [k, v] of Object.entries(input.predictiveSignals)) out[`predictive.${k}`] = Number(v);
  if (input.reviewBacklog != null) out.review_backlog = Number(input.reviewBacklog);
  return out;
}

export function applyScenarioInterventions(
  baseline: Record<string, number>,
  interventions: ScenarioInterventionConfig
): Record<string, number> {
  const out = { ...baseline };
  if (interventions.capacityAdjustments) {
    for (const [k, v] of Object.entries(interventions.capacityAdjustments)) {
      const key = k.startsWith("capacity.") ? k : `capacity.${k}`;
      out[key] = (out[key] ?? 0) + Number(v);
    }
  }
  if (interventions.thresholdOverrides) {
    for (const [k, v] of Object.entries(interventions.thresholdOverrides)) {
      const key = k.startsWith("threshold.") ? k : `threshold.${k}`;
      out[key] = Number(v);
    }
  }
  return out;
}

export function computeScenarioOutcome(
  baseline: Record<string, number>,
  proposed: Record<string, number>
): Record<string, { baseline: number; proposed: number }> {
  const keys = new Set([...Object.keys(baseline), ...Object.keys(proposed)]);
  const out: Record<string, { baseline: number; proposed: number }> = {};
  for (const k of keys) {
    out[k] = { baseline: baseline[k] ?? 0, proposed: proposed[k] ?? 0 };
  }
  return out;
}

export function compareScenarioOutcomes(
  baseline: Record<string, number>,
  proposed: Record<string, number>
): ScenarioDeltaSummary[] {
  const keys = new Set([...Object.keys(baseline), ...Object.keys(proposed)]);
  const deltas: ScenarioDeltaSummary[] = [];
  for (const k of keys) {
    const b = baseline[k] ?? 0;
    const p = proposed[k] ?? 0;
    const delta = p - b;
    const deltaPercent = b !== 0 ? (delta / b) * 100 : (p !== 0 ? 100 : 0);
    deltas.push({ metric: k, baseline: b, proposed: p, delta, deltaPercent });
  }
  return deltas;
}

export function summarizeScenarioRisks(deltas: ScenarioDeltaSummary[]): ScenarioDeltaSummary[] {
  return deltas
    .filter((d) => d.metric.includes("risk") || d.metric.includes("pressure") || d.metric.includes("backlog"))
    .sort((a, b) => Math.abs(b.deltaPercent) - Math.abs(a.deltaPercent));
}
