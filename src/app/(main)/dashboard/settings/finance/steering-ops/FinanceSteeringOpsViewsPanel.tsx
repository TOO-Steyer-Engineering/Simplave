"use client";

import { FinanceSteeringSingleViewFiltersSection } from "@/components/finance/FinanceSteeringSingleViewFiltersSection";
import { FinanceSteeringWatchlistManage } from "@/components/finance/FinanceSteeringWatchlistManage";
import type { FinanceSteeringSingleViewFiltersLabels } from "@/components/finance/FinanceSteeringSingleViewFiltersSection";
import type { FinanceCustomerOption } from "@/lib/finance/finance-steering";
import type { FinanceSteeringProjectOption } from "@/lib/finance/finance-steering-single-view-filter-options";
import type { FinanceSteeringSavedViewRowDTO } from "@/lib/finance/finance-steering-saved-views";
import type { FinanceSteeringOrgPresetRowDTO } from "@/lib/finance/finance-steering-org-presets";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import type { FinanceSteeringWatchlistListItem } from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import { useT } from "@/i18n/useT";

type Props = {
  query: FinanceSteeringSingleViewQuery;
  customers: FinanceCustomerOption[];
  projects: FinanceSteeringProjectOption[];
  labels: FinanceSteeringSingleViewFiltersLabels;
  savedViews: FinanceSteeringSavedViewRowDTO[];
  orgPresets: FinanceSteeringOrgPresetRowDTO[];
  watchlists: FinanceSteeringWatchlistListItem[];
};

export function FinanceSteeringOpsViewsPanel({
  query,
  customers,
  projects,
  labels,
  savedViews,
  orgPresets,
  watchlists,
}: Props) {
  const t = useT();
  return (
    <section className="space-y-4 rounded-lg border border-[var(--shell-border-subtle)] p-4">
      <div>
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("finance.steeringSingleView.layout.viewsLabel")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("finance.steeringSingleView.layout.opsLink")}</p>
      </div>
      <FinanceSteeringSingleViewFiltersSection
        surface="ops"
        query={query}
        customers={customers}
        projects={projects}
        labels={labels}
        savedViews={savedViews}
        orgPresets={orgPresets}
        orgPresetCaps={{
          canCreateTenant: true,
          canCreateTeam: true,
          canManageRecommended: true,
          canInstallTemplates: true,
        }}
        showOrgGovernancePanel
        comparisonBlockedReasonKey={undefined}
        a7EntrySignal=""
      />
      <FinanceSteeringWatchlistManage
        watchlists={watchlists}
        caps={{ canManage: true, canWriteOrManage: true }}
      />
    </section>
  );
}
