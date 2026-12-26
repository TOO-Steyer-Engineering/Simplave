"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { AssignmentHistoryViewModel } from "@/lib/documents/document-assignment-mutation-view-model";

export type DocumentAssignmentHistoryPanelLabels = {
  title: string;
  noHistory: string;
  totalChanges: string;
  actions: Record<string, string>;
};

type Props = {
  vm: AssignmentHistoryViewModel;
  labels: DocumentAssignmentHistoryPanelLabels;
};

export function DocumentAssignmentHistoryPanel({ vm, labels }: Props) {
  const fmt = useRegionalFormatters();
  if (vm.totalChanges === 0) {
    return (
      <section className="rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold mb-2">{labels.title}</h3>
        <p className="text-xs text-muted-foreground">{labels.noHistory}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border bg-card p-4 space-y-2">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      <p className="text-xs text-muted-foreground">{labels.totalChanges.replace("{count}", String(vm.totalChanges))}</p>
      <ul className="space-y-1.5 max-h-48 overflow-y-auto">
        {vm.events.map((e) => (
          <li key={e.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs flex flex-col gap-0.5">
            <span className="font-medium">{labels.actions[e.actionCode] ?? e.actionCode}</span>
            <span className="text-muted-foreground">
              {e.previousAssignment ?? "—"} → {e.nextAssignment ?? "—"}
            </span>
            {e.comment && <span className="italic text-muted-foreground">{e.comment}</span>}
            <span className="text-[10px] text-muted-foreground">
              {e.actorLabel ?? "—"} · {fmt.dateTime(e.createdAt)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
