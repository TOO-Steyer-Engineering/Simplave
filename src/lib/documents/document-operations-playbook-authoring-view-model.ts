/**
 * P43p: View models for authoring forms, validation panels, simulation traces, and readiness badges.
 */

import type { OperationPlaybookDraft, OperationPlaybookDraftStep, ValidationFinding, PreviewSummaryDto } from "./document-operations-playbook-authoring-types";
import type { SimulationTraceEntry } from "./document-operations-playbook-simulation";

export type DraftFormViewModel = {
  id: string;
  code: string;
  name: string;
  status: string;
  stepCount: number;
};

export type ValidationPanelViewModel = {
  findings: Array<{ findingType: string; message: string; severity: string; remediationHint?: string }>;
  issueCount: number;
};

export type SimulationTraceViewModel = {
  stepOrder: number;
  actionType: string;
  outcome: string;
};

export type ReadinessBadgeViewModel = {
  status: "ready" | "not_ready" | "validated";
  message: string;
};

export function mapDraftToFormViewModel(draft: OperationPlaybookDraft, stepCount: number): DraftFormViewModel {
  return {
    id: draft.id,
    code: draft.code,
    name: draft.name,
    status: draft.status,
    stepCount,
  };
}

export function mapFindingsToValidationPanel(findings: ValidationFinding[]): ValidationPanelViewModel {
  return {
    findings: findings.map((f) => ({
      findingType: f.findingType,
      message: f.message,
      severity: f.severity,
      remediationHint: f.remediationHint,
    })),
    issueCount: findings.length,
  };
}

export function mapTraceToViewModel(entry: SimulationTraceEntry): SimulationTraceViewModel {
  return {
    stepOrder: entry.stepOrder,
    actionType: entry.actionType,
    outcome: entry.outcome,
  };
}

export function mapToReadinessBadge(summary: PreviewSummaryDto): ReadinessBadgeViewModel {
  if (summary.readyForPublish) return { status: "ready", message: "Ready for publish" };
  if (summary.validationIssueCount === 0) return { status: "validated", message: "Validated" };
  return { status: "not_ready", message: `${summary.validationIssueCount} issues to resolve` };
}
