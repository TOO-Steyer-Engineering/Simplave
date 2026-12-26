/**
 * P42v: Escalation policy evaluation engine – deterministic, side-effect free.
 */

import type { OperationEscalationPolicy, EscalationEvaluationContext, EscalationSource, OperationEscalation } from "./document-escalation-matrix-types";

export type EscalationRuleMatch = {
  policy: OperationEscalationPolicy;
  triggerSource: EscalationSource;
  reason: string;
};

export function evaluateEscalationPolicies(policies: OperationEscalationPolicy[], ctx: EscalationEvaluationContext): EscalationRuleMatch[] {
  const active = policies.filter((p) => p.policyStatus === "active" && p.autoTrigger);
  const matches: EscalationRuleMatch[] = [];

  for (const policy of active) {
    if (policy.documentTypeFilter && policy.documentTypeFilter !== ctx.documentType) continue;

    if (policy.slaStateFilter) {
      if (policy.slaStateFilter === "breached" && ctx.slaState === "breached") {
        matches.push({ policy, triggerSource: "sla_breach", reason: "sla_breached" });
        continue;
      }
      if (policy.slaStateFilter === "at_risk" && (ctx.slaState === "upcoming_due" || ctx.slaState === "due_now")) {
        matches.push({ policy, triggerSource: "sla_risk", reason: "sla_at_risk" });
        continue;
      }
    }

    if (policy.complianceRiskFilter && policy.complianceRiskFilter === ctx.complianceRisk) {
      matches.push({ policy, triggerSource: "compliance", reason: "compliance_risk_matched" });
      continue;
    }

    if (policy.unassignedAgeMinutes != null && ctx.isUnassigned && ctx.unassignedMinutes >= policy.unassignedAgeMinutes) {
      matches.push({ policy, triggerSource: "ownership_gap", reason: "unassigned_too_long" });
      continue;
    }

    if (policy.severityFilter && policy.severityFilter === ctx.severity) {
      matches.push({ policy, triggerSource: "other", reason: "severity_matched" });
    }
  }

  return matches;
}

export function filterDuplicateEscalations(matches: EscalationRuleMatch[], existingOpen: OperationEscalation[]): EscalationRuleMatch[] {
  return matches.filter((m) => {
    return !existingOpen.some((e) =>
      e.escalationSource === m.triggerSource &&
      e.escalationLevel === m.policy.escalationLevel &&
      e.escalationStatus === "open"
    );
  });
}

export function computeEscalationSummary(escalations: OperationEscalation[]): {
  totalOpen: number;
  totalAcknowledged: number;
  totalResolved: number;
  maxLevel: number;
  hasCritical: boolean;
} {
  const open = escalations.filter((e) => e.escalationStatus === "open");
  const ack = escalations.filter((e) => e.escalationStatus === "acknowledged");
  const resolved = escalations.filter((e) => e.escalationStatus === "resolved");
  const maxLevel = escalations.reduce((max, e) => Math.max(max, e.escalationLevel), 0);
  return { totalOpen: open.length, totalAcknowledged: ack.length, totalResolved: resolved.length, maxLevel, hasCritical: maxLevel >= 3 };
}

export function computeEscalationBadge(summary: ReturnType<typeof computeEscalationSummary>): { label: string; severity: "info" | "warn" | "error" | "ok" } {
  if (summary.hasCritical) return { label: "critical_escalation", severity: "error" };
  if (summary.totalOpen > 0) return { label: "open_escalation", severity: "warn" };
  if (summary.totalAcknowledged > 0) return { label: "acknowledged", severity: "info" };
  return { label: "no_escalation", severity: "ok" };
}
