/**
 * P42p: Deadline calculation engine.
 */

import type { DocumentSlaEvaluation, DocumentSlaBuildContext, DocumentSlaTarget, DocumentSlaTimer, SlaTimerState, SlaBreachState, SlaDueBucket, SlaSeverityImpact } from "./document-sla-types";
import { resolveApplicableSlaRules } from "./document-sla-policy";

export function buildDocumentSlaEvaluation(ctx: DocumentSlaBuildContext): DocumentSlaEvaluation {
  const rules = resolveApplicableSlaRules(ctx);
  const targets = calculateSlaTargets(ctx, rules.map((r) => ({ code: r.code, targetKind: r.targetKind, targetHours: r.targetHours })));
  const timer = buildSlaTimer(ctx, targets);
  const breachState = evaluateBreachState(timer, targets);
  const dueBucket = buildSlaDueBucket(targets);
  const severityImpact = breachState === "breached" || breachState === "severely_breached" ? "critical" as const : breachState === "upcoming_due" || breachState === "due_now" ? "elevated" as const : "none" as const;

  return { documentType: ctx.documentType, documentId: ctx.documentId, targets, timer, breachState, dueBucket, severityImpact };
}

function calculateSlaTargets(ctx: DocumentSlaBuildContext, rules: { code: string; targetKind: string; targetHours: number }[]): DocumentSlaTarget[] {
  const baseTime = new Date(ctx.createdAt).getTime();
  return rules.map((r) => ({
    ruleCode: r.code as DocumentSlaTarget["ruleCode"],
    targetKind: r.targetKind as DocumentSlaTarget["targetKind"],
    deadlineIso: new Date(baseTime + r.targetHours * 3600000).toISOString(),
    targetHours: r.targetHours,
  }));
}

function buildSlaTimer(ctx: DocumentSlaBuildContext, targets: DocumentSlaTarget[]): DocumentSlaTimer {
  const now = Date.now();
  const startedAt = ctx.createdAt;
  const startMs = new Date(startedAt).getTime();
  const elapsedMs = now - startMs;

  let state: SlaTimerState = "running";
  let completedAt: string | null = null;
  let pausedAt: string | null = null;

  if (ctx.resolvedAt) { state = "completed"; completedAt = ctx.resolvedAt; }
  else if (ctx.snoozedUntil && new Date(ctx.snoozedUntil) > new Date()) { state = "paused"; pausedAt = new Date().toISOString(); }

  const earliestDeadline = targets.reduce((min, t) => { const d = new Date(t.deadlineIso).getTime(); return d < min ? d : min; }, Infinity);
  const remainingMs = earliestDeadline === Infinity ? 0 : Math.max(0, earliestDeadline - now);

  if (state === "running" && remainingMs === 0 && targets.length > 0) state = "breached";

  return { state, startedAt, pausedAt, completedAt, elapsedMs, remainingMs };
}

function evaluateBreachState(timer: DocumentSlaTimer, targets: DocumentSlaTarget[]): SlaBreachState {
  if (targets.length === 0) return "not_applicable";
  if (timer.state === "completed") return "completed";
  if (timer.state === "paused") return "paused";
  if (timer.state === "breached") return timer.remainingMs === 0 ? "severely_breached" : "breached";
  if (timer.remainingMs < 3600000) return "due_now";
  if (timer.remainingMs < 14400000) return "upcoming_due";
  return "upcoming_due";
}

export function buildSlaDueBucket(targets: DocumentSlaTarget[]): SlaDueBucket {
  if (targets.length === 0) return "no_sla";
  const now = Date.now();
  const earliest = targets.reduce((min, t) => { const d = new Date(t.deadlineIso).getTime(); return d < min ? d : min; }, Infinity);
  const diffMs = earliest - now;
  const diffH = diffMs / 3600000;

  if (diffH < 0) return "overdue";
  if (diffH < 24) return "due_today";
  if (diffH < 48) return "due_tomorrow";
  if (diffH < 168) return "due_this_week";
  return "due_later";
}
