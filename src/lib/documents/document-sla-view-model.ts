/**
 * P42p: SLA view models for UI rendering.
 */

import type { DocumentSlaEvaluation, SlaBreachState, SlaDueBucket } from "./document-sla-types";

export type SlaViewModel = {
  breachState: SlaBreachState;
  dueBucket: SlaDueBucket;
  remainingLabel: string;
  timerState: string;
  targetCount: number;
  severityImpact: string;
};

export type SlaBadgeModel = {
  label: string;
  variant: "destructive" | "warning" | "success" | "muted" | "default";
};

export function mapDocumentSlaToViewModel(evaluation: DocumentSlaEvaluation): SlaViewModel {
  const remainingH = Math.round(evaluation.timer.remainingMs / 3600000);
  const remainingLabel = remainingH > 0 ? `${remainingH}h` : "–";
  return { breachState: evaluation.breachState, dueBucket: evaluation.dueBucket, remainingLabel, timerState: evaluation.timer.state, targetCount: evaluation.targets.length, severityImpact: evaluation.severityImpact };
}

export function mapSlaBreachesToBadgeModel(breachState: SlaBreachState): SlaBadgeModel {
  switch (breachState) {
    case "severely_breached": return { label: "slaBreachStates.severely_breached", variant: "destructive" };
    case "breached": return { label: "slaBreachStates.breached", variant: "destructive" };
    case "due_now": return { label: "slaBreachStates.due_now", variant: "warning" };
    case "upcoming_due": return { label: "slaBreachStates.upcoming_due", variant: "warning" };
    case "paused": return { label: "slaBreachStates.paused", variant: "muted" };
    case "completed": return { label: "slaBreachStates.completed", variant: "success" };
    default: return { label: "slaBreachStates.not_applicable", variant: "default" };
  }
}
