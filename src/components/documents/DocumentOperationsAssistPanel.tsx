"use client";

import { Button } from "@/components/ui/button";
import { useState, useTransition } from "react";
import { applyAssistFlow } from "@/app/(main)/dashboard/finance/_actions/document-operations-assist";
import type { AssistFlowCardViewModel } from "@/lib/documents/document-operations-assist-view-model";

export type DocumentOperationsAssistPanelLabels = {
  title: string;
  empty: string;
  apply: string;
  blocked: string;
  preview: string;
};

type Props = {
  flows: AssistFlowCardViewModel[];
  documentId: string;
  labels: DocumentOperationsAssistPanelLabels;
  onApplied?: (templateId: string) => void;
};

export function DocumentOperationsAssistPanel({ flows, documentId, labels, onApplied }: Props) {
  const [, startTransition] = useTransition();

  const handleApply = (templateId: string) => {
    startTransition(async () => {
      const res = await applyAssistFlow(templateId, documentId, "workspace");
      if (res.success) onApplied?.(templateId);
    });
  };

  return (
    <section className="rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--status-ok-fg)]">{labels.title}</h3>
      {flows.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="space-y-2 mt-2">
          {flows.map((f) => (
            <li key={f.templateId} className="rounded-lg border border-[var(--status-ok-border)] p-2 text-xs bg-white">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-medium">{f.templateName}</span>
                  <span className="text-muted-foreground ml-1">({f.actionCount} {labels.preview})</span>
                </div>
                {f.canApply ? (
                  <Button
                    type="button"
                    variant="success"
                    size="sm"
                    onClick={() => handleApply(f.templateId)}
                  >
                    {labels.apply}
                  </Button>
                ) : f.blockedReason && (
                  <span className="text-[var(--status-warn-fg)] text-[10px]">{labels.blocked}</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
