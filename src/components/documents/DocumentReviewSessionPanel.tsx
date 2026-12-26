"use client";

import type { ReviewSessionViewModel, ReviewDetailViewModel } from "@/lib/documents/document-analytics-view-model";

export type DocumentReviewSessionPanelLabels = {
  title: string;
  empty: string;
  findings: string;
  actions: string;
  criticalFindings: string;
  openActions: string;
  completedActions: string;
  overallHealth: string;
  healthLabels: Record<string, string>;
  statusLabels: Record<string, string>;
  severityLabels: Record<string, string>;
  categoryLabels: Record<string, string>;
  actionStatusLabels: Record<string, string>;
  addFinding: string;
  addAction: string;
  overdue: string;
};

type Props = {
  sessions: ReviewSessionViewModel[];
  detail: ReviewDetailViewModel | null;
  labels: DocumentReviewSessionPanelLabels;
  onSelectSession?: (sessionId: string) => void;
};

export function DocumentReviewSessionPanel({ sessions, detail, labels, onSelectSession }: Props) {
  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>

      {sessions.length === 0 ? (
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {sessions.map((s) => (
            <li key={s.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs cursor-pointer hover:bg-muted" onClick={() => onSelectSession?.(s.id)}>
              <div className="flex items-center justify-between">
                <span className="font-medium">{s.title}</span>
                <span className={`rounded px-1 py-0.5 text-[10px] ${
                  s.overallHealth === "critical" ? "ui-status ui-status--bad" :
                  s.overallHealth === "needs_attention" ? "ui-status ui-status--warn" :
                  "ui-status ui-status--ok"
                }`}>{labels.healthLabels[s.overallHealth] ?? s.overallHealth}</span>
              </div>
              <div className="text-muted-foreground">{s.periodLabel}</div>
              <div className="text-muted-foreground">{labels.findings}: {s.findingCount} · {labels.openActions}: {s.openActions}</div>
            </li>
          ))}
        </ul>
      )}

      {detail && (
        <div className="rounded-lg border border-[var(--shell-border-subtle)] p-3 space-y-2">
          <h4 className="text-xs font-semibold">{detail.session.title}</h4>
          {detail.findings.length > 0 && (
            <div>
              <h5 className="text-[10px] font-semibold text-muted-foreground mb-1">{labels.findings}</h5>
              <ul className="space-y-1">
                {detail.findings.map((f) => (
                  <li key={f.id} className="text-xs flex items-start gap-1.5">
                    <span className={`rounded px-1 py-0.5 text-[10px] font-medium ${
                      f.severity === "critical" || f.severity === "high" ? "ui-status ui-status--bad" : "bg-muted text-muted-foreground"
                    }`}>{labels.severityLabels[f.severity] ?? f.severity}</span>
                    <span>{f.description}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {detail.actions.length > 0 && (
            <div>
              <h5 className="text-[10px] font-semibold text-muted-foreground mb-1">{labels.actions}</h5>
              <ul className="space-y-1">
                {detail.actions.map((a) => (
                  <li key={a.id} className="text-xs flex items-center justify-between">
                    <span>{a.title} {a.owner ? `(${a.owner})` : ""}</span>
                    <div className="flex items-center gap-1">
                      {a.isOverdue && <span className="text-[10px] text-[var(--status-bad-fg)]">{labels.overdue}</span>}
                      <span className="text-[10px] text-muted-foreground">{labels.actionStatusLabels[a.status] ?? a.status}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
