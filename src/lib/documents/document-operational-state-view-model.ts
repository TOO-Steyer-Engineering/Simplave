/**
 * P42o: Renderer-neutral view models for operational state.
 */

import type { DocumentOperationalState, DocumentOperationalHistoryEvent, OperationalVisibilityMode } from "./document-operational-state-types";
import { resolveOperationalVisibility } from "./document-operational-state";

export type OperationalStateViewModel = {
  ackState: string;
  snoozeUntil: string | null;
  dismissedReasonCode: string | null;
  operatorNote: string | null;
  visibility: OperationalVisibilityMode;
  isActionable: boolean;
};

export type OperationalHistoryViewModel = {
  events: { actionCode: string; actorLabel: string | null; comment: string | null; createdAt: string }[];
  totalEvents: number;
};

export type OperationalBadgeModel = {
  label: string;
  variant: "default" | "warning" | "success" | "muted";
};

export function mapOperationalStateToViewModel(state: DocumentOperationalState | null): OperationalStateViewModel {
  if (!state) return { ackState: "none", snoozeUntil: null, dismissedReasonCode: null, operatorNote: null, visibility: "visible", isActionable: true };
  return {
    ackState: state.ackState,
    snoozeUntil: state.snoozeUntil,
    dismissedReasonCode: state.dismissedReasonCode,
    operatorNote: state.operatorNote,
    visibility: resolveOperationalVisibility(state),
    isActionable: state.ackState !== "dismissed" && state.ackState !== "manually_resolved",
  };
}

export function mapOperationalHistoryToViewModel(events: DocumentOperationalHistoryEvent[]): OperationalHistoryViewModel {
  return {
    events: events.map((e) => ({ actionCode: e.actionCode, actorLabel: e.actorLabel, comment: e.comment, createdAt: e.createdAt })),
    totalEvents: events.length,
  };
}

export function mapOperationalSummaryToBadgeModel(ackState: string): OperationalBadgeModel {
  switch (ackState) {
    case "acknowledged": return { label: "documentOperationalState.badge.acknowledged", variant: "default" };
    case "snoozed": return { label: "documentOperationalState.badge.snoozed", variant: "warning" };
    case "dismissed": return { label: "documentOperationalState.badge.dismissed", variant: "muted" };
    case "manually_resolved": return { label: "documentOperationalState.badge.resolved", variant: "success" };
    case "reopened": return { label: "documentOperationalState.badge.reopened", variant: "warning" };
    default: return { label: "documentOperationalState.badge.open", variant: "default" };
  }
}
