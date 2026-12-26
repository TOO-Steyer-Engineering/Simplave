"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import type { TenantRuntimeOverviewItem } from "@/lib/legal/actions";

type Props = {
  overview: TenantRuntimeOverviewItem;
};

export function TenantLegalRuntimeOverviewCard({ overview }: Props) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();

  const adoptionTermsPct = Math.round((overview.adoptionRateTerms ?? 0) * 100);
  const adoptionPrivacyPct = Math.round((overview.adoptionRatePrivacy ?? 0) * 100);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h3 className="font-medium">{t("legal.settings.tenantLegalRuntime")}</h3>
        <dl className="mt-3 space-y-2 text-sm">
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.activeJurisdiction")}</dt>
            <dd>{overview.jurisdictionCode || "–"}</dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.releaseStatus")}</dt>
            <dd>{overview.releaseStatus}</dd>
          </div>
          {overview.effectiveFrom && (
            <div>
              <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.effectiveFrom")}</dt>
              <dd>{fmt.date(overview.effectiveFrom)}</dd>
            </div>
          )}
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.activationMode")}</dt>
            <dd>{overview.activationMode}</dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.rollbackAllowed")}</dt>
            <dd>{overview.rollbackAllowed ? t("common.yes") : t("common.no")}</dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.tenantPendingTermsAcceptances")}</dt>
            <dd>{overview.pendingTermsAcceptances}</dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.tenantPendingPrivacyAcceptances")}</dt>
            <dd>{overview.pendingPrivacyAcceptances}</dd>
          </div>
          {overview.healthWarningsCount > 0 && (
            <div>
              <dt className="text-[var(--status-warn-fg)]">{t("legal.settings.tenantRuntimeHealthWarnings")}</dt>
              <dd>{overview.healthWarningsCount}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h3 className="font-medium">{t("legal.settings.adoptionMonitoring")}</h3>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.eligibleUsers")}</dt>
            <dd className="text-lg font-semibold">{overview.eligibleUsers ?? 0}</dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.acceptedTermsUsers")}</dt>
            <dd className="text-lg font-semibold">{overview.acceptedTermsUsers ?? 0}</dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.acceptedPrivacyUsers")}</dt>
            <dd className="text-lg font-semibold">{overview.acceptedPrivacyUsers ?? 0}</dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.adoptionRateTerms")}</dt>
            <dd className="text-lg font-semibold">{adoptionTermsPct}%</dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.adoptionRatePrivacy")}</dt>
            <dd className="text-lg font-semibold">{adoptionPrivacyPct}%</dd>
          </div>
          {overview.lastAcceptanceActivity && (
            <div>
              <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.lastAcceptanceActivity")}</dt>
              <dd className="text-sm">{fmt.dateTime(overview.lastAcceptanceActivity)}</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}
