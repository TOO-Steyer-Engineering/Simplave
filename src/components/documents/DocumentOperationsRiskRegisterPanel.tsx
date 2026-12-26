"use client";

import type { RiskRegisterRowViewModel } from "@/lib/documents/document-operations-risk-view-model";
import type { ExceptionRegisterRowViewModel } from "@/lib/documents/document-operations-risk-view-model";
import type { RemediationProgressCardViewModel } from "@/lib/documents/document-operations-risk-view-model";

export type DocumentOperationsRiskRegisterPanelLabels = {
  title: string;
  risks: string;
  exceptions: string;
  linkedContext: string;
  remediationPrograms: string;
  empty: string;
  severityLabels: Record<string, string>;
};

type Props = {
  risks: RiskRegisterRowViewModel[];
  exceptions: ExceptionRegisterRowViewModel[];
  remediationCards: RemediationProgressCardViewModel[];
  labels: DocumentOperationsRiskRegisterPanelLabels;
};

export function DocumentOperationsRiskRegisterPanel({ risks, exceptions, remediationCards, labels }: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      <div className="mt-3 space-y-3">
        <div>
          <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.risks}</h4>
          {risks.length === 0 ? (
            <p className="text-xs text-muted-foreground mt-1">{labels.empty}</p>
          ) : (
            <ul className="mt-1 space-y-1 max-h-24 overflow-y-auto">
              {risks.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-center gap-2 text-xs">
                  <span className="font-medium">{r.riskCode}</span>
                  <span>{r.title}</span>
                  <span className={`px-1.5 py-0.5 rounded ${r.severity === "critical" ? "bg-[var(--status-bad-bg)]" : "bg-[var(--status-warn-bg)]"}`}>{r.severity}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.exceptions}</h4>
          {exceptions.length === 0 ? (
            <p className="text-xs text-muted-foreground mt-1">{labels.empty}</p>
          ) : (
            <ul className="mt-1 space-y-1 max-h-24 overflow-y-auto">
              {exceptions.slice(0, 5).map((e) => (
                <li key={e.id} className="flex items-center gap-2 text-xs">
                  <span className="font-medium">{e.exceptionCode}</span>
                  <span>{e.title}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--color-neutral-100)]">{e.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {remediationCards.length > 0 && (
          <div>
            <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.remediationPrograms}</h4>
            <ul className="mt-1 space-y-1">
              {remediationCards.slice(0, 3).map((c) => (
                <li key={c.programId} className="text-xs">
                  <span className="font-medium">{c.programCode}</span> · {c.doneCount}/{c.itemCount} ({c.progressPercent}%)
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
