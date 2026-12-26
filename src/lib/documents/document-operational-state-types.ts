/**
 * P42o: Type contract for persistent operational state, acknowledgements, and manual resolution tracking.
 */

export type OperationalActionCode = "acknowledge" | "snooze" | "dismiss" | "resolve_manually" | "reopen" | "add_note";

export type OperationalStateStatus = "none" | "acknowledged" | "snoozed" | "dismissed" | "manually_resolved" | "reopened";

export type AcknowledgementStatus = "none" | "acknowledged";

export type ResolutionTrackingStatus = "unresolved" | "manually_resolved" | "reopened";

export type DismissalReasonCode = "false_positive" | "not_applicable" | "resolved_externally" | "duplicate" | "other";

export type ReopenReasonCode = "issue_recurred" | "premature_closure" | "new_information" | "other";

export type SnoozeStatus = "not_snoozed" | "snoozed" | "snooze_expired";

export type OperationalHistoryEventKind = "acknowledge" | "snooze" | "dismiss" | "resolve_manually" | "reopen" | "add_note" | "state_change";

export type OperationalVisibilityMode = "visible" | "snoozed_hidden" | "dismissed_hidden" | "resolved_hidden";

export type DocumentOperationalState = {
  id: string;
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  exceptionKey: string | null;
  ackState: OperationalStateStatus;
  snoozeUntil: string | null;
  dismissedAt: string | null;
  dismissedReasonCode: DismissalReasonCode | null;
  manuallyResolvedAt: string | null;
  reopenedAt: string | null;
  operatorNote: string | null;
  lastChangedBy: string | null;
  lastChangedAt: string;
};

export type DocumentOperationalHistoryEvent = {
  id: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  actionCode: OperationalActionCode;
  previousState: OperationalStateStatus | null;
  nextState: OperationalStateStatus | null;
  actorId: string | null;
  actorLabel: string | null;
  comment: string | null;
  createdAt: string;
};

export type DocumentOperationalStateSnapshot = {
  ackState: OperationalStateStatus;
  snoozeUntil: string | null;
  dismissedReasonCode: DismissalReasonCode | null;
  operatorNote: string | null;
};

export type DocumentOperationalStateMutationInput = {
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  actionCode: OperationalActionCode;
  actorId: string;
  actorLabel: string;
  comment: string | null;
  snoozeUntil: string | null;
  dismissalReasonCode: DismissalReasonCode | null;
  reopenReasonCode: ReopenReasonCode | null;
};

export type DocumentOperationalStateSummary = {
  documentType: string;
  documentId: string;
  currentState: DocumentOperationalState | null;
  history: DocumentOperationalHistoryEvent[];
  visibility: OperationalVisibilityMode;
};

export type DocumentOperationalStateBuildContext = {
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
};
