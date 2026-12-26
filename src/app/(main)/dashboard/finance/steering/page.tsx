import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, hasPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import { finanzenHubHref, finanzenLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { listFinanceCustomersForSteering } from "@/lib/finance/finance-steering";
import {
  financeSteeringQueryToPaymentsListHref,
  financeSteeringQueryToCentralSteeringQuery,
} from "@/lib/finance/finance-trend-comparison-query";
import {
  parseFinanceSteeringSingleViewQuery,
  resolveFinanceSteeringSingleViewComparison,
  singleViewQueryToFinanceSteeringQuery,
} from "@/lib/finance/finance-steering-single-view-query";
import {
  buildOrgRecommendedRedirectSearchParams,
  FINANCE_STEERING_A7_ENTRY,
  hasExplicitSteeringSearchParams,
  pickApplicableRecommendedOrgQuery,
  readFinanceSteeringA7EntrySignal,
} from "@/lib/finance/finance-steering-single-view-defaulting";
import { FINANCE_STEERING_USAGE_ROLLUP_KIND } from "@/lib/finance/finance-steering-usage-events";
import { recordFinanceSteeringUsageRollupEvent } from "@/app/(main)/dashboard/finance/_actions/finance-steering-usage-rollups";
import { listFinanceSteeringSavedViews } from "@/app/(main)/dashboard/finance/_actions/finance-steering-saved-views";
import { listFinanceSteeringWatchlists } from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import { financeSteeringSingleViewQuerySignature } from "@/lib/finance/finance-steering-saved-views";
import { readFinanceSteeringA9WatchlistId } from "@/lib/finance/finance-steering-watchlist-navigation";
import { evaluateFinanceSteeringAlertsForSnapshot } from "@/lib/finance/finance-steering-alert-rules";
import { deliverFinanceSteeringAlertNotifications } from "@/lib/finance/finance-steering-notification-delivery";
import { listRecentFinanceSteeringInAppNotifications } from "@/lib/finance/finance-steering-notification-list";
import { buildFinanceSteeringAttentionStripPayload } from "@/lib/finance/finance-steering-workflow";
import { getUserIdsWithPermission } from "@/lib/finance/finance-steering-notification-recipients";
import { listFinanceSteeringAssignableUsers } from "@/lib/finance/finance-steering-assignment-candidates";
import { FINANCE_PANEL_IDS } from "@/lib/finance/finance-panel-prefs";
import {
  buildFinanceSteeringSingleViewSnapshot,
  type FinanceSteeringCurrencyNoticeState,
} from "@/lib/finance/finance-steering-single-view-snapshot";
import { FinanceSteeringAttentionStrip } from "@/components/finance/FinanceSteeringAttentionStrip";
import { FinanceSteeringProactiveZone } from "@/components/finance/FinanceSteeringProactiveZone";
import { FinanceSteeringSingleViewFiltersSection } from "@/components/finance/FinanceSteeringSingleViewFiltersSection";
import { buildFinanceSteeringFilterLabels } from "@/lib/finance/finance-steering-filter-labels";
import { buildFinanceSteeringProjectOptions } from "@/lib/finance/finance-steering-single-view-filter-options";
import { FinanceSteeringTrendPanel } from "@/components/finance/FinanceSteeringTrendPanel";
import { FinanceBrowsePageHintButton } from "@/components/finance/FinanceBrowsePageHintButton";
import { FinanceSteeringDesktopCompanion } from "./FinanceSteeringDesktopCompanion";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { OverviewKpiStatCard } from "@/components/ui/overview-kpi-stat-card";
import {
  OVERVIEW_KPI_GRID_CLASS,
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_CLASS,
  OVERVIEW_SECTION_TITLE_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import type { PaymentInflowBucket } from "@/lib/finance/finance-steering";
function steeringSingleViewNoticeText(
  tr: (key: string, params?: Record<string, string>) => string,
  n: FinanceSteeringCurrencyNoticeState
): string {
  if (n.kind === "comparison_period_active") {
    return tr(n.messageKey, { priorFrom: n.priorFrom, priorTo: n.priorTo });
  }
  if (
    n.kind === "cash_in_mixed_window" ||
    n.kind === "open_receivables_mixed_window" ||
    n.kind === "comparison_blocked" ||
    n.kind === "company_filter_placeholder"
  ) {
    return tr(n.messageKey);
  }
  if (n.kind === "outflow_series") {
    return tr(n.messageKey);
  }
  return "";
}

export default async function FinanceSteeringSingleViewPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  embeddedInHub?: boolean;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const rawSp = await searchParams;
  if (!embeddedInHub) {
    redirect(finanzenLegacySearchToHubHref("steering", rawSp));
  }

  if (!hasExplicitSteeringSearchParams(rawSp)) {
    const { data: recRows } = await supabase
      .from("finance_steering_org_presets")
      .select("query_payload, is_archived, is_recommended, usage_apply_count, usage_last_applied_at")
      .eq("tenant_id", tenantId)
      .eq("is_recommended", true)
      .eq("is_archived", false)
      .order("updated_at", { ascending: false })
      .limit(12);
    const recQ = pickApplicableRecommendedOrgQuery(recRows ?? []);
    if (recQ) {
      const extra: Record<string, string | undefined> = {};
      buildOrgRecommendedRedirectSearchParams(recQ).forEach((value, key) => {
        extra[key] = value;
      });
      redirect(finanzenHubHref("steering", extra));
    }
  }

  const query = parseFinanceSteeringSingleViewQuery(rawSp);
  const steeringFs = singleViewQueryToFinanceSteeringQuery(query);
  const comparisonResolution = resolveFinanceSteeringSingleViewComparison(query);
  const a7EntrySignal = readFinanceSteeringA7EntrySignal(rawSp);

  if (a7EntrySignal === FINANCE_STEERING_A7_ENTRY.DASHBOARD_CONTEXT) {
    await recordFinanceSteeringUsageRollupEvent(
      FINANCE_STEERING_USAGE_ROLLUP_KIND.DASHBOARD_HANDOFF_OPEN
    );
  }

  const [
    { data: projectRows },
    { data: invoiceProjectRows },
    customers,
    regionalSettings,
    savedViewsResult,
    orgPresetCaps,
    watchlistsResult,
    { t },
  ] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, customer_name, start_date, end_date")
      .eq("tenant_id", tenantId)
      .order("name")
      .limit(300),
    supabase
      .from("finance_invoices")
      .select("project_id, customer_id")
      .eq("tenant_id", tenantId)
      .not("project_id", "is", null)
      .limit(5000),
    listFinanceCustomersForSteering(supabase, tenantId),
    loadEffectiveRegionalSettings(supabase, tenantId),
    listFinanceSteeringSavedViews(),
    (async () => {
      const canCreateTenant = await hasPermission(supabase, "finance.manage");
      const canCreateTeam = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
      return {
        canCreateTenant,
        canCreateTeam,
        canManageRecommended: canCreateTenant,
        canInstallTemplates: canCreateTenant,
      };
    })(),
    listFinanceSteeringWatchlists(),
    getServerTranslator(),
  ]);

  const fmt = regionalFormatters(regionalSettings);
  const steeringProjects = buildFinanceSteeringProjectOptions(
    (projectRows ?? []) as {
      id: string;
      name: string | null;
      customer_name: string | null;
      start_date: string | null;
      end_date: string | null;
    }[],
    customers,
    (invoiceProjectRows ?? [])
      .filter(
        (row): row is { project_id: string; customer_id: string } =>
          typeof row.project_id === "string" && typeof row.customer_id === "string"
      )
      .map((row) => ({ projectId: row.project_id, customerId: row.customer_id }))
  );
  const snapshot = await buildFinanceSteeringSingleViewSnapshot(
    supabase,
    tenantId,
    query,
    regionalSettings,
    (minor, code) => fmt.currency(minor, code)
  );

  const steeringProactiveSignals = evaluateFinanceSteeringAlertsForSnapshot(snapshot);

  const a10ManagerIds = new Set(await getUserIdsWithPermission(supabase, tenantId, "finance.manage"));
  await deliverFinanceSteeringAlertNotifications({
    userSupabase: supabase,
    tenantId,
    actorUserId: user.id,
    signals: steeringProactiveSignals,
    context: "steering",
    t,
    managerUserIds: a10ManagerIds,
  });
  const a10NotifRows = await listRecentFinanceSteeringInAppNotifications(supabase, 5);
  const a10AttentionItems = await buildFinanceSteeringAttentionStripPayload(
    supabase,
    tenantId,
    user.id,
    a10NotifRows,
    "steering"
  );

  const [canAssignFinanceSteeringPeers, financeSteeringAssignableUsers] = await Promise.all([
    Promise.all([
      hasPermission(supabase, "finance.manage"),
      hasPermission(supabase, "finance.write"),
    ]).then(([m, w]) => m || w),
    listFinanceSteeringAssignableUsers(supabase, tenantId, 40),
  ]);

  const currentQuerySignature = financeSteeringSingleViewQuerySignature(query);
  const a9WatchlistId = readFinanceSteeringA9WatchlistId(rawSp);
  const activeWatchlistId =
    a9WatchlistId ||
    watchlistsResult.watchlists.find(
      (w) => !w.isArchived && w.querySignature === currentQuerySignature
    )?.id ||
    null;

  const proactiveZoneLabels = {
    zoneTitle: t("finance.steeringA9.zoneTitleSteering"),
    zoneIntro: t("finance.steeringA9.zoneIntroSteering"),
    toggleSection: t("finance.steeringA9.toggleSection"),
    signalsHeading: t("finance.steeringA9.signalsHeading"),
    emptySignals: t("finance.steeringA9.emptySignalsSteering"),
    watchlistsManagedBelow: t("finance.steeringA9.watchlistsManagedBelow"),
    severityInfo: t("finance.steeringA9.severityInfo"),
    severityAttention: t("finance.steeringA9.severityAttention"),
    severityCritical: t("finance.steeringA9.severityCritical"),
    severityInfoHint: t("finance.steeringA9.severityInfoHint"),
    severityAttentionHint: t("finance.steeringA9.severityAttentionHint"),
    severityCriticalHint: t("finance.steeringA9.severityCriticalHint"),
    trustHeading: t("finance.steeringA9.trustHeading"),
  };

  const paymentsHref = financeSteeringQueryToPaymentsListHref(steeringFs, Routes.finance.payments);

  const trendBuckets: PaymentInflowBucket[] =
    snapshot.primaryTrend.kind === "cash_out_executed"
      ? snapshot.primaryTrend.buckets.map((b) => ({
          key: b.key,
          label: b.label,
          byCurrency: [
            {
              currencyCode: snapshot.primaryTrend.trendDisplayCurrencyCode,
              sumMinor: b.sumMinor,
              count: b.count,
            },
          ],
        }))
      : snapshot.primaryTrend.buckets;

  const tc = snapshot.trendComparison;
  const trendCompareProps =
    tc.mode !== "none"
      ? {
          compareBuckets: tc.compareBuckets,
          compareBarCurrencyCode: tc.compareBarCurrencyCode,
          compareUsePaymentCountBars: tc.compareUsePaymentCountBars,
          primaryLegendLabel:
            tc.mode === "period_vs_period"
              ? t("finance.steeringSingleView.trend.legendCurrentPeriod")
              : snapshot.primaryTrend.kind === "cash_in"
                ? t("finance.steeringSingleView.trend.legendCashIn")
                : t("finance.steeringSingleView.trend.legendExecutedOutflow"),
          compareLegendLabel: t(tc.compareLegendKey),
          rowSubLabels: tc.rowSubLabels,
          trendFootnote: tc.trendFootnoteKey ? t(tc.trendFootnoteKey) : undefined,
        }
      : {};

  const isPrimaryCashIn = snapshot.primaryTrend.kind === "cash_in";
  const cashInWindow =
    snapshot.primaryTrend.kind === "cash_in" ? snapshot.primaryTrend.cashInWindow : null;

  const periodCashInCountCompare =
    tc.mode === "period_vs_period" && tc.compareUsePaymentCountBars;
  const usePrimaryCountBars = Boolean(
    isPrimaryCashIn &&
      (cashInWindow?.valuationMode === "mixed_without_total" || periodCashInCountCompare)
  );

  const trendTitle =
    snapshot.primaryTrend.kind === "cash_out_executed"
      ? t("finance.steeringSingleView.trend.outflowTitle")
      : t("finance.steeringSingleView.trend.cashInTitle");
  const trendSubtitle =
    snapshot.primaryTrend.kind === "cash_out_executed"
      ? t("finance.steeringSingleView.trend.outflowSubtitle")
      : t("finance.steeringSingleView.trend.cashInSubtitle");

  const filterLabels = buildFinanceSteeringFilterLabels(t);

  const currencyNotices = snapshot.currencyNoticeState.filter((n) => n.kind !== "tenant_display");
  const currencyNoticeTexts = currencyNotices.map((n) => steeringSingleViewNoticeText(t, n));
  const openMod = snapshot.moduleSnapshots.find((m) => m.id === "open_receivables");
  const cashMod = snapshot.moduleSnapshots.find((m) => m.id === "cash_in");
  const outMod = snapshot.moduleSnapshots.find((m) => m.id === "executed_outflow");
  const kpiHrefById: Record<string, string> = {
    kpi_open_sum: Routes.finance.openItems,
    kpi_overdue_sum: `${Routes.finance.openItems}?overdue=1`,
    kpi_cash_in_window: paymentsHref,
    kpi_executed_outflow_window: Routes.finance.vendorPaymentRuns,
  };
  const kpiCountById: Record<string, string> = {
    kpi_open_sum:
      openMod?.state === "ok"
        ? t("finance.steeringSingleView.layout.kpiCount", { count: String(openMod.openCount) })
        : "—",
    kpi_overdue_sum:
      openMod?.state === "ok"
        ? t("finance.steeringSingleView.layout.kpiCount", { count: String(openMod.overdueCount) })
        : "—",
    kpi_cash_in_window:
      cashMod?.state === "ok"
        ? t("finance.steeringSingleView.layout.kpiCount", { count: String(cashMod.paymentCount) })
        : "—",
    kpi_executed_outflow_window:
      outMod && (outMod.state === "ok" || outMod.state === "limited")
        ? t("finance.steeringSingleView.layout.kpiCount", { count: String(outMod.lineCount) })
        : "—",
  };
  const showToday =
    steeringProactiveSignals.length > 0 || a10AttentionItems.length > 0;

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle
        title={t("finance.steeringSingleView.pageTitle")}
        trailing={
          <FinanceBrowsePageHintButton
            title={t("finance.steeringSingleView.pageTitle")}
            body={t("finance.steeringSingleView.pageHint")}
          />
        }
      />
      <p className="text-sm text-muted-foreground">{t("finance.steeringSingleView.pageSubtitle")}</p>
      <FinanceSteeringSingleViewFiltersSection
        surface="desktop"
        query={query}
        customers={customers}
        projects={steeringProjects}
        labels={filterLabels}
        savedViews={savedViewsResult.views}
        orgPresets={[]}
        orgPresetCaps={orgPresetCaps}
        showOrgGovernancePanel={false}
        comparisonBlockedReasonKey={comparisonResolution.blockedReasonKey}
        a7EntrySignal={a7EntrySignal}
        activeWatchlistId={activeWatchlistId}
        displayCurrencyCode={snapshot.displayCurrencyCode}
        currencyNotices={currencyNoticeTexts}
        currencyContextTitle={t("finance.steeringSingleView.currency.contextTitle")}
      />

      <div id="analyse" className="scroll-mt-16 space-y-4">
        <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="sv-kpi-heading">
          <h2 id="sv-kpi-heading" className={OVERVIEW_SECTION_TITLE_CLASS}>
            {t("finance.steeringSingleView.kpi.sectionTitle")}
          </h2>
          <div className={OVERVIEW_KPI_GRID_CLASS}>
            {snapshot.kpiCards.map((k) => (
              <OverviewKpiStatCard
                key={k.id}
                href={kpiHrefById[k.id]}
                label={t(k.labelKey)}
                value={k.value}
                countLabel={kpiCountById[k.id] ?? (k.hintKey ? t(k.hintKey) : "—")}
              />
            ))}
          </div>
        </section>

        {showToday ? (
          <section className="space-y-3" aria-labelledby="sv-today-heading">
            <h2 id="sv-today-heading" className={OVERVIEW_SECTION_TITLE_CLASS}>
              {t("finance.steeringSingleView.layout.todayTitle")}
            </h2>
            {steeringProactiveSignals.length > 0 ? (
              <FinanceSteeringProactiveZone
                variant="steering"
                panelId={FINANCE_PANEL_IDS.steeringProactive}
                flat
                signals={steeringProactiveSignals}
                labels={proactiveZoneLabels}
              />
            ) : null}
            {a10AttentionItems.length > 0 ? (
              <FinanceSteeringAttentionStrip
                panelId={FINANCE_PANEL_IDS.steeringAttention}
                flat
                currentUserId={user.id}
                items={a10AttentionItems}
                assignableUsers={financeSteeringAssignableUsers}
                canAssignToOthers={canAssignFinanceSteeringPeers}
              />
            ) : null}
          </section>
        ) : null}

        <section className={OVERVIEW_PANEL_CLASS} aria-labelledby="sv-trend-heading">
          <h2 id="sv-trend-heading" className={OVERVIEW_SECTION_TITLE_CLASS}>
            {trendTitle}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("finance.steeringSingleView.trend.scopeHint", {
              from: query.dateFrom,
              to: query.dateTo,
            })}
          </p>
          <FinanceSteeringTrendPanel
            presentation="embedded"
            buckets={trendBuckets}
            granularity={snapshot.primaryTrend.granularity}
            barAmountCurrencyCode={
              isPrimaryCashIn
                ? (cashInWindow?.unifiedTotalCurrencyCode ?? snapshot.displayCurrencyCode)
                : snapshot.primaryTrend.trendDisplayCurrencyCode
            }
            usePaymentCountBars={usePrimaryCountBars}
            mixedCurrencyFootnote={
              usePrimaryCountBars
                ? periodCashInCountCompare &&
                  cashInWindow?.valuationMode !== "mixed_without_total"
                  ? t("finance.steeringSingleView.trend.periodCompareCountBarsFootnote")
                  : t("finance.steeringSingleView.trend.cashInMixedBarsFootnote")
                : undefined
            }
            {...trendCompareProps}
            formatCurrency={(cents, code) => fmt.currency(cents, code)}
            title={trendTitle}
            subtitle={trendSubtitle}
            legendSum={t("finance.overview.steering.chart.legendSum")}
            legendMovement={t("finance.overview.steering.chart.legendMovement")}
            empty={t("finance.overview.steering.chart.empty")}
            grainLabelMonth={t("finance.overview.steering.filters.grainMonth")}
            grainLabelWeek={t("finance.overview.steering.filters.grainWeek")}
          />
          {snapshot.primaryTrend.kind === "cash_in" ? (
            <Link href={paymentsHref} className={shellInlineLinkClasses("text-sm")}>
              {t("finance.steeringSingleView.trend.drilldownPayments")}
            </Link>
          ) : (
            <Link href={Routes.finance.vendorPaymentRuns} className={shellInlineLinkClasses("text-sm")}>
              {t("finance.steeringSingleView.trend.drilldownVendorRuns")}
            </Link>
          )}
        </section>
      </div>

      <FinanceSteeringDesktopCompanion
        supabase={supabase}
        tenantId={tenantId}
        centralQuery={financeSteeringQueryToCentralSteeringQuery(steeringFs)}
        regionalSettings={regionalSettings}
      />
    </div>
  );
}
