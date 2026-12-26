/**
 * P42p: Breach evaluation and severity escalation.
 */

import type { DocumentSlaEvaluation, DocumentSlaBreachSummary, SlaBreachState } from "./document-sla-types";
import type { DocumentWorkItemPriority } from "./document-work-queue-types";

export function evaluateDocumentSlaBreach(evaluation: DocumentSlaEvaluation): { isBreached: boolean; isSevere: boolean; breachState: SlaBreachState } {
  const isBreached = evaluation.breachState === "breached" || evaluation.breachState === "severely_breached";
  const isSevere = evaluation.breachState === "severely_breached";
  return { isBreached, isSevere, breachState: evaluation.breachState };
}

export function summarizeSlaBreaches(evaluations: DocumentSlaEvaluation[]): DocumentSlaBreachSummary {
  const byDocumentType: Record<string, number> = {};
  let totalBreached = 0; let totalSeverelyBreached = 0; let totalUpcomingDue = 0; let totalCompleted = 0;

  for (const e of evaluations) {
    if (e.breachState === "breached") { totalBreached++; byDocumentType[e.documentType] = (byDocumentType[e.documentType] ?? 0) + 1; }
    if (e.breachState === "severely_breached") { totalSeverelyBreached++; byDocumentType[e.documentType] = (byDocumentType[e.documentType] ?? 0) + 1; }
    if (e.breachState === "upcoming_due" || e.breachState === "due_now") totalUpcomingDue++;
    if (e.breachState === "completed") totalCompleted++;
  }

  return { totalEvaluated: evaluations.length, totalBreached, totalSeverelyBreached, totalUpcomingDue, totalCompleted, byDocumentType };
}

export function mapSlaBreachToOperationalPriority(breachState: SlaBreachState, currentPriority: DocumentWorkItemPriority): DocumentWorkItemPriority {
  if (breachState === "severely_breached") return "critical";
  if (breachState === "breached") return currentPriority === "low" || currentPriority === "medium" ? "high" : currentPriority;
  if (breachState === "due_now") return currentPriority === "low" ? "medium" : currentPriority;
  return currentPriority;
}
