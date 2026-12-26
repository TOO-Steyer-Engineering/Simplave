/**
 * P42x: Pure deterministic orchestration engine – no side effects, returns action plans and blocked reasons.
 */

import type {
  OrchestrationPolicy,
  OrchestrationEvaluationContext,
  OrchestrationActionPlan,
  OrchestrationRunSummary,
  OrchestrationRun,
  OrchestrationRunAction,
} from "./document-orchestration-types";

export function evaluateOrchestrationPolicies(
  policies: OrchestrationPolicy[],
  ctx: OrchestrationEvaluationContext,
): OrchestrationActionPlan[] {
  const active = policies.filter((p) => p.status === "active");
  const matched: OrchestrationActionPlan[] = [];

  for (const policy of active) {
    if (!matchesTrigger(policy, ctx)) continue;
    if (!matchesFilters(policy, ctx)) continue;

    const actions = expandPolicyActions(policy);
    const blockedReason = resolveBlockedReason(policy, ctx);
    matched.push({
      policyId: policy.id,
      policyCode: policy.code,
      priority: policy.priority,
      actions,
      blockedReason,
    });
  }

  return sortMatchedPolicies(matched);
}

function matchesTrigger(policy: OrchestrationPolicy, ctx: OrchestrationEvaluationContext): boolean {
  if (policy.triggerSource === "manual" || policy.triggerSource === "bulk" || policy.triggerSource === "system") return true;
  if (policy.triggerSource === "sla_breach" && ctx.slaState === "breached") return true;
  if (policy.triggerSource === "sla_risk" && (ctx.slaState === "upcoming_due" || ctx.slaState === "due_now")) return true;
  if (policy.triggerSource === "compliance" && ctx.complianceRisk) return true;
  if (policy.triggerSource === "escalation" && ctx.hasOpenEscalation) return true;
  if (policy.triggerSource === "playbook" && ctx.hasActivePlaybook) return true;
  return policy.triggerSource === ctx.triggerSource;
}

function matchesFilters(policy: OrchestrationPolicy, ctx: OrchestrationEvaluationContext): boolean {
  const f = policy.filters as Record<string, string | null>;
  if (f.documentType && f.documentType !== ctx.documentType) return false;
  if (f.severity && f.severity !== ctx.severity) return false;
  if (f.complianceRisk && f.complianceRisk !== ctx.complianceRisk) return false;
  if (f.slaState && f.slaState !== ctx.slaState) return false;
  return true;
}

export function sortMatchedPolicies(plans: OrchestrationActionPlan[]): OrchestrationActionPlan[] {
  return [...plans].sort((a, b) => b.priority - a.priority);
}

export function expandPolicyActions(policy: OrchestrationPolicy): Array<{ actionType: OrchestrationPolicy["actions"][0]["actionType"]; payload: Record<string, unknown>; targetScope: string | null }> {
  const enabled = policy.actions.filter((a) => a.enabled).sort((a, b) => a.actionOrder - b.actionOrder);
  return enabled.map((a) => ({ actionType: a.actionType, payload: a.payload, targetScope: a.targetScope }));
}

function resolveBlockedReason(_policy: OrchestrationPolicy, _ctx: OrchestrationEvaluationContext): string | null {
  return null;
}

export function filterDuplicateOrchestrationRuns(
  plans: OrchestrationActionPlan[],
  existingRuns: OrchestrationRun[],
  documentType: string,
  documentId: string,
): OrchestrationActionPlan[] {
  const activePolicyIds = new Set(
    existingRuns
      .filter((r) => r.documentType === documentType && r.documentId === documentId && (r.runStatus === "matched" || r.runStatus === "applied"))
      .map((r) => r.policyId)
  );
  return plans.filter((p) => !activePolicyIds.has(p.policyId));
}

export function computeOrchestrationRunSummary(runs: OrchestrationRun[]): OrchestrationRunSummary {
  const matched = runs.filter((r) => r.runStatus === "matched").length;
  const applied = runs.filter((r) => r.runStatus === "applied").length;
  const skipped = runs.filter((r) => r.runStatus === "skipped").length;
  const blocked = runs.filter((r) => r.runStatus === "blocked").length;
  const error = runs.filter((r) => r.runStatus === "error").length;
  const sorted = [...runs].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return {
    totalRuns: runs.length,
    matchedCount: matched,
    appliedCount: applied,
    skippedCount: skipped,
    blockedCount: blocked,
    errorCount: error,
    lastRunAt: sorted[0]?.createdAt ?? null,
  };
}

export function computeOrchestrationBadge(summary: OrchestrationRunSummary): { label: string; severity: "info" | "warn" | "ok" | "error" } {
  if (summary.errorCount > 0) return { label: "orchestration_error", severity: "error" };
  if (summary.blockedCount > 0 && summary.appliedCount === 0) return { label: "orchestration_blocked", severity: "warn" };
  if (summary.appliedCount > 0) return { label: "orchestration_applied", severity: "ok" };
  if (summary.matchedCount > 0) return { label: "orchestration_matched", severity: "info" };
  return { label: "orchestration_none", severity: "ok" };
}

export function buildTriggerKey(ctx: OrchestrationEvaluationContext, policyId: string): string {
  return `${ctx.tenantId}:${ctx.documentType}:${ctx.documentId}:${policyId}:${ctx.triggerSource}`;
}
