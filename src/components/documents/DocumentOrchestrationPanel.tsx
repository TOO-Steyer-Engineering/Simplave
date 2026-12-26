"use client";

import type { OrchestrationActionPlan, OrchestrationRunSummary } from "@/lib/documents/document-orchestration-types";
import type { OrchestrationPolicyListItemViewModel, OrchestrationRunDetailViewModel } from "@/lib/documents/document-orchestration-view-model";

export type DocumentOrchestrationPanelLabels = {
  title: string;
  empty: string;
  matchedPolicies: string;
  blockedReasons: string;
  apply: string;
  retry: string;
  runHistory: string;
  triggerLabels: Record<string, string>;
  actionLabels: Record<string, string>;
  runStatusLabels: Record<string, string>;
  actionStatusLabels: Record<string, string>;
};

type Props = {
  matchedPlans: OrchestrationActionPlan[];
  runSummary: OrchestrationRunSummary;
  runHistory: OrchestrationRunDetailViewModel[];
  policyList: OrchestrationPolicyListItemViewModel[];
  labels: DocumentOrchestrationPanelLabels;
  onApply?: (plan: OrchestrationActionPlan) => void;
  onRetry?: (runId: string) => void;
};

export function DocumentOrchestrationPanel({ matchedPlans, runSummary, runHistory, policyList, labels, onApply, onRetry }: Props) {
  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>

      {matchedPlans.length === 0 && runHistory.length === 0 ? (
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      ) : (
        <>
          {matchedPlans.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold mb-1">{labels.matchedPolicies}</h4>
              <ul className="space-y-1.5">
                {matchedPlans.map((p) => (
                  <li key={p.policyId} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs flex items-center justify-between">
                    <div>
                      <span className="font-medium">{p.policyCode}</span>
                      <span className="text-muted-foreground ml-1">({p.actions.length} actions)</span>
                      {p.blockedReason && <p className="text-[var(--status-warn-fg)] text-[10px] mt-0.5">{labels.blockedReasons}: {p.blockedReason}</p>}
                    </div>
                    <button onClick={() => onApply?.(p)} className="px-2 py-0.5 text-[10px] rounded-lg border hover:bg-muted">{labels.apply}</button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {runHistory.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold mb-1">{labels.runHistory}</h4>
              <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                {runHistory.map((r) => (
                  <li key={r.runId} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs flex items-center justify-between">
                    <div>
                      <span className="font-medium">{r.policyName}</span>
                      <span className={`ml-1 rounded px-1 py-0.5 text-[10px] ${
                        r.runStatus === "applied" ? "ui-status ui-status--ok" :
                        r.runStatus === "blocked" ? "ui-status ui-status--warn" :
                        r.runStatus === "error" ? "ui-status ui-status--bad" : "bg-muted text-muted-foreground"
                      }`}>{labels.runStatusLabels[r.runStatus] ?? r.runStatus}</span>
                      {r.blockedReason && <p className="text-[10px] text-muted-foreground mt-0.5">{r.blockedReason}</p>}
                    </div>
                    {r.runStatus === "blocked" && <button onClick={() => onRetry?.(r.runId)} className="px-2 py-0.5 text-[10px] rounded-lg border hover:bg-muted">{labels.retry}</button>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="text-[10px] text-muted-foreground">
            Matched: {runSummary.matchedCount} · Applied: {runSummary.appliedCount} · Blocked: {runSummary.blockedCount}
          </div>
        </>
      )}
    </section>
  );
}
