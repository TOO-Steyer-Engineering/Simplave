"use client";

import type { ComplianceClassification } from "@/lib/permissions/document-action-permissions";

const COMPLIANCE_LABELS: Record<ComplianceClassification, string> = {
  standard: "Standard",
  legally_binding: "Rechtlich bindend",
  retention_required: "Aufbewahrungspflicht",
  confidential: "Vertraulich",
};

const COMPLIANCE_COLORS: Record<ComplianceClassification, string> = {
  standard: "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]",
  legally_binding: "ui-status ui-status--bad",
  retention_required: "ui-status ui-status--warn",
  confidential: "bg-[var(--theme-tint)] text-[var(--theme-ink)] dark:bg-[var(--theme-tint)]/30 dark:text-[var(--theme-ink)]",
};

export type DocumentComplianceBadgeProps = {
  classification: ComplianceClassification;
  retentionYears?: number | null;
  showRetention?: boolean;
};

export function DocumentComplianceBadge({
  classification,
  retentionYears,
  showRetention = true,
}: DocumentComplianceBadgeProps) {
  const label = COMPLIANCE_LABELS[classification];
  const colors = COMPLIANCE_COLORS[classification];

  return (
    <span className={`inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 text-xs font-medium ${colors}`}>
      {label}
      {showRetention && retentionYears != null && (
        <span className="opacity-75">({retentionYears}J)</span>
      )}
    </span>
  );
}
