"use client";

import { mapSlaBreachesToBadgeModel } from "@/lib/documents/document-sla-view-model";
import type { SlaBreachState } from "@/lib/documents/document-sla-types";

type Props = { breachState: SlaBreachState; labels: Record<string, string> };

export function DocumentQueueSlaCell({ breachState, labels }: Props) {
  const badge = mapSlaBreachesToBadgeModel(breachState);
  const variantClass = badge.variant === "destructive" ? "bg-destructive/10 text-destructive"
    : badge.variant === "warning" ? "ui-status ui-status--warn"
    : badge.variant === "success" ? "ui-status ui-status--ok"
    : "bg-muted text-muted-foreground";

  return <span className={`px-2 py-0.5 rounded-[3px] text-xs ${variantClass}`}>{labels[breachState] ?? breachState}</span>;
}
