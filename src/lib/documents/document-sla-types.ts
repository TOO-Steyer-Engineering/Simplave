/**
 * P42p: Type contract for SLA, deadline, and breach management.
 */

export type SlaRuleCode = "response_critical" | "response_high" | "response_medium" | "response_low" | "resolution_critical" | "resolution_high" | "resolution_medium" | "resolution_low";

export type SlaTargetKind = "response" | "resolution";

export type SlaTimerState = "not_started" | "running" | "paused" | "completed" | "breached";

export type SlaBreachState = "upcoming_due" | "due_now" | "breached" | "severely_breached" | "paused" | "completed" | "not_applicable";

export type SlaSeverityImpact = "none" | "elevated" | "critical";

export type SlaPauseReasonCode = "snoozed" | "pending_external" | "manual_hold" | "other";

export type SlaOverrideReasonCode = "manual_extension" | "business_exception" | "priority_change" | "other";

export type SlaDueBucket = "overdue" | "due_today" | "due_tomorrow" | "due_this_week" | "due_later" | "no_sla";

export type SlaVisibilityLevel = "prominent" | "standard" | "muted" | "hidden";

export type DocumentSlaRule = {
  code: SlaRuleCode;
  targetKind: SlaTargetKind;
  documentTypes: string[];
  severities: string[];
  targetHours: number;
  description: string;
};

export type DocumentSlaTarget = {
  ruleCode: SlaRuleCode;
  targetKind: SlaTargetKind;
  deadlineIso: string;
  targetHours: number;
};

export type DocumentSlaTimer = {
  state: SlaTimerState;
  startedAt: string | null;
  pausedAt: string | null;
  completedAt: string | null;
  elapsedMs: number;
  remainingMs: number;
};

export type DocumentSlaEvaluation = {
  documentType: string;
  documentId: string;
  targets: DocumentSlaTarget[];
  timer: DocumentSlaTimer;
  breachState: SlaBreachState;
  dueBucket: SlaDueBucket;
  severityImpact: SlaSeverityImpact;
};

export type DocumentSlaBreachSummary = {
  totalEvaluated: number;
  totalBreached: number;
  totalSeverelyBreached: number;
  totalUpcomingDue: number;
  totalCompleted: number;
  byDocumentType: Record<string, number>;
};

export type DocumentSlaBuildContext = {
  documentType: string;
  documentId: string;
  severity: string;
  priority: string;
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  snoozedUntil: string | null;
  currentStatus: string;
};

export type DocumentSlaOverride = {
  ruleCode: SlaRuleCode;
  overrideReasonCode: SlaOverrideReasonCode;
  newTargetHours: number;
  appliedBy: string;
  appliedAt: string;
};
