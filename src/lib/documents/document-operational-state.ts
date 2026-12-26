/**
 * P42o: Persistence adapters and state resolver for operational state.
 */

import type { DocumentOperationalState, DocumentOperationalStateMutationInput, OperationalStateStatus, OperationalVisibilityMode, DocumentOperationalStateSummary, DocumentOperationalStateBuildContext } from "./document-operational-state-types";
import type { DocumentWorkItem } from "./document-work-queue-types";

export function resolveNextState(currentState: OperationalStateStatus, actionCode: string): OperationalStateStatus {
  switch (actionCode) {
    case "acknowledge": return "acknowledged";
    case "snooze": return "snoozed";
    case "dismiss": return "dismissed";
    case "resolve_manually": return "manually_resolved";
    case "reopen": return "reopened";
    default: return currentState;
  }
}

export function isTransitionLegal(currentState: OperationalStateStatus, actionCode: string): boolean {
  const LEGAL: Record<string, OperationalStateStatus[]> = {
    acknowledge: ["none", "reopened"],
    snooze: ["none", "acknowledged", "reopened"],
    dismiss: ["none", "acknowledged", "snoozed", "reopened"],
    resolve_manually: ["none", "acknowledged", "snoozed", "reopened"],
    reopen: ["dismissed", "manually_resolved"],
    add_note: ["none", "acknowledged", "snoozed", "dismissed", "manually_resolved", "reopened"],
  };
  return (LEGAL[actionCode] ?? []).includes(currentState);
}

export function buildOperationalStateMutation(input: DocumentOperationalStateMutationInput): Partial<DocumentOperationalState> {
  const now = new Date().toISOString();
  const base: Partial<DocumentOperationalState> = { lastChangedBy: input.actorId, lastChangedAt: now, operatorNote: input.comment ?? undefined };

  switch (input.actionCode) {
    case "acknowledge": return { ...base, ackState: "acknowledged" };
    case "snooze": return { ...base, ackState: "snoozed", snoozeUntil: input.snoozeUntil };
    case "dismiss": return { ...base, ackState: "dismissed", dismissedAt: now, dismissedReasonCode: input.dismissalReasonCode };
    case "resolve_manually": return { ...base, ackState: "manually_resolved", manuallyResolvedAt: now };
    case "reopen": return { ...base, ackState: "reopened", reopenedAt: now, dismissedAt: null, manuallyResolvedAt: null };
    case "add_note": return { ...base };
    default: return base;
  }
}

export function mergeComputedAndPersistedOperationalState(workItem: DocumentWorkItem, persistedState: DocumentOperationalState | null): DocumentWorkItem & { operationalState: DocumentOperationalState | null; operationalVisibility: OperationalVisibilityMode } {
  const visibility = resolveOperationalVisibility(persistedState);
  return { ...workItem, operationalState: persistedState, operationalVisibility: visibility };
}

export function resolveOperationalVisibility(state: DocumentOperationalState | null): OperationalVisibilityMode {
  if (!state) return "visible";
  switch (state.ackState) {
    case "snoozed": {
      if (state.snoozeUntil && new Date(state.snoozeUntil) > new Date()) return "snoozed_hidden";
      return "visible";
    }
    case "dismissed": return "dismissed_hidden";
    case "manually_resolved": return "resolved_hidden";
    default: return "visible";
  }
}

export function summarizeDocumentOperationalState(state: DocumentOperationalState | null): { isAcknowledged: boolean; isSnoozed: boolean; isDismissed: boolean; isManuallyResolved: boolean; isReopened: boolean } {
  if (!state) return { isAcknowledged: false, isSnoozed: false, isDismissed: false, isManuallyResolved: false, isReopened: false };
  return { isAcknowledged: state.ackState === "acknowledged", isSnoozed: state.ackState === "snoozed", isDismissed: state.ackState === "dismissed", isManuallyResolved: state.ackState === "manually_resolved", isReopened: state.ackState === "reopened" };
}
