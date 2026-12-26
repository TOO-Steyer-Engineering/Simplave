"use client";

import { useT } from "@/i18n/useT";

type LegalEntitySummaryProps = {
  legalEntityName: string | null;
  source: "explicit" | "project" | "primary" | "unset" | "none";
  isPrimary?: boolean;
  showWarning?: boolean;
};

export function LegalEntitySummary({
  legalEntityName,
  source,
  isPrimary,
  showWarning,
}: LegalEntitySummaryProps) {
  const t = useT();

  if (!legalEntityName && source === "none") {
    if (!showWarning) return null;
    return (
      <div className="flex items-center gap-2 text-sm text-[var(--status-warn-fg)]">
        <span>{t("company.legalEntitySummary.noEntity")}</span>
      </div>
    );
  }

  const sourceLabel = t(`company.legalEntityAssignment.source.${source}`);

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="font-medium">{legalEntityName ?? "–"}</span>
      {isPrimary && (
        <span className="rounded-[3px] bg-[var(--theme-badge-soft-bg)] text-company-primary px-2 py-0.5 text-xs font-medium">
          {t("company.legalEntitySelector.primaryBadge")}
        </span>
      )}
      <span className="text-[var(--shell-text-muted)]">({sourceLabel})</span>
    </div>
  );
}
