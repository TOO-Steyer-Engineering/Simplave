"use client";

import { useT } from "@/i18n/useT";
import { DOCUMENT_DETAIL_SECTION_TITLE_CLASS } from "@/lib/ui/document-detail-chrome";

export type DocumentMetaSummaryProps = {
  documentType: "quote" | "invoice" | "credit_note" | "order" | "dunning" | "delivery_note" | "hr_contract" | "hr_letter" | "proforma_invoice" | "receipt" | "expense_receipt" | "payment_confirmation";
  status: string;
  legalEntityName: string | null;
  legalEntitySource: "explicit" | "project" | "primary" | "none";
  templateName?: string | null;
  templateSource?: "explicit" | "legal_entity_specific" | "tenant_default" | "none" | null;
  snapshotPresent: boolean;
  warnings?: string[];
};

export function DocumentMetaSummary({
  documentType,
  status,
  legalEntityName,
  legalEntitySource,
  templateName,
  templateSource,
  snapshotPresent,
  warnings,
}: DocumentMetaSummaryProps) {
  const t = useT();

  const docTypeLabel = t(`company.documentChain.documentType.${documentType}`);
  const statusLabel = t(`company.documentChain.status.${status}`) || status;
  const entitySourceLabel = t(`company.legalEntityAssignment.source.${legalEntitySource}`);

  return (
    <div className="ui-section p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={DOCUMENT_DETAIL_SECTION_TITLE_CLASS}>{docTypeLabel}</h3>
        <span className="rounded bg-[var(--shell-muted-bg)] px-2 py-0.5 text-xs">
          {statusLabel}
        </span>
      </div>
      <dl className="mt-2 space-y-1 text-sm text-[var(--shell-text-secondary)]">
        <div>
          <span className="text-[var(--shell-text-muted)]">{t("company.provenance.fields.legalEntityId")}:</span>{" "}
          {legalEntityName ?? "–"}{" "}
          <span className="text-xs text-[var(--shell-text-muted)]">({entitySourceLabel})</span>
        </div>
        {templateName ? (
          <div>
            <span className="text-[var(--shell-text-muted)]">{t("company.provenance.fields.templateId")}:</span>{" "}
            {templateName}
            {templateSource ? <span className="text-xs text-[var(--shell-text-muted)] ml-1">({templateSource})</span> : null}
          </div>
        ) : null}
        <div>
          <span className="text-[var(--shell-text-muted)]">{t("company.provenance.fields.snapshotPresent")}:</span>{" "}
          {snapshotPresent ? (
            <span className="text-[var(--status-ok-fg)]">{t("common.yes")}</span>
          ) : (
            <span className="text-[var(--status-warn-fg)]">{t("common.no")}</span>
          )}
        </div>
      </dl>
      {warnings && warnings.length > 0 ? (
        <div className="mt-2 space-y-1">
          {warnings.map((w, i) => (
            <div key={i} className="text-xs text-[var(--status-warn-fg)]">
              {t(w) || w}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
