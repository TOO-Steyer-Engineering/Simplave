/**
 * P43p: Pure helpers for playbook simulation, trace building, eligibility preview, and result summary.
 */

import type { OperationPlaybookDraft, OperationPlaybookDraftStep, SimulationContext } from "./document-operations-playbook-authoring-types";

export type SimulationTraceEntry = {
  stepOrder: number;
  actionType: string;
  outcome: "eligible" | "skipped" | "blocked";
  branchDecision?: string;
};

export function simulatePlaybookDraft(
  draft: OperationPlaybookDraft,
  steps: OperationPlaybookDraftStep[],
  context: SimulationContext
): SimulationTraceEntry[] {
  const trace: SimulationTraceEntry[] = [];
  for (const s of steps.sort((a, b) => a.stepOrder - b.stepOrder)) {
    const scopeMatch = !draft.scopeFilters?.documentType || context.documentType === draft.scopeFilters.documentType;
    trace.push({
      stepOrder: s.stepOrder,
      actionType: s.actionType,
      outcome: scopeMatch ? "eligible" : "skipped",
    });
  }
  return trace;
}

export function buildPlaybookSimulationTrace(
  steps: OperationPlaybookDraftStep[],
  trace: SimulationTraceEntry[]
): Array<{ step: OperationPlaybookDraftStep; traceEntry: SimulationTraceEntry }> {
  const byOrder = new Map(steps.map((s) => [s.stepOrder, s]));
  return trace.map((te) => {
    const step = byOrder.get(te.stepOrder);
    return { step: step!, traceEntry: te };
  }).filter((x) => x.step);
}

export function previewPlaybookEligibility(
  draft: OperationPlaybookDraft,
  context: SimulationContext
): { eligible: boolean; reason?: string } {
  const docMatch = !draft.scopeFilters?.documentType || context.documentType === draft.scopeFilters.documentType;
  const opMatch = !draft.scopeFilters?.operationType || context.operationType === draft.scopeFilters.operationType;
  const eligible = docMatch && opMatch;
  return {
    eligible,
    reason: eligible ? undefined : "Scope filters do not match context",
  };
}

export function summarizeSimulationResult(
  trace: SimulationTraceEntry[]
): { totalSteps: number; eligibleCount: number; skippedCount: number } {
  const eligible = trace.filter((t) => t.outcome === "eligible").length;
  const skipped = trace.filter((t) => t.outcome === "skipped").length;
  return { totalSteps: trace.length, eligibleCount: eligible, skippedCount: skipped };
}
