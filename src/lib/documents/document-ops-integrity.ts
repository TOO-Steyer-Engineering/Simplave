/**
 * P42z: Pure integrity checks for cross-subsystem consistency.
 * Detects orphaned records, inconsistent statuses, unresolved criticals, approval gaps, and stale review actions.
 */

import type { IntegrityFinding, IntegrityCheckResult, IntegrityCheckScope } from "./document-ops-audit-types";

export type OrchestrationRunInput = { id: string; documentType: string; documentId: string; runStatus: string };
export type EscalationInput = { id: string; documentType: string; documentId: string; escalationStatus: string; escalationLevel: number };
export type ApprovalRequestInput = { id: string; requestStatus: string; dueAt: string | null };
export type ReviewActionInput = { id: string; documentType: string; documentId: string; status: string; dueAt: string | null };

export type IntegrityCheckInput = {
  orchestrationRuns?: OrchestrationRunInput[];
  escalations?: EscalationInput[];
  approvalRequests?: ApprovalRequestInput[];
  reviewActions?: ReviewActionInput[];
};

export function runOperationalIntegrityChecks(
  scope: IntegrityCheckScope,
  input: IntegrityCheckInput
): IntegrityCheckResult {
  const findings: IntegrityFinding[] = [];
  const summary: Record<string, number> = {};

  if (scope === "full" || scope === "orchestration") {
    const orphaned = detectOrphanedRuns(input.orchestrationRuns ?? []);
    findings.push(...orphaned);
    summary.orphaned_runs = orphaned.length;
  }
  if (scope === "full" || scope === "orchestration") {
    const inconsistent = detectInconsistentStatuses(input.orchestrationRuns ?? []);
    findings.push(...inconsistent);
    summary.inconsistent_statuses = inconsistent.length;
  }
  if (scope === "full" || scope === "escalations") {
    const criticals = detectUnresolvedCriticals(input.escalations ?? []);
    findings.push(...criticals);
    summary.unresolved_criticals = criticals.length;
  }
  if (scope === "full" || scope === "governance") {
    const gaps = detectApprovalGaps(input.approvalRequests ?? []);
    findings.push(...gaps);
    summary.approval_gaps = gaps.length;
  }
  if (scope === "full" || scope === "reviews") {
    const stale = detectStaleReviewActions(input.reviewActions ?? []);
    findings.push(...stale);
    summary.stale_review_actions = stale.length;
  }

  const issueCount = findings.length;
  const status = issueCount > 0 ? "completed" : "completed";

  return {
    scope,
    executedAt: new Date().toISOString(),
    status,
    issueCount,
    findings,
    summary,
  };
}

export function detectOrphanedRuns(runs: OrchestrationRunInput[]): IntegrityFinding[] {
  const findings: IntegrityFinding[] = [];
  for (const r of runs) {
    if (r.runStatus === "error") {
      findings.push({
        kind: "orphaned_runs",
        documentType: r.documentType,
        documentId: r.documentId,
        workItemKey: null,
        description: `Orchestration run in error state for ${r.documentType}/${r.documentId}`,
        count: 1,
        severity: "warning",
      });
    }
  }
  return findings;
}

export function detectInconsistentStatuses(runs: OrchestrationRunInput[]): IntegrityFinding[] {
  const findings: IntegrityFinding[] = [];
  const byDoc = new Map<string, OrchestrationRunInput[]>();
  for (const r of runs) {
    const key = `${r.documentType}:${r.documentId}`;
    const arr = byDoc.get(key) ?? [];
    arr.push(r);
    byDoc.set(key, arr);
  }
  for (const [, arr] of byDoc) {
    const statuses = new Set(arr.map((r) => r.runStatus));
    if (statuses.size > 1 && arr.some((r) => r.runStatus === "error")) {
      findings.push({
        kind: "inconsistent_statuses",
        documentType: arr[0]!.documentType,
        documentId: arr[0]!.documentId,
        workItemKey: null,
        description: `Inconsistent orchestration run statuses for ${arr[0]!.documentType}/${arr[0]!.documentId}`,
        count: arr.length,
        severity: "warning",
      });
    }
  }
  return findings;
}

export function detectUnresolvedCriticals(escalations: EscalationInput[]): IntegrityFinding[] {
  const findings: IntegrityFinding[] = [];
  for (const e of escalations) {
    if (e.escalationStatus === "open" && e.escalationLevel >= 3) {
      findings.push({
        kind: "unresolved_criticals",
        documentType: e.documentType,
        documentId: e.documentId,
        workItemKey: null,
        description: `Unresolved critical escalation (level ${e.escalationLevel}) for ${e.documentType}/${e.documentId}`,
        count: 1,
        severity: "critical",
      });
    }
  }
  return findings;
}

export function detectApprovalGaps(requests: ApprovalRequestInput[]): IntegrityFinding[] {
  const findings: IntegrityFinding[] = [];
  const now = new Date().toISOString();
  for (const r of requests) {
    if (r.requestStatus === "open" && r.dueAt && r.dueAt < now) {
      findings.push({
        kind: "approval_gaps",
        documentType: null,
        documentId: null,
        workItemKey: null,
        description: `Overdue approval request ${r.id}`,
        count: 1,
        severity: "warning",
      });
    }
  }
  return findings;
}

export function detectStaleReviewActions(actions: ReviewActionInput[]): IntegrityFinding[] {
  const findings: IntegrityFinding[] = [];
  const now = new Date().toISOString();
  for (const a of actions) {
    if ((a.status === "open" || a.status === "pending") && a.dueAt && a.dueAt < now) {
      findings.push({
        kind: "stale_review_actions",
        documentType: a.documentType,
        documentId: a.documentId,
        workItemKey: null,
        description: `Overdue review action for ${a.documentType}/${a.documentId}`,
        count: 1,
        severity: "warning",
      });
    }
  }
  return findings;
}
