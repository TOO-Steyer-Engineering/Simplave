"use client";

import { useState } from "react";
import { runPlaybookDraftSimulation } from "@/app/(main)/dashboard/finance/_actions/document-operations-playbook-authoring";
import type { SimulationTraceViewModel } from "@/lib/documents/document-operations-playbook-authoring-view-model";
import { buttonClasses } from "@/components/ui/button-classes";

export type PlaybookSimulationPanelLabels = {
  title: string;
  simulationTrace: string;
  branchDecisions: string;
  evidenceRequirements: string;
  eligibilityPreview: string;
  runSimulation: string;
  empty: string;
};

type Props = {
  trace: SimulationTraceViewModel[];
  summary: { totalSteps: number; eligibleCount: number; skippedCount: number } | null;
  eligibility: { eligible: boolean; reason?: string } | null;
  labels: PlaybookSimulationPanelLabels;
  draftId?: string;
};

export function PlaybookSimulationPanel({ trace, summary, eligibility, labels, draftId }: Props) {
  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    if (!draftId) return;
    setRunning(true);
    await runPlaybookDraftSimulation(draftId, { mode: "sample", contextPayload: {} });
    setRunning(false);
    window.location.reload();
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        {draftId && (
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            {labels.runSimulation}
          </button>
        )}
      </div>
      {trace.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3 space-y-3">
          <div>
            <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.simulationTrace}</h4>
            <ul className="mt-1 space-y-1">
              {trace.map((t, i) => (
                <li key={i} className="flex items-center gap-2 text-xs">
                  <span className="font-medium">Step {t.stepOrder}</span>
                  <span>{t.actionType}</span>
                  <span className={`px-1.5 py-0.5 rounded ${t.outcome === "eligible" ? "bg-[var(--status-ok-bg)]" : "bg-[var(--color-neutral-100)]"}`}>{t.outcome}</span>
                </li>
              ))}
            </ul>
          </div>
          {summary && (
            <div className="text-xs text-muted-foreground">
              {summary.eligibleCount} eligible, {summary.skippedCount} skipped of {summary.totalSteps} steps
            </div>
          )}
          {eligibility && (
            <div className={`text-xs ${eligibility.eligible ? "text-[var(--status-ok-fg)]" : "text-[var(--status-warn-fg)]"}`}>
              {labels.eligibilityPreview}: {eligibility.eligible ? "Eligible" : eligibility.reason ?? "Not eligible"}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
