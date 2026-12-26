/**
 * P43f: Pure helpers for deterministic predictive scoring.
 */

import type { PredictiveSignalInput, PredictiveSignalOutput, PredictiveRiskLevel, PredictiveAlert } from "./document-operations-predictive-types";

export function computeSlaBreachRisk(input: PredictiveSignalInput): number {
  if (input.breachedCount > 0) return 100;
  if (input.urgencyScore > 50) return 80;
  if (input.urgencyScore > 20) return 50;
  if (input.openCount > 20) return 30;
  return 10;
}

export function computeEscalationRisk(input: PredictiveSignalInput): number {
  if (input.escalatedCount > 3) return 90;
  if (input.escalatedCount > 0) return 60;
  if (input.urgencyScore > 30) return 40;
  return 15;
}

export function computeOwnershipPressure(input: PredictiveSignalInput): number {
  if (input.unassignedCount > 10) return 85;
  if (input.unassignedCount > 5) return 60;
  if (input.unassignedCount > 0) return 35;
  return 5;
}

export function computeReviewBacklogPressure(input: PredictiveSignalInput): number {
  if (input.overdueReviewCount > 5) return 80;
  if (input.overdueReviewCount > 0) return 50;
  return 10;
}

function scoreToRiskLevel(score: number): PredictiveRiskLevel {
  if (score >= 80) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "medium";
  return "low";
}

export function buildPredictiveSignalSet(input: PredictiveSignalInput): PredictiveSignalOutput[] {
  return [
    { signalType: "sla_breach_risk", score: computeSlaBreachRisk(input), riskLevel: scoreToRiskLevel(computeSlaBreachRisk(input)), factors: input.breachedCount > 0 ? ["breached"] : input.urgencyScore > 20 ? ["urgency"] : [] },
    { signalType: "escalation_risk", score: computeEscalationRisk(input), riskLevel: scoreToRiskLevel(computeEscalationRisk(input)), factors: input.escalatedCount > 0 ? ["escalated"] : [] },
    { signalType: "ownership_pressure", score: computeOwnershipPressure(input), riskLevel: scoreToRiskLevel(computeOwnershipPressure(input)), factors: input.unassignedCount > 0 ? ["unassigned"] : [] },
    { signalType: "review_backlog_pressure", score: computeReviewBacklogPressure(input), riskLevel: scoreToRiskLevel(computeReviewBacklogPressure(input)), factors: input.overdueReviewCount > 0 ? ["overdue"] : [] },
  ];
}

export function rankPredictiveAlerts(alerts: PredictiveAlert[]): PredictiveAlert[] {
  const order: PredictiveRiskLevel[] = ["critical", "high", "medium", "low"];
  return [...alerts].sort((a, b) => order.indexOf(a.riskLevel) - order.indexOf(b.riskLevel));
}
