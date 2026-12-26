"use client";

import type { ResponsibilityViewModel } from "@/lib/documents/document-assignment-view-model";

type Props = {
  responsibilities: ResponsibilityViewModel[];
  labels: Record<string, string>;
};

export function DocumentQueueAssignmentCell({ responsibilities, labels }: Props) {
  if (responsibilities.length === 0) {
    return <span className="text-xs text-muted-foreground">–</span>;
  }

  const primary = responsibilities.find((r) => r.kind === "owner" || r.kind === "primary_actor");
  const display = primary ?? responsibilities[0];

  return (
    <span className="text-xs">
      {labels[display.kind] ?? display.kind}: {display.actorLabel}
    </span>
  );
}
