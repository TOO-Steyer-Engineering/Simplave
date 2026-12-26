"use client";

import type { DocumentResolutionPlan } from "@/lib/documents/document-resolution-types";

export type DocumentResolutionPlaybookPanelLabels = {
  title: string;
  empty: string;
  columns: { playbook: string; priority: string; actions: string };
  priorityLabels: Record<string, string>;
  playbookLabels: Record<string, string>;
};

type Props = {
  plan: DocumentResolutionPlan | null;
  labels: DocumentResolutionPlaybookPanelLabels;
};

export function DocumentResolutionPlaybookPanel({ plan, labels }: Props) {
  if (!plan || plan.playbooks.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-4 space-y-2">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground text-xs">
            <th className="pb-1 pr-2">{labels.columns.playbook}</th>
            <th className="pb-1 pr-2">{labels.columns.priority}</th>
            <th className="pb-1">{labels.columns.actions}</th>
          </tr>
        </thead>
        <tbody>
          {plan.playbooks.map((pb) => (
            <tr key={pb.code} className="border-b last:border-0">
              <td className="py-1 pr-2 text-xs">{labels.playbookLabels[pb.code] ?? pb.titleKey}</td>
              <td className="py-1 pr-2 text-xs">
                <span className={pb.priority === "critical" ? "text-destructive font-semibold" : pb.priority === "high" ? "text-destructive" : "text-muted-foreground"}>
                  {labels.priorityLabels[pb.priority] ?? pb.priority}
                </span>
              </td>
              <td className="py-1 text-xs">{pb.actions.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
