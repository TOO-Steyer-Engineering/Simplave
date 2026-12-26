"use client";

import type { WorkspacePanelViewModel } from "@/lib/documents/document-operations-workspace-view-model";
import { DocumentOperationsActionCenter } from "./DocumentOperationsActionCenter";
import { DocumentOperationsAttentionRail } from "./DocumentOperationsAttentionRail";

export type DocumentOperationsWorkspacePanelLabels = {
  title: string;
  sections: Record<string, string>;
  attentionLabels: {
    slaRisk: string;
    slaBreach: string;
    unassigned: string;
    criticalEscalation: string;
    pendingApproval: string;
    activeIncident: string;
    overdueReview: string;
    integrityWarning: string;
  };
  actionCenterTitle: string;
  empty: string;
  blocked: string;
  available: string;
};

type Props = {
  viewModel: WorkspacePanelViewModel;
  labels: DocumentOperationsWorkspacePanelLabels;
  children?: React.ReactNode;
};

export function DocumentOperationsWorkspacePanel({ viewModel, labels, children }: Props) {
  return (
    <section className="rounded-lg border bg-card p-4 space-y-4">
      <h3 className="text-sm font-semibold">{labels.title}</h3>

      <DocumentOperationsAttentionRail
        attention={viewModel.attentionRail}
        labels={labels.attentionLabels}
      />

      <DocumentOperationsActionCenter
        actionCenter={viewModel.actionCenter}
        labels={{
          title: labels.actionCenterTitle,
          empty: labels.empty,
          blocked: labels.blocked,
          available: labels.available,
        }}
      />

      {viewModel.sections.length > 0 && (
        <div className="text-xs text-muted-foreground">
          {viewModel.sections.filter((s) => s.visible).map((s) => (
            <span key={s.id} className="mr-2">
              {labels.sections?.[s.id] ?? s.titleKey}
              {s.pinned && " 📌"}
            </span>
          ))}
        </div>
      )}

      {children}
    </section>
  );
}
