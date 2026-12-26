"use client";

import { mapOperationalSummaryToBadgeModel } from "@/lib/documents/document-operational-state-view-model";

type Props = { ackState: string; labels: Record<string, string> };

export function DocumentQueueOperationalStateCell({ ackState, labels }: Props) {
  const badge = mapOperationalSummaryToBadgeModel(ackState);
  const variantClass = badge.variant === "warning" ? "ui-status ui-status--warn"
    : badge.variant === "success" ? "ui-status ui-status--ok"
    : badge.variant === "muted" ? "bg-muted text-muted-foreground"
    : "bg-background text-foreground";

  return <span className={`px-2 py-0.5 rounded-[3px] text-xs ${variantClass}`}>{labels[ackState] ?? ackState}</span>;
}
