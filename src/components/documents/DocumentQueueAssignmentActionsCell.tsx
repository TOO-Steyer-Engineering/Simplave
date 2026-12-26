"use client";

import type { EffectiveAssignmentSummary } from "@/lib/documents/document-assignment-merge";
import { resolveEffectiveQueueAssignmentCell, resolveAssignmentVisibilityState } from "@/lib/documents/document-assignment-merge";

type Props = {
  summary: EffectiveAssignmentSummary;
  labels: { normal: string; overridden: string; handoff_pending: string };
};

export function DocumentQueueAssignmentActionsCell({ summary, labels }: Props) {
  const cell = resolveEffectiveQueueAssignmentCell(summary);
  const visibility = resolveAssignmentVisibilityState(summary);

  const badgeColors: Record<string, string> = {
    normal: "bg-muted text-muted-foreground",
    overridden: "ui-status ui-status--warn",
    handoff_pending: "ui-status ui-status--warn",
  };

  return (
    <div className="flex items-center gap-1.5 text-xs">
      <span>{cell.primaryActor ?? "—"}</span>
      {cell.hasOverride && (
        <span className={`inline-flex items-center rounded px-1 py-0.5 text-[10px] font-medium ${badgeColors[visibility]}`}>
          {labels[visibility] ?? visibility}
        </span>
      )}
    </div>
  );
}
