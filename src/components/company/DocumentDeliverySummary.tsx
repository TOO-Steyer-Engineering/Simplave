"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useT } from "@/i18n/useT";

export type DocumentDeliverySummaryProps = {
  deliveredAt: string | null;
  deliveryChannel: "manual_download" | "email" | null;
  snapshotPresent: boolean;
  legalEntityName: string | null;
  templateName: string | null;
  revisionNumber: number;
  warnings?: string[];
};

export function DocumentDeliverySummary({
  deliveredAt,
  deliveryChannel,
  snapshotPresent,
  legalEntityName,
  templateName,
  revisionNumber,
  warnings,
}: DocumentDeliverySummaryProps) {
  const t = useT();
  const fmt = useRegionalFormatters();

  if (!deliveredAt) {
    return (
      <div className="rounded-lg border border-dashed border-input p-3 text-sm text-[var(--shell-text-muted)]">
        {t("company.delivery.summary.notYetDelivered")}
      </div>
    );
  }

  const channelLabel = deliveryChannel
    ? t(`company.delivery.channel.${deliveryChannel}`)
    : "–";

  return (
    <div className="rounded-lg border bg-[var(--color-neutral-100)] p-3 text-sm space-y-2">
      <div className="font-medium">{t("company.delivery.summary.title")}</div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[var(--shell-text-secondary)]">
        <span>{t("company.delivery.fields.deliveredAt")}:</span>
        <span className="font-medium text-[var(--shell-text-primary)]">
          {fmt.dateTime(deliveredAt)}
        </span>

        <span>{t("company.delivery.fields.channel")}:</span>
        <span className="font-medium text-[var(--shell-text-primary)]">{channelLabel}</span>

        <span>{t("company.delivery.fields.revisionNumber")}:</span>
        <span className="font-medium text-[var(--shell-text-primary)]">Rev. {revisionNumber}</span>

        <span>{t("company.delivery.fields.snapshotPresent")}:</span>
        <span className="font-medium text-[var(--shell-text-primary)]">
          {snapshotPresent ? (
            <span className="text-[var(--status-ok-fg)]">{t("common.yes")}</span>
          ) : (
            <span className="text-[var(--status-warn-fg)]">{t("common.no")}</span>
          )}
        </span>

        {legalEntityName && (
          <>
            <span>{t("company.delivery.fields.legalEntity")}:</span>
            <span className="font-medium text-[var(--shell-text-primary)]">{legalEntityName}</span>
          </>
        )}

        {templateName && (
          <>
            <span>{t("company.delivery.fields.template")}:</span>
            <span className="font-medium text-[var(--shell-text-primary)]">{templateName}</span>
          </>
        )}
      </div>

      {warnings && warnings.length > 0 && (
        <div className="mt-1 space-y-1">
          {warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-1.5 text-[var(--status-warn-fg)] text-xs">
              <span className="mt-0.5">⚠</span>
              <span>{t(w) || w}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
