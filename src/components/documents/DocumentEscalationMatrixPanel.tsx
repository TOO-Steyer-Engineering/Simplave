"use client";

import type { EscalationPanelViewModel, MajorIncidentViewModel } from "@/lib/documents/document-escalation-view-model";

export type DocumentEscalationMatrixPanelLabels = {
  title: string;
  empty: string;
  escalationSources: Record<string, string>;
  escalationStatuses: Record<string, string>;
  level: string;
  reason: string;
  actions: { acknowledge: string; resolve: string; dismiss: string; escalate: string };
  majorIncident: { title: string; open: string; close: string; severity: string; participants: string; coordinationNote: string };
  incidentStatuses: Record<string, string>;
};

type Props = {
  escalation: EscalationPanelViewModel;
  majorIncident: MajorIncidentViewModel;
  labels: DocumentEscalationMatrixPanelLabels;
  onEscalate?: () => void;
  onAcknowledge?: (id: string) => void;
  onResolve?: (id: string) => void;
};

export function DocumentEscalationMatrixPanel({ escalation, majorIncident, labels, onEscalate, onAcknowledge, onResolve }: Props) {
  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <span className={`text-[10px] rounded px-1.5 py-0.5 font-medium ${
          escalation.badge.severity === "error" ? "ui-status ui-status--bad" :
          escalation.badge.severity === "warn" ? "ui-status ui-status--warn" :
          "bg-muted text-muted-foreground"
        }`}>
          {escalation.badge.label}
        </span>
      </div>

      {majorIncident.isActive && (
        <div className="rounded bg-[var(--status-bad-bg)] border border-[var(--status-bad-border)] p-3 text-xs space-y-1">
          <div className="font-semibold text-[var(--status-bad-fg)]">{labels.majorIncident.title}: {majorIncident.title}</div>
          <div className="text-muted-foreground">{labels.majorIncident.severity}: {majorIncident.severity} · {labels.majorIncident.participants}: {majorIncident.participantCount}</div>
          {majorIncident.coordinationNote && <p className="italic">{majorIncident.coordinationNote}</p>}
        </div>
      )}

      {escalation.escalations.length === 0 ? (
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      ) : (
        <ul className="space-y-1.5 max-h-48 overflow-y-auto">
          {escalation.escalations.map((e) => (
            <li key={e.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs flex items-center justify-between">
              <div className="space-y-0.5">
                <div>{labels.escalationSources[e.source] ?? e.source} · {labels.level} {e.level}</div>
                <div className="text-muted-foreground">{e.reason ?? "—"}</div>
              </div>
              <div className="flex items-center gap-1">
                <span className={`rounded px-1 py-0.5 text-[10px] ${e.status === "open" ? "ui-status ui-status--warn" : "bg-muted text-muted-foreground"}`}>
                  {labels.escalationStatuses[e.status] ?? e.status}
                </span>
                {e.status === "open" && (
                  <>
                    <button onClick={() => onAcknowledge?.(e.id)} className="text-[10px] text-[var(--theme-link)] hover:underline">{labels.actions.acknowledge}</button>
                    <button onClick={() => onResolve?.(e.id)} className="text-[10px] text-[var(--theme-link)] hover:underline">{labels.actions.resolve}</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <button onClick={() => onEscalate?.()} className="px-2 py-1 text-[11px] rounded-lg border hover:bg-muted transition-colors">
        {labels.actions.escalate}
      </button>
    </section>
  );
}
