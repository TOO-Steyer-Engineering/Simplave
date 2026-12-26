"use client";

import type { ActionCenterViewModel } from "@/lib/documents/document-operations-workspace-view-model";

export type DocumentOperationsActionCenterLabels = {
  title: string;
  empty: string;
  blocked: string;
  available: string;
};

type Props = {
  actionCenter: ActionCenterViewModel;
  labels: DocumentOperationsActionCenterLabels;
};

export function DocumentOperationsActionCenter({ actionCenter, labels }: Props) {
  if (actionCenter.nextActions.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--shell-border-subtle)] p-3">
        <h4 className="text-xs font-semibold mb-1">{labels.title}</h4>
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] p-3 space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold">{labels.title}</h4>
        <span className="text-[10px] text-muted-foreground">
          {labels.available}: {actionCenter.availableCount} · {labels.blocked}: {actionCenter.blockedCount}
        </span>
      </div>
      <ul className="space-y-1">
        {actionCenter.nextActions.map((a) => (
          <li
            key={a.id}
            className={`rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs flex items-center justify-between ${
              a.availabilityBadge === "blocked" ? "bg-[var(--status-warn-bg)] border-[var(--status-warn-border)]" : ""
            }`}
          >
            <span>{a.labelKey}</span>
            {a.availabilityBadge === "blocked" && a.blockedReasonKey && (
              <span className="text-[var(--status-warn-fg)] text-[10px] ml-1">{a.blockedReasonKey}</span>
            )}
            {a.availabilityBadge === "available" && (
              <span className="text-[var(--status-ok-fg)] text-[10px]">●</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
