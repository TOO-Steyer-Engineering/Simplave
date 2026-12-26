"use client";

import { useT } from "@/i18n/useT";

export type DocumentRevisionSummaryProps = {
  revisionNumber: number;
  isCurrentRevision: boolean;
  parentDocumentId: string | null;
  parentDocumentUrl?: string | null;
  documentType: "quote" | "invoice" | "credit_note";
};

export function DocumentRevisionSummary({
  revisionNumber,
  isCurrentRevision,
  parentDocumentId,
  parentDocumentUrl,
  documentType,
}: DocumentRevisionSummaryProps) {
  const t = useT();

  return (
    <div className="rounded-lg border bg-[var(--color-neutral-100)] p-3 text-sm space-y-1.5">
      <div className="flex items-center gap-2">
        <span className="font-medium">{t("company.versioning.revision")}</span>
        <span className="rounded-[3px] bg-[color-mix(in_srgb,var(--theme-brand-secondary)_24%,var(--shell-muted-bg))] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_30%,transparent)] dark:text-[var(--theme-badge-soft-text)] px-2 py-0.5 text-xs font-medium">
          Rev. {revisionNumber}
        </span>
        {isCurrentRevision ? (
          <span className="ui-status ui-status--ok">
            {t("company.versioning.currentRevision")}
          </span>
        ) : (
          <span className="ui-status ui-status--warn">
            {t("company.versioning.superseded")}
          </span>
        )}
      </div>

      {parentDocumentId && (
        <div className="text-xs text-[var(--shell-text-muted)]">
          {t("company.versioning.parentDocument")}:{" "}
          {parentDocumentUrl ? (
            <a href={parentDocumentUrl} className="ui-link">
              {parentDocumentId.slice(0, 8)}…
            </a>
          ) : (
            <span className="font-mono">{parentDocumentId.slice(0, 8)}…</span>
          )}
        </div>
      )}

      {!isCurrentRevision && (
        <div className="text-xs text-[var(--status-warn-fg)]">
          ⚠ {t("company.versioning.legacy.noRevisionHistory")}
        </div>
      )}
    </div>
  );
}
