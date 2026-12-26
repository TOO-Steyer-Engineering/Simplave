"use client";

import type { DocumentTaskType } from "@/lib/ai/document-task-types";
import { DOCUMENT_TASK_TYPE_LABELS } from "@/lib/ai/document-task-types";

export function AiTaskBadge({
  taskType,
  progressLabel,
  status,
}: {
  taskType?: DocumentTaskType | string;
  progressLabel?: string;
  status?: string;
}) {
  if (!taskType && !progressLabel) return null;
  const label =
    progressLabel ??
    (taskType ? DOCUMENT_TASK_TYPE_LABELS[taskType as DocumentTaskType] ?? taskType : "");
  return (
    <div className="border-b border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-3 py-1.5 text-xs text-[var(--shell-text-secondary)]">
      <span className="font-medium text-[var(--shell-text-primary)]">Dokument-Task</span>
      {label ? <span className="mx-1.5">·</span> : null}
      {label ? <span>{label}</span> : null}
      {status === "confirming" ? (
        <span className="ml-2 rounded bg-[var(--status-warn)]/15 px-1.5 py-0.5 text-[var(--status-warn-fg)]">
          Bestätigung
        </span>
      ) : null}
    </div>
  );
}
