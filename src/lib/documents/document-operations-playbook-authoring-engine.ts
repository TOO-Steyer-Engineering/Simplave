/**
 * P43p: Pure helpers for draft validation, unreachable steps, evidence validation, transitions, and readiness summary.
 */

import type { OperationPlaybookDraft, OperationPlaybookDraftStep, ValidationFinding, PreviewSummaryDto } from "./document-operations-playbook-authoring-types";

export function validatePlaybookDraft(
  draft: OperationPlaybookDraft,
  steps: OperationPlaybookDraftStep[]
): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  if (steps.length === 0) {
    findings.push({ findingType: "empty_playbook", message: "Playbook has no steps", severity: "critical" });
  }
  const orders = steps.map((s) => s.stepOrder).sort((a, b) => a - b);
  for (let i = 0; i < orders.length; i++) {
    if (orders[i] !== i + 1) {
      findings.push({ findingType: "gap_in_steps", message: `Step order gap at ${i + 1}`, severity: "warning" });
    }
  }
  return findings;
}

export function detectUnreachablePlaybookSteps(
  steps: OperationPlaybookDraftStep[]
): OperationPlaybookDraftStep[] {
  if (steps.length === 0) return [];
  const reachable = new Set<number>([1]);
  const byOrder = new Map(steps.map((s) => [s.stepOrder, s]));
  for (const s of steps) {
    const next = (s.transitionPayload?.nextStep as number) ?? s.stepOrder + 1;
    if (typeof next === "number" && byOrder.has(next)) reachable.add(next);
  }
  return steps.filter((s) => !reachable.has(s.stepOrder) && s.stepOrder > 1);
}

export function validatePlaybookEvidenceRequirements(
  steps: OperationPlaybookDraftStep[]
): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  for (const s of steps) {
    const reqs = s.evidenceRequirements as Record<string, unknown>;
    if (reqs?.required === true && !reqs?.type) {
      findings.push({ stepId: s.id, findingType: "missing_evidence_type", message: `Step ${s.stepOrder} requires evidence but no type specified`, severity: "warning" });
    }
  }
  return findings;
}

export function validatePlaybookTransitions(
  steps: OperationPlaybookDraftStep[]
): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  const orders = new Set(steps.map((s) => s.stepOrder));
  for (const s of steps) {
    const next = s.transitionPayload?.nextStep as number | undefined;
    if (next != null && typeof next === "number" && !orders.has(next)) {
      findings.push({ stepId: s.id, findingType: "invalid_transition", message: `Step ${s.stepOrder} transitions to non-existent step ${next}`, severity: "warning" });
    }
  }
  return findings;
}

export function summarizePlaybookDraftReadiness(
  draft: OperationPlaybookDraft,
  steps: OperationPlaybookDraftStep[],
  findings: ValidationFinding[]
): PreviewSummaryDto {
  const critical = findings.filter((f) => f.severity === "critical").length;
  const ready = draft.status === "validated" && critical === 0;
  return {
    draftId: draft.id,
    stepCount: steps.length,
    eligibilityScope: (draft.scopeFilters?.documentType as string) ?? "all",
    validationIssueCount: findings.length,
    readyForPublish: ready,
  };
}
