"use client";

import { useState } from "react";
import { runPlaybookDraftValidation } from "@/app/(main)/dashboard/finance/_actions/document-operations-playbook-authoring";
import type { DraftFormViewModel } from "@/lib/documents/document-operations-playbook-authoring-view-model";
import type { ValidationPanelViewModel } from "@/lib/documents/document-operations-playbook-authoring-view-model";
import type { ReadinessBadgeViewModel } from "@/lib/documents/document-operations-playbook-authoring-view-model";
import { buttonClasses } from "@/components/ui/button-classes";

export type DocumentOperationsPlaybookAuthoringPanelLabels = {
  title: string;
  draftMetadata: string;
  scope: string;
  stepBuilder: string;
  validationSummary: string;
  publishReadiness: string;
  validate: string;
  empty: string;
  statusLabels: Record<string, string>;
};

type Props = {
  draft: DraftFormViewModel | null;
  validation: ValidationPanelViewModel | null;
  readiness: ReadinessBadgeViewModel | null;
  labels: DocumentOperationsPlaybookAuthoringPanelLabels;
  draftId?: string;
};

export function DocumentOperationsPlaybookAuthoringPanel({ draft, validation, readiness, labels, draftId }: Props) {
  const [validating, setValidating] = useState(false);

  const handleValidate = async () => {
    if (!draftId) return;
    setValidating(true);
    await runPlaybookDraftValidation(draftId);
    setValidating(false);
    window.location.reload();
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        {draftId && (
          <button
            type="button"
            onClick={handleValidate}
            disabled={validating}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            {labels.validate}
          </button>
        )}
      </div>
      {!draft ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3 space-y-3">
          <div>
            <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.draftMetadata}</h4>
            <div className="mt-1 text-xs">
              <span className="font-medium">{draft.name}</span>
              <span className="text-muted-foreground ml-2">({draft.code})</span>
              <span className={`ml-2 px-1.5 py-0.5 rounded ${draft.status === "validated" ? "bg-[var(--status-ok-bg)]" : "bg-[var(--status-warn-bg)]"}`}>
                {labels.statusLabels[draft.status] ?? draft.status}
              </span>
            </div>
          </div>
          <div className="text-xs">
            <span className="font-medium text-[var(--shell-text-secondary)]">{labels.stepBuilder}:</span> {draft.stepCount} steps
          </div>
          {validation && validation.issueCount > 0 && (
            <div>
              <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.validationSummary}</h4>
              <ul className="mt-1 space-y-1">
                {validation.findings.slice(0, 5).map((f, i) => (
                  <li key={i} className={`text-xs ${f.severity === "critical" ? "text-[var(--status-bad-fg)]" : "text-[var(--status-warn-fg)]"}`}>
                    {f.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {readiness && (
            <div className={`text-xs px-2 py-1 rounded ${readiness.status === "ready" ? "ui-status ui-status--ok" : "ui-status ui-status--warn"}`}>
              {labels.publishReadiness}: {readiness.message}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
