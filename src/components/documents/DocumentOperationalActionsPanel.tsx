"use client";

import type { OperationalStateViewModel } from "@/lib/documents/document-operational-state-view-model";

export type DocumentOperationalActionsPanelLabels = {
  title: string;
  acknowledge: string;
  snooze: string;
  dismiss: string;
  resolve: string;
  reopen: string;
  addNote: string;
  notePlaceholder: string;
};

type Props = {
  state: OperationalStateViewModel;
  labels: DocumentOperationalActionsPanelLabels;
  onAction?: (action: string) => void;
};

export function DocumentOperationalActionsPanel({ state, labels, onAction }: Props) {
  const canAck = state.ackState === "none" || state.ackState === "reopened";
  const canSnooze = ["none", "acknowledged", "reopened"].includes(state.ackState);
  const canDismiss = !["dismissed", "manually_resolved"].includes(state.ackState);
  const canResolve = !["dismissed", "manually_resolved"].includes(state.ackState);
  const canReopen = state.ackState === "dismissed" || state.ackState === "manually_resolved";

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      <div className="flex flex-wrap gap-2">
        {canAck && <button onClick={() => onAction?.("acknowledge")} className="px-3 py-1 text-xs rounded-lg border bg-background hover:bg-muted">{labels.acknowledge}</button>}
        {canSnooze && <button onClick={() => onAction?.("snooze")} className="px-3 py-1 text-xs rounded-lg border bg-background hover:bg-muted">{labels.snooze}</button>}
        {canDismiss && <button onClick={() => onAction?.("dismiss")} className="px-3 py-1 text-xs rounded-lg border bg-background hover:bg-muted">{labels.dismiss}</button>}
        {canResolve && <button onClick={() => onAction?.("resolve_manually")} className="px-3 py-1 text-xs rounded-lg border bg-background hover:bg-muted">{labels.resolve}</button>}
        {canReopen && <button onClick={() => onAction?.("reopen")} className="px-3 py-1 text-xs rounded-lg border bg-background hover:bg-muted">{labels.reopen}</button>}
      </div>
    </div>
  );
}
