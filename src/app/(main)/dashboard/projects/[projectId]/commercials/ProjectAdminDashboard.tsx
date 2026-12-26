import Link from "next/link";
import type { ComponentType } from "react";
import { Clock, Coins, FileCheck, Landmark, Receipt, Scale } from "lucide-react";
import { ProjectFinanceInvoicesBrowseTable } from "@/components/projects/ProjectFinanceInvoicesBrowseTable";
import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { loadProjectBudgetVsActualRollup } from "@/lib/finance/budget-vs-actual-service";
import { financeHubNavLinkClass } from "@/lib/finance/finance-hub-nav";
import { buildFinanceInvoicesPendingApprovalListHref } from "@/lib/finance/finance-invoices-list-project-filter";
import { aggregatePlanBudgetByProject } from "@/lib/finance/plan-budget-lines-service";
import { getDefaultPlanBudgetScenarioId } from "@/lib/finance/plan-budget-scenarios-service";
import {
  buildProjectAdminDeepLinks,
  formatResolvedHoursDisplay,
  pickPrimaryMinorAmount,
  projectAdminHoursKpi,
} from "@/lib/projects/project-admin-dashboard";
import type { ProjectFinanceReadModelResult } from "@/lib/projects/project-finance-read-model";
import type { ProjectHoursForecastCommercialsSnapshot } from "@/lib/projects/project-hours-forecast-commercials-read-model";
import { formatCurrencyRegional, type EffectiveRegionalSettings } from "@/lib/regional";
import { OVERVIEW_KPI_CARD_CLASS, OVERVIEW_TABLE_PANEL_CLASS } from "@/lib/ui/overview-dashboard-patterns";
import { STAT_CARD_VALUE_BASE_CLASS, statCardValueSizeClass } from "@/lib/ui/stat-card-value-size";
import { cn } from "@/lib/utils";

type Props = {
  projectId: string;
  tenantId: string;
  readModel: ProjectFinanceReadModelResult;
  hoursForecastSnapshot: ProjectHoursForecastCommercialsSnapshot | null;
  regionalSettings: EffectiveRegionalSettings;
};

const KPI_GRID_CLASS = "grid grid-cols-2 gap-3 lg:grid-cols-3";

