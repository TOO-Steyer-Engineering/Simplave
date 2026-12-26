/**
 * P2.3/P2.4: Legal Runtime Escalation Rules & Severity
 * Spec: p2_3_escalation_tenant_reminders_operational_follow_up
 * Spec: p2_4_policy_controls_tenant_configuration_automation_readiness
 */

import type { EffectiveLegalRuntimePolicy } from "./policy-resolution";

export type EscalationSeverity = "healthy" | "watch" | "action_needed" | "critical";

export type EscalationContext = {
  eligibleUsers: number;
  pendingTerms: number;
  pendingPrivacy: number;
  adoptionRateTerms: number;
  adoptionRatePrivacy: number;
  healthWarningsCount: number;
  remindedUsersCount: number;
  policy?: EffectiveLegalRuntimePolicy | null;
};

/** Compute escalation severity from adoption/health context (P2.4: policy thresholds) */
export function computeEscalationSeverity(ctx: EscalationContext): EscalationSeverity {
  if (ctx.eligibleUsers === 0) return "healthy";

  const minAdoption = Math.min(ctx.adoptionRateTerms, ctx.adoptionRatePrivacy);
  const totalPending = ctx.pendingTerms + ctx.pendingPrivacy;

  const thrCritical = ctx.policy?.escalationThresholdCritical ?? 0.5;
  const thrAction = ctx.policy?.escalationThresholdActionNeeded ?? 0.75;
  const thrWatch = ctx.policy?.escalationThresholdWatch ?? 0.9;

  if (ctx.healthWarningsCount > 0) return "critical";
  if (minAdoption < thrCritical && totalPending > 0) return "critical";
  if (minAdoption < thrAction && totalPending > 0) return "action_needed";
  if (minAdoption < thrWatch || totalPending > 0) return "watch";
  return "healthy";
}

/** Map severity to display/notification category */
export function severityToCategory(severity: EscalationSeverity): "INFO" | "WARNING" | "ACTION" | "APPROVAL" {
  switch (severity) {
    case "critical":
      return "WARNING";
    case "action_needed":
      return "ACTION";
    case "watch":
      return "INFO";
    default:
      return "INFO";
  }
}
