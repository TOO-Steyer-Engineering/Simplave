"use client";

import type { AttentionRailViewModel } from "@/lib/documents/document-operations-workspace-view-model";

export type DocumentOperationsAttentionRailLabels = {
  slaRisk: string;
  slaBreach: string;
  unassigned: string;
  criticalEscalation: string;
  pendingApproval: string;
  activeIncident: string;
  overdueReview: string;
  integrityWarning: string;
};

type Props = {
  attention: AttentionRailViewModel;
  labels: DocumentOperationsAttentionRailLabels;
};

export function DocumentOperationsAttentionRail({ attention, labels }: Props) {
  const items: { label: string; count: number; severity: "critical" | "warning" | "info" }[] = [];

  if (attention.slaBreachCount > 0) items.push({ label: labels.slaBreach, count: attention.slaBreachCount, severity: "critical" });
  if (attention.slaRiskCount > 0) items.push({ label: labels.slaRisk, count: attention.slaRiskCount, severity: "warning" });
  if (attention.unassignedCount > 0) items.push({ label: labels.unassigned, count: attention.unassignedCount, severity: "warning" });
  if (attention.criticalEscalationCount > 0) items.push({ label: labels.criticalEscalation, count: attention.criticalEscalationCount, severity: "critical" });
  if (attention.pendingApprovalCount > 0) items.push({ label: labels.pendingApproval, count: attention.pendingApprovalCount, severity: "warning" });
  if (attention.activeIncidentCount > 0) items.push({ label: labels.activeIncident, count: attention.activeIncidentCount, severity: "critical" });
  if (attention.overdueReviewActionCount > 0) items.push({ label: labels.overdueReview, count: attention.overdueReviewActionCount, severity: "warning" });
  if (attention.integrityWarningCount > 0) items.push({ label: labels.integrityWarning, count: attention.integrityWarningCount, severity: "critical" });

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] p-2 text-xs text-[var(--status-ok-fg)]">
        No attention items
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg border border-[var(--shell-border-subtle)] p-2 ${
        attention.hasCritical ? "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]" : "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]"
      }`}
    >
      <div className="text-xs font-semibold mb-1">Attention</div>
      <ul className="space-y-0.5">
        {items.map((i) => (
          <li key={i.label} className="flex items-center justify-between text-xs">
            <span>{i.label}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                i.severity === "critical" ? "ui-status ui-status--bad" : "ui-status ui-status--warn"
              }`}
            >
              {i.count}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
