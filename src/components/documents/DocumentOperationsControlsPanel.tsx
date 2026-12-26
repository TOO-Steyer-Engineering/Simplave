"use client";

import { useState } from "react";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { runOperationControlSurveillance } from "@/app/(main)/dashboard/finance/_actions/document-operations-controls";
import type { SurveillanceCardViewModel } from "@/lib/documents/document-operations-controls-view-model";
import type { FindingRowViewModel } from "@/lib/documents/document-operations-controls-view-model";
import { buttonClasses } from "@/components/ui/button-classes";

export type DocumentOperationsControlsPanelLabels = {
  title: string;
  surveillanceSummary: string;
  topFindings: string;
  driftClasses: string;
  remediationHints: string;
  runSurveillance: string;
  empty: string;
};

type Props = {
  surveillanceCards: SurveillanceCardViewModel[];
  findings: FindingRowViewModel[];
  labels: DocumentOperationsControlsPanelLabels;
  profileId?: string;
};

export function DocumentOperationsControlsPanel({ surveillanceCards, findings, labels, profileId }: Props) {
  const fmt = useRegionalFormatters();
  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    if (!profileId) return;
    setRunning(true);
    await runOperationControlSurveillance(profileId);
    setRunning(false);
    window.location.reload();
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        {profileId && (
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            {labels.runSurveillance}
          </button>
        )}
      </div>
      <div className="mt-3 space-y-3">
        <div>
          <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.surveillanceSummary}</h4>
          {surveillanceCards.length === 0 ? (
            <p className="text-xs text-muted-foreground mt-1">{labels.empty}</p>
          ) : (
            <ul className="mt-1 space-y-1">
              {surveillanceCards.slice(0, 5).map((c) => (
                <li key={c.runId} className="text-xs">
                  Run {fmt.dateTime(c.executedAt)} · {c.issueCount} issues
                </li>
              ))}
            </ul>
          )}
        </div>
        {findings.length > 0 && (
          <div>
            <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.topFindings}</h4>
            <ul className="mt-1 space-y-1 max-h-32 overflow-y-auto">
              {findings.slice(0, 10).map((f) => (
                <li key={f.id} className="flex items-center gap-2 rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
                  <span className={`px-1.5 py-0.5 rounded ${f.severity === "critical" ? "bg-[var(--status-bad-bg)]" : f.severity === "warning" ? "bg-[var(--status-warn-bg)]" : "bg-[var(--color-neutral-100)]"}`}>{f.severity}</span>
                  <span>{f.findingType}</span>
                  {f.remediationHint && <span className="text-muted-foreground italic">{f.remediationHint}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