export async function ProjectAdminDashboard({
  projectId,
  tenantId,
  readModel,
  hoursForecastSnapshot,
  regionalSettings,
}: Props) {
  const supabase = await createClient();
  const { t } = await getServerTranslator();
  const yearMonth = new Date().toISOString().slice(0, 7);
  const defaultScenarioId = await getDefaultPlanBudgetScenarioId(supabase, tenantId);
  const [planSums, bva] = await Promise.all([
    defaultScenarioId != null
      ? aggregatePlanBudgetByProject(supabase, tenantId, projectId, defaultScenarioId)
      : Promise.resolve([]),
    defaultScenarioId != null
      ? loadProjectBudgetVsActualRollup(supabase, tenantId, projectId, yearMonth, defaultScenarioId)
      : Promise.resolve(null),
  ]);

  const hours = projectAdminHoursKpi(hoursForecastSnapshot);
  const invoiceCurrency =
    (readModel.ok ? readModel.data.invoices[0]?.currency_code : null) ??
    regionalSettings.defaultCurrencyCode;
  const planPick = pickPrimaryMinorAmount(
    planSums.map((s) => ({ currency_code: s.currency_code, amount: s.sum_minor })),
    invoiceCurrency,
  );
  const variancePick = pickPrimaryMinorAmount(
    (bva?.rows ?? []).map((r) => ({ currency_code: r.currency_code, amount: r.variance_minor })),
    invoiceCurrency,
  );
  const links = buildProjectAdminDeepLinks({
    projectId,
    scenarioId: hoursForecastSnapshot?.active_plan_scenario_id ?? defaultScenarioId,
    yearMonth,
  });
  const empty = t("projectAdmin.empty");
  const hoursUnit = t("projectCostForecast.hoursBasedForecastHoursUnit");
  const hoursValue =
    hours.resolvedHours == null
      ? empty
      : `${formatResolvedHoursDisplay(hours.resolvedHours)} ${hoursUnit}`;
  const moneyValue =
    hours.monetaryMinor != null && hours.monetaryCurrency
      ? formatCurrencyRegional(regionalSettings, Number(hours.monetaryMinor), hours.monetaryCurrency)
      : empty;
  const planValue =
    planPick != null
      ? formatCurrencyRegional(regionalSettings, Number(planPick.amount), planPick.currency_code)
      : empty;
  const varianceValue =
    variancePick != null
      ? formatCurrencyRegional(regionalSettings, Number(variancePick.amount), variancePick.currency_code)
      : empty;
  const openReceivables = readModel.ok
    ? formatCurrencyRegional(
        regionalSettings,
        readModel.data.kpis.sum_cents_open_receivables,
        invoiceCurrency,
      )
    : empty;
  const approvalPending = readModel.ok ? readModel.data.kpis.approval_pending_count : 0;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      {hours.loadError ? (
        <p className="ui-hint ui-hint-warning text-sm" role="alert">
          {hours.loadError === "PCAF_HOURS_P4_SUMMARY_MISMATCH"
            ? t("projectCommercials.hoursForecastCardSummaryMismatch")
            : t("projectAdmin.hoursError")}
        </p>
      ) : null}
      {!readModel.ok ? (
        <div className="rounded-lg border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4 text-sm text-[var(--status-bad-fg)]">
          {readModel.error}
        </div>
      ) : null}

      <div className={KPI_GRID_CLASS}>
        <AdminKpiCard
          href={links.budgetForecast}
          icon={Clock}
          label={t("projectAdmin.kpiHours")}
          value={hoursValue}
          hint={
            hours.uncoveredCellCount > 0
              ? t("projectAdmin.kpiHoursUncovered", { count: hours.uncoveredCellCount })
              : null
          }
        />
        <AdminKpiCard
          href={links.budgetForecast}
          icon={Coins}
          label={t("projectAdmin.kpiHoursMoney")}
          value={moneyValue}
        />
        <AdminKpiCard href={links.planBudget} icon={Landmark} label={t("projectAdmin.kpiPlan")} value={planValue} />
        <AdminKpiCard
          href={links.financeBvA}
          icon={Scale}
          label={t("projectAdmin.kpiVariance")}
          value={varianceValue}
        />
        <AdminKpiCard
          href={links.invoices}
          icon={Receipt}
          label={t("projectAdmin.kpiOpenReceivables")}
          value={openReceivables}
        />
        <AdminKpiCard
          href={
            approvalPending > 0 ? buildFinanceInvoicesPendingApprovalListHref(projectId) : links.invoices
          }
          icon={FileCheck}
          label={t("projectAdmin.kpiApprovals")}
          value={String(approvalPending)}
          tone={approvalPending > 0 ? "warning" : "default"}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href={links.budgetForecast} className={financeHubNavLinkClass}>
          {t("projectAdmin.linkForecast")}
        </Link>
        <Link href={links.financeBvA} className={financeHubNavLinkClass}>
          {t("projectAdmin.linkBvA")}
        </Link>
        <Link href={links.planBudget} className={financeHubNavLinkClass}>
          {t("projectAdmin.linkPlan")}
        </Link>
        <Link href={links.invoices} className={financeHubNavLinkClass}>
          {t("projectAdmin.linkInvoices")}
        </Link>
      </div>

      {approvalPending > 0 ? (
        <div className="ui-hint ui-hint-warning text-sm" role="status">
          <p className="font-medium">{t("projectAdmin.pendingApprovals", { count: approvalPending })}</p>
        </div>
      ) : null}

      <section className={OVERVIEW_TABLE_PANEL_CLASS} aria-labelledby="project-admin-invoices-heading">
        <h2 id="project-admin-invoices-heading" className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("projectAdmin.invoicesTitle")}
        </h2>
        {readModel.ok ? (
          <ProjectFinanceInvoicesBrowseTable
            invoices={readModel.data.invoices}
            regionalSettings={regionalSettings}
          />
        ) : null}
      </section>
    </div>
  );
}

function AdminKpiCard({
  href,
  icon: Icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  href: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string;
  value: string;
  hint?: string | null;
  tone?: "default" | "warning";
}) {
  return (
    <Link href={href} className={cn(OVERVIEW_KPI_CARD_CLASS, "cursor-pointer no-underline")}>
      <div className="flex items-start justify-between gap-2">
        <span className="ui-stat-card-label line-clamp-2">{label}</span>
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </div>
      <p
        className={cn(
          STAT_CARD_VALUE_BASE_CLASS,
          statCardValueSizeClass(value),
          tone === "warning" && "text-[var(--status-warn-fg)]",
        )}
      >
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </Link>
  );
}
