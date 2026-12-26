/**
 * P42i: Central type contract for document timeline, provenance and decision history.
 * Document-type agnostic, stable codes, filterable, i18n-ready.
 */

export type DocumentTimelineEventKind =
  | "status_change"
  | "attachment_added"
  | "attachment_removed"
  | "attachment_replaced"
  | "guard_evaluation"
  | "compliance_check"
  | "chain_evaluation"
  | "consequence_planned"
  | "consequence_executed"
  | "decision_made"
  | "provenance_recorded"
  | "audit_trace_entry";

export type DocumentTimelineEventSource =
  | "stage_guard"
  | "compliance_matrix"
  | "audit_trace"
  | "attachment_policy"
  | "chain_enforcement"
  | "consequence_engine"
  | "user_action"
  | "system";

export type DocumentTimelineSeverity = "error" | "warning" | "info" | "success";

export type DocumentTimelineActorKind = "user" | "system" | "guard" | "policy";

export type DocumentTimelineOutcome = "pass" | "fail" | "skip" | "blocked" | "executed";

export type DocumentTimelineFilterKey =
  | "source"
  | "severity"
  | "eventKind"
  | "actorKind";

export type DocumentTimelineEvent = {
  id: string;
  occurredAt: string;
  eventKind: DocumentTimelineEventKind;
  source: DocumentTimelineEventSource;
  titleKey: string;
  descriptionKey: string | null;
  severity: DocumentTimelineSeverity;
  outcome: DocumentTimelineOutcome | null;
  actorLabel: string | null;
  actorKind: DocumentTimelineActorKind | null;
  reasonCodes: string[];
  metadata: Record<string, string>;
  sortKey: string;
};

export type DocumentTimelineGroup = {
  label: string;
  labelKey: string;
  events: DocumentTimelineEvent[];
};

export type DocumentTimelineSummary = {
  totalEvents: number;
  bySource: Record<string, number>;
  bySeverity: Record<string, number>;
  byEventKind: Record<string, number>;
};

export type DocumentDecisionHistoryEntry = {
  id: string;
  occurredAt: string;
  domain: string;
  ruleCode: string;
  decisionCode: string;
  outcome: DocumentTimelineOutcome;
  titleKey: string;
  descriptionKey: string | null;
  reasonCodes: string[];
  metadata: Record<string, string>;
};

export type DocumentProvenanceFact = {
  key: string;
  labelKey: string;
  value: string;
  source: DocumentTimelineEventSource;
};

export type DocumentProvenanceSummary = {
  documentType: string;
  documentId: string;
  facts: DocumentProvenanceFact[];
  lastEvaluatedAt: string | null;
};

export type DocumentTimelineBuildContext = {
  documentType: string;
  documentId: string;
  currentStatus: string;
  attachmentCount: number;
  hasSnapshot: boolean;
  signatureStatus: string | null;
  legalEntityName: string | null;
  chainRelationCount: number;
};
