"use client";

import { Button } from "@/components/ui/button";
import type { DocumentTaskType } from "@/lib/ai/document-task-types";

export function AiTaskContinuationPrompt({
  label,
  disabled,
  onAccept,
  onDecline,
}: {
  nextTaskType: DocumentTaskType;
  parentTaskId: string;
  label: string;
  disabled?: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  return (
    <div className="mt-2 rounded-lg border border-dashed border-[var(--shell-border-subtle)] p-3 text-sm">
      <p className="mb-2 text-[var(--shell-text-secondary)]">{label}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={disabled} onClick={onAccept}>
          Ja, weiter
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={onDecline}>
          Nein, danke
        </Button>
      </div>
    </div>
  );
}
