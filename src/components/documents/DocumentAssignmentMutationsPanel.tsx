"use client";

import type { AssignmentMutationViewModel } from "@/lib/documents/document-assignment-mutation-view-model";

export type DocumentAssignmentMutationsPanelLabels = {
  title: string;
  role: string;
  actor: string;
  mode: string;
  roles: Record<string, string>;
  modes: Record<string, string>;
  actions: Record<string, string>;
  visibility: Record<string, string>;
  handoffPending: string;
};

type Props = {
  vm: AssignmentMutationViewModel;
  labels: DocumentAssignmentMutationsPanelLabels;
  onAction?: (action: string) => void;
};

export function DocumentAssignmentMutationsPanel({ vm, labels, onAction }: Props) {
  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>

      <table className="w-full text-xs">
        <thead>
          <tr className="border-b text-muted-foreground">
            <th className="text-left py-1">{labels.role}</th>
            <th className="text-left py-1">{labels.actor}</th>
            <th className="text-left py-1">{labels.mode}</th>
          </tr>
        </thead>
        <tbody>
          {vm.effectiveEntries.map((e) => (
            <tr key={e.role} className="border-b last:border-0">
              <td className="py-1">{labels.roles[e.role] ?? e.role}</td>
              <td className="py-1">{e.actor ?? <span className="text-muted-foreground">—</span>}</td>
              <td className="py-1">
                <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${e.isOverridden ? "ui-status ui-status--warn" : "bg-muted text-muted-foreground"}`}>
                  {labels.modes[e.mode] ?? e.mode}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {vm.handoffStatus === "pending" && (
        <div className="rounded bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] p-2 text-xs">
          {labels.handoffPending.replace("{from}", vm.handoffFromActor ?? "—").replace("{to}", vm.handoffToActor ?? "—")}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 pt-1">
        {vm.availableActions.map((a) => (
          <button key={a} onClick={() => onAction?.(a)} className="rounded-lg border px-2 py-1 text-[11px] hover:bg-muted transition-colors">
            {labels.actions[a] ?? a}
          </button>
        ))}
      </div>
    </section>
  );
}
