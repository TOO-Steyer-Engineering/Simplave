"use client";

import { acknowledgeOperationControlFinding, dismissOperationControlFinding } from "@/app/(main)/dashboard/finance/_actions/document-operations-controls";
import type { FindingRowViewModel } from "@/lib/documents/document-operations-controls-view-model";
import { buttonClasses } from "@/components/ui/button-classes";

export type OperationControlFindingsPanelLabels = {
  title: string;
  status: string;
  severity: string;
  remediation: string;
  acknowledge: string;
  dismiss: string;
  empty: string;
};

type Props = {
  findings: FindingRowViewModel[];
  labels: OperationControlFindingsPanelLabels;
};

export function OperationControlFindingsPanel({ findings, labels }: Props) {
  const handleAcknowledge = async (id: string) => {
    await acknowledgeOperationControlFinding(id);
    window.location.reload();
  };

  const handleDismiss = async (id: string) => {
    await dismissOperationControlFinding(id);
    window.location.reload();
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {findings.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-64 overflow-y-auto">
          {findings.map((f) => (
            <li key={f.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium">{f.findingType}</span>
                  <span className={`ml-2 px-1.5 py-0.5 rounded ${f.severity === "critical" ? "bg-[var(--status-bad-bg)]" : f.severity === "warning" ? "bg-[var(--status-warn-bg)]" : "bg-[var(--color-neutral-100)]"}`}>{f.severity}</span>
                  <span className="ml-2 text-muted-foreground">{f.findingStatus}</span>
                </div>
                <div className="flex gap-1">
                  {f.findingStatus === "open" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleAcknowledge(f.id)}
                        className={buttonClasses({ variant: "secondary", size: "sm" })}
                      >
                        {labels.acknowledge}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDismiss(f.id)}
                        className={buttonClasses({ variant: "secondary", size: "sm" })}
                      >
                        {labels.dismiss}
                      </button>
                    </>
                  )}
                </div>
              </div>
              {f.remediationHint && (
                <div className="mt-1 text-muted-foreground italic">{labels.remediation}: {f.remediationHint}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
