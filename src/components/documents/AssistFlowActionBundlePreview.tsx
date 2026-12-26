"use client";

import type { AssistBundlePreviewViewModel } from "@/lib/documents/document-operations-assist-view-model";

export type AssistFlowActionBundlePreviewLabels = {
  title: string;
  actions: string;
  blocked: string;
};

type Props = {
  preview: AssistBundlePreviewViewModel;
  labels: AssistFlowActionBundlePreviewLabels;
};

export function AssistFlowActionBundlePreview({ preview, labels }: Props) {
  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] p-3 text-xs">
      <h4 className="font-medium mb-2">{labels.title}</h4>
      {preview.blockedReason ? (
        <p className="text-[var(--status-warn-fg)]">{labels.blocked}</p>
      ) : (
        <ul className="space-y-1">
          {preview.actions.map((a, i) => (
            <li key={i} className="text-muted-foreground">
              {labels.actions}: {a.actionType}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
