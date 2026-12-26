"use client";

import type { PlaybookExecutionViewModel } from "@/lib/documents/document-playbook-view-model";
import type { PlaybookProgressSummary } from "@/lib/documents/document-playbook-types";

export type DocumentPlaybookPanelLabels = {
  title: string;
  empty: string;
  progress: string;
  currentStep: string;
  blocked: string;
  overdue: string;
  launch: string;
  cancel: string;
  finish: string;
  stepStatuses: Record<string, string>;
  actionTypes: Record<string, string>;
  executionStatuses: Record<string, string>;
};

type Props = {
  executions: PlaybookExecutionViewModel[];
  eligibleCount: number;
  labels: DocumentPlaybookPanelLabels;
  onLaunch?: () => void;
  onCancel?: (executionId: string) => void;
  onFinish?: (executionId: string) => void;
};

export function DocumentPlaybookPanel({ executions, eligibleCount, labels, onLaunch, onCancel, onFinish }: Props) {
  if (executions.length === 0 && eligibleCount === 0) {
    return (
      <section className="rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold mb-2">{labels.title}</h3>
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        {eligibleCount > 0 && (
          <button onClick={() => onLaunch?.()} className="px-2 py-1 text-[11px] rounded-lg border hover:bg-muted transition-colors">
            {labels.launch} ({eligibleCount})
          </button>
        )}
      </div>

      {executions.map((exec) => (
        <div key={exec.executionId} className="rounded-lg border border-[var(--shell-border-subtle)] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium">{exec.playbookTitle}</span>
            <span className={`text-[10px] rounded px-1.5 py-0.5 font-medium ${
              exec.executionStatus === "completed" ? "ui-status ui-status--ok" :
              exec.executionStatus === "cancelled" ? "bg-muted text-muted-foreground" :
              exec.progress.isOverdue ? "ui-status ui-status--bad" :
              "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-[var(--theme-badge-soft-text)]"
            }`}>
              {labels.executionStatuses[exec.executionStatus] ?? exec.executionStatus}
            </span>
          </div>

          <div className="w-full bg-muted rounded-full h-1.5">
            <div className="bg-primary h-1.5 rounded-full transition-all" style={{ width: `${exec.progress.percentComplete}%` }} />
          </div>
          <span className="text-[10px] text-muted-foreground">{labels.progress}: {exec.progress.percentComplete}%</span>

          {exec.progress.blockedReason && <p className="text-[10px] text-[var(--status-warn-fg)]">{labels.blocked}</p>}
          {exec.progress.isOverdue && <p className="text-[10px] text-[var(--status-bad-fg)]">{labels.overdue}</p>}

          <ul className="space-y-1">
            {exec.steps.map((s) => (
              <li key={s.id} className="flex items-center gap-2 text-[11px]">
                <span className={`w-1.5 h-1.5 rounded-full ${
                  s.stepStatus === "completed" ? "bg-[var(--status-ok)]" :
                  s.stepStatus === "in_progress" ? "bg-company-primary" :
                  s.stepStatus === "skipped" ? "bg-muted-foreground" :
                  s.stepStatus === "blocked" ? "bg-[var(--status-warn)]" : "bg-muted-foreground/30"
                }`} />
                <span>{s.title}</span>
                <span className="text-muted-foreground ml-auto">{labels.stepStatuses[s.stepStatus] ?? s.stepStatus}</span>
              </li>
            ))}
          </ul>

          {exec.executionStatus === "active" && (
            <div className="flex gap-1.5 pt-1">
              <button onClick={() => onCancel?.(exec.executionId)} className="px-2 py-0.5 text-[10px] rounded-lg border hover:bg-muted">{labels.cancel}</button>
              <button onClick={() => onFinish?.(exec.executionId)} className="px-2 py-0.5 text-[10px] rounded-lg border hover:bg-muted">{labels.finish}</button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
