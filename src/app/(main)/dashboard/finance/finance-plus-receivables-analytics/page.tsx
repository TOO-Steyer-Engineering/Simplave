import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import { NativeSelect } from "@/components/ui/native-select";
import {
  aggregateAgingBucketsFromItems,
  aggregateDunningEligibleFromItems,
  aggregateReceivablesStatusFromItems,
  listOpenItems,
} from "@/lib/finance/open-items-service";
import type { AgingBucket, ReceivablesStatus } from "@/lib/finance/open-items-service";
import type { MinAmountSegmentKey, PriorityBand } from "@/lib/finance/receivables-plus-analytics";
import { priorityBandForRow } from "@/lib/finance/receivables-priority";
import {
  buildAgingPriorityCrossCounts,
  buildAgingStatusCrossCounts,
  buildCustomerSegments,
  buildMinAmountSegments,
  buildPriorityBands,
  filterDunningEligibleSorted,
  filterOpenItemsForPlusView,
  formatPlusOpenAmountsByCurrencyLine,
  getMinAmountSegmentKey,
  openItemsMinAmountEurForMinSeg,
  parsePlusAnalyticsViewFilters,
  plusAnalyticsFiltersToQueryString,
  sumOpenAmountsByCurrency,
} from "@/lib/finance/receivables-plus-analytics";
import { BarList } from "@/components/charts/BarList";
import { ReceivablesVisualCharts } from "../receivables-reporting/ReceivablesVisualCharts";
import { listReceivablesSavedViews } from "../_actions/receivables-saved-views";
import { ReceivablesSavedViewsBar } from "../_components/ReceivablesSavedViewsBar";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";

function hasActiveFilters(f: ReturnType<typeof parsePlusAnalyticsViewFilters>): boolean {
  return Boolean(f.aging || f.minSeg || f.priority || f.customerId);
}

export default async function FinancePlusReceivablesAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  await requireAddonAccess("finance_plus");

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const rawParams = await searchParams;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(rawParams)) {
    if (typeof v === "string") sp.set(k, v);
    else if (Array.isArray(v) && v[0]) sp.set(k, v[0]);
  }
  const viewFilters = parsePlusAnalyticsViewFilters(sp);
  const exportQuery = plusAnalyticsFiltersToQueryString(viewFilters);

  const [baseItems, regionalSettings, { t }, savedViewsPack] = await Promise.all([
    listOpenItems(supabase, tenantId, { limit: 2000 }),
    loadEffectiveRegionalSettings(supabase, tenantId),
    getServerTranslator(),
    listReceivablesSavedViews("plus_analytics"),
  ]);

  const items = filterOpenItemsForPlusView(baseItems, viewFilters);
  const customerOptions = buildCustomerSegments(baseItems, 50);

  const agingBuckets = aggregateAgingBucketsFromItems(items);
  const statusSummary = aggregateReceivablesStatusFromItems(items);
  const dunningEligible = aggregateDunningEligibleFromItems(items);
  const crossAgingStatus = buildAgingStatusCrossCounts(items);
  const crossAgingPriority = buildAgingPriorityCrossCounts(items);

  const fmt = regionalFormatters(regionalSettings);
  const worklistBase = Routes.finance.openItems;
  const customerTop = buildCustomerSegments(items, 12);
  const minAmountSeg = buildMinAmountSegments(items);
  const priorityBands = buildPriorityBands(items);
  const dunningTop = filterDunningEligibleSorted(items, 12);

  const openByCur = sumOpenAmountsByCurrency(items);
  const kpiSumOpenLine = formatPlusOpenAmountsByCurrencyLine(openByCur, fmt.currency);
  const openAmountMultiCurrency = openByCur.size > 1;
  const overdueCount = items.filter((i) => i.is_overdue).length;

  const statusLabels: Record<ReceivablesStatus, string> = {
    open: t("financeOpenItems.statusOpen"),
    partial: t("financeOpenItems.statusPartial"),
    overdue: t("financeOpenItems.statusOverdue"),
    settled: t("financeOpenItems.statusOpen"),
  };
  const agingLabels: Record<AgingBucket, string> = {
    current: t("financeOpenItems.agingCurrent"),
    "1_30": t("financeOpenItems.aging1_30"),
    "31_60": t("financeOpenItems.aging31_60"),
    "61_90": t("financeOpenItems.aging61_90"),
    "90_plus": t("financeOpenItems.aging90_plus"),
  };

  const minSegLabel = (key: MinAmountSegmentKey) => {
    const map: Record<MinAmountSegmentKey, string> = {
      lt_1k: t("financeReceivablesPlusAnalytics.segmentMin_lt_1k"),
      "1k_5k": t("financeReceivablesPlusAnalytics.segmentMin_1k_5k"),
      "5k_25k": t("financeReceivablesPlusAnalytics.segmentMin_5k_25k"),
      gte_25k: t("financeReceivablesPlusAnalytics.segmentMin_gte_25k"),
    };
    return map[key];
  };

  const priLabel = (band: PriorityBand) => {
    if (band === "high") return t("financeReceivablesPlusAnalytics.priorityHigh");
    if (band === "medium") return t("financeReceivablesPlusAnalytics.priorityMedium");
    return t("financeReceivablesPlusAnalytics.priorityLow");
  };

  const analyticsBase = Routes.finance.receivablesAnalytics;

  return (
    <div className="space-y-10">
      <header>
        <ShellPageTitle title={
          <>
          {t("financeReceivablesPlusAnalytics.title")}
          <span className="ml-2 rounded bg-[var(--status-ok-bg)] px-2 py-0.5 text-sm text-[var(--status-ok-fg)]">
            {t("finance.plus")}
          </span>
          </>
        } />
        <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
          {t("financeReceivablesPlusAnalytics.subtitle")}
        </p>
        <p className="mt-2 text-sm text-[var(--shell-text-muted)]">
          {t("financeReceivablesPlusAnalytics.intro")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Link
            href={worklistBase}
            className="text-sm font-medium text-[var(--status-ok-fg)] underline"
          >
            {t("financeReceivablesPlusAnalytics.linkCoreWorklist")}
          </Link>
          <span className="text-gray-300 dark:text-gray-600">·</span>
          <Link
            href={Routes.finance.receivablesReporting}
            className="ui-link text-sm font-medium"
          >
            {t("financeReceivablesPlusAnalytics.linkBasicReporting")}
          </Link>
          <span className="text-gray-300 dark:text-gray-600">·</span>
          <a
            href={`${analyticsBase}/export.csv${exportQuery ? `?${exportQuery}` : ""}`}
            className="text-sm font-medium text-[var(--shell-text-secondary)] underline"
          >
            {t("financeReceivablesPlusAnalytics.exportCsv")}
          </a>
        </div>
        <p className="mt-1 text-xs text-[var(--shell-text-muted)]">
          {t("financeReceivablesPlusAnalytics.exportCsvHint")}
        </p>
      </header>

      <ReceivablesSavedViewsBar
        surface="plus_analytics"
        basePath={analyticsBase}
        initialViews={savedViewsPack.views}
        currentPlusFilters={viewFilters}
      />

      {/* URL-Segmentfilter (kanonische Query; Saved Views persistieren dieselben Schlüssel) */}
      <section className="ui-section p-4">
        <h2 className="mb-3 font-medium">{t("financeReceivablesPlusAnalytics.filterSectionTitle")}</h2>
        <form className="flex flex-wrap items-end gap-3" method="get" action={analyticsBase}>
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]">
              {t("financeReceivablesPlusAnalytics.filterAging")}
            </label>
            <NativeSelect
              name="aging"
              defaultValue={viewFilters.aging ?? ""}
              className="mt-0.5 min-w-[140px]"
            >
              <option value="">{t("financeReceivablesPlusAnalytics.filterAll")}</option>
              {(Object.keys(agingLabels) as AgingBucket[]).map((b) => (
                <option key={b} value={b}>
                  {agingLabels[b]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]">
              {t("financeReceivablesPlusAnalytics.filterMinSeg")}
            </label>
            <NativeSelect
              name="minSeg"
              defaultValue={viewFilters.minSeg ?? ""}
              className="mt-0.5 min-w-[140px]"
            >
              <option value="">{t("financeReceivablesPlusAnalytics.filterAll")}</option>
              {(["lt_1k", "1k_5k", "5k_25k", "gte_25k"] as const).map((k) => (
                <option key={k} value={k}>
                  {minSegLabel(k)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]">
              {t("financeReceivablesPlusAnalytics.filterPriority")}
            </label>
            <NativeSelect
              name="priority"
              defaultValue={viewFilters.priority ?? ""}
              className="mt-0.5 min-w-[120px]"
            >
              <option value="">{t("financeReceivablesPlusAnalytics.filterAll")}</option>
              <option value="high">{priLabel("high")}</option>
              <option value="medium">{priLabel("medium")}</option>
              <option value="low">{priLabel("low")}</option>
            </NativeSelect>
          </div>
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]">
              {t("financeReceivablesPlusAnalytics.filterCustomer")}
            </label>
            <NativeSelect
              name="customer"
              defaultValue={viewFilters.customerId ?? ""}
              className="mt-0.5 min-w-[200px] max-w-[min(100vw-2rem,28rem)]"
            >
              <option value="">{t("financeReceivablesPlusAnalytics.filterAll")}</option>
              {customerOptions.map((c) => (
                <option key={c.customerId} value={c.customerId}>
                  {c.customerName ?? c.customerId.slice(0, 8)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Button className={buttonClasses({ variant: "outline", size: "sm" })} type="submit">
            {t("financeReceivablesPlusAnalytics.applyFilters")}
          </Button>
          <Link
            href={analyticsBase}
            className="inline-flex h-9 items-center rounded-[5px] border border-input px-3 text-sm"
          >
            {t("financeReceivablesPlusAnalytics.resetFilters")}
          </Link>
        </form>
        {hasActiveFilters(viewFilters) && (
          <p className="mt-2 text-xs text-[var(--shell-text-muted)]">
            {t("financeReceivablesPlusAnalytics.activeFiltersHint")}
          </p>
        )}
      </section>

      {/* KPIs gefilterte Ansicht */}
      <section>
        <h2 className="mb-3 font-medium">{t("financeReceivablesPlusAnalytics.kpiFilteredTitle")}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="ui-section p-4">
            <div className="text-xs font-medium text-[var(--shell-text-muted)]">
              {t("financeReceivablesPlusAnalytics.kpiOpenCount")}
            </div>
            <div className="mt-1 text-xl font-semibold">{items.length}</div>
          </div>
          <div className="ui-section p-4">
            <div className="text-xs font-medium text-[var(--shell-text-muted)]">
              {t("financeReceivablesPlusAnalytics.kpiSumOpen")}
            </div>
            <div className="mt-1 text-xl font-semibold">{kpiSumOpenLine}</div>
            {openAmountMultiCurrency ? (
              <p className="mt-1 text-[11px] text-[var(--shell-text-muted)]">
                {t("financeReceivablesPlusAnalytics.kpiSumOpenMultiCurrencyHint")}
              </p>
            ) : null}
          </div>
          <div className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-4">
            <div className="text-xs font-medium text-[var(--status-warn-fg)]">
              {t("financeReceivablesPlusAnalytics.kpiOverdueCount")}
            </div>
            <div className="mt-1 text-xl font-semibold text-[var(--status-warn-fg)]">{overdueCount}</div>
          </div>
        </div>
      </section>

      <ReceivablesVisualCharts
        agingBuckets={agingBuckets}
        statusSummary={statusSummary}
        dunningEligible={dunningEligible}
        agingLabels={agingLabels}
        statusLabels={statusLabels}
        formatCurrency={(cents, currency) => fmt.currency(cents, currency)}
        t={t}
      />

      {/* Kreuztabelle Aging × Status */}
      <section className="ui-section p-4">
        <h2 className="mb-3 font-medium">{t("financeReceivablesPlusAnalytics.sectionCrossTitle")}</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--shell-border-subtle)] text-left">
                <th className="pb-2 pr-4 font-medium text-[var(--shell-text-secondary)]">
                  {t("financeOpenItems.aging")}
                </th>
                <th className="pb-2 pr-4 font-medium text-[var(--shell-text-secondary)]">
                  {statusLabels.open}
                </th>
                <th className="pb-2 pr-4 font-medium text-[var(--shell-text-secondary)]">
                  {statusLabels.partial}
                </th>
                <th className="pb-2 font-medium text-[var(--shell-text-secondary)]">
                  {statusLabels.overdue}
                </th>
              </tr>
            </thead>
            <tbody>
              {crossAgingStatus.map((row) => (
                <tr key={row.aging} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="py-2 pr-4">{agingLabels[row.aging]}</td>
                  <td className="py-2 pr-4">
                    {row.open > 0 ? (
                      <Link
                        href={`${worklistBase}?aging=${row.aging}&status=open`}
                        className="font-medium ui-link"
                      >
                        {row.open}
                      </Link>
                    ) : (
                      row.open
                    )}
                  </td>
                  <td className="py-2 pr-4">
                    {row.partial > 0 ? (
                      <Link
                        href={`${worklistBase}?aging=${row.aging}&status=partial`}
                        className="font-medium ui-link"
                      >
                        {row.partial}
                      </Link>
                    ) : (
                      row.partial
                    )}
                  </td>
                  <td className="py-2">
                    {row.overdue > 0 ? (
                      <Link
                        href={`${worklistBase}?aging=${row.aging}&status=overdue`}
                        className="font-medium ui-link"
                      >
                        {row.overdue}
                      </Link>
                    ) : (
                      row.overdue
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-[var(--shell-text-muted)]">
          {t("financeReceivablesPlusAnalytics.crossTableDrilldownHint")}
        </p>
      </section>

      {/* Kreuztabelle Aging × Priorität */}
      <section className="ui-section p-4">
        <h2 className="mb-1 font-medium">{t("financeReceivablesPlusAnalytics.sectionCrossPriorityTitle")}</h2>
        <p className="mb-3 text-xs text-[var(--shell-text-muted)]">
          {t("financeReceivablesPlusAnalytics.sectionCrossPriorityHint")}
        </p>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--shell-border-subtle)] text-left">
                <th className="pb-2 pr-4 font-medium text-[var(--shell-text-secondary)]">
                  {t("financeOpenItems.aging")}
                </th>
                <th className="pb-2 pr-4 font-medium text-[var(--shell-text-secondary)]">{priLabel("high")}</th>
                <th className="pb-2 pr-4 font-medium text-[var(--shell-text-secondary)]">{priLabel("medium")}</th>
                <th className="pb-2 font-medium text-[var(--shell-text-secondary)]">{priLabel("low")}</th>
              </tr>
            </thead>
            <tbody>
              {crossAgingPriority.map((row) => (
                <tr key={row.aging} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="py-2 pr-4">{agingLabels[row.aging]}</td>
                  <td className="py-2 pr-4">
                    {row.high > 0 ? (
                      <Link
                        href={`${worklistBase}?aging=${row.aging}&priority=high`}
                        className="font-medium ui-link"
                      >
                        {row.high}
                      </Link>
                    ) : (
                      row.high
                    )}
                  </td>
                  <td className="py-2 pr-4">
                    {row.medium > 0 ? (
                      <Link
                        href={`${worklistBase}?aging=${row.aging}&priority=medium`}
                        className="font-medium ui-link"
                      >
                        {row.medium}
                      </Link>
                    ) : (
                      row.medium
                    )}
                  </td>
                  <td className="py-2">
                    {row.low > 0 ? (
                      <Link
                        href={`${worklistBase}?aging=${row.aging}&priority=low`}
                        className="font-medium ui-link"
                      >
                        {row.low}
                      </Link>
                    ) : (
                      row.low
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Segmentierung: Kunde */}
      <section className="ui-section p-4">
        <h2 className="mb-3 font-medium">{t("financeReceivablesPlusAnalytics.sectionCustomerTitle")}</h2>
        {customerTop.length === 0 ? (
          <p className="text-sm text-[var(--shell-text-muted)]">{t("financeReceivablesPlusAnalytics.emptyState")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--shell-border-subtle)] text-left">
                  <th className="pb-2 pr-4 font-medium text-[var(--shell-text-secondary)]">
                    {t("financeReceivablesPlusAnalytics.colCustomer")}
                  </th>
                  <th className="pb-2 pr-4 font-medium text-[var(--shell-text-secondary)]">
                    {t("financeReceivablesPlusAnalytics.colInvoiceCount")}
                  </th>
                  <th className="pb-2 font-medium text-[var(--shell-text-secondary)]">
                    {t("financeReceivablesPlusAnalytics.colOpenSum")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {customerTop.map((row) => (
                  <tr key={row.customerId} className="border-b border-[var(--shell-border-subtle)]">
                    <td className="py-2 pr-4">
                      <Link
                        href={`${Routes.finance.openItems}?customer=${encodeURIComponent(row.customerId)}`}
                        className="font-medium ui-link"
                      >
                        {row.customerName ?? "—"}
                      </Link>
                    </td>
                    <td className="py-2 pr-4">{row.invoiceCount}</td>
                    <td className="py-2">
                      {formatPlusOpenAmountsByCurrencyLine(
                        sumOpenAmountsByCurrency(items.filter((i) => i.customer_id === row.customerId)),
                        fmt.currency
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Segmentierung: Mindestbetrag */}
      <section className="ui-section p-4">
        <h2 className="mb-1 font-medium">{t("financeReceivablesPlusAnalytics.sectionMinAmountTitle")}</h2>
        <p className="mb-3 text-xs text-[var(--shell-text-muted)]">
          {t("financeReceivablesPlusAnalytics.sectionMinAmountHint")}
        </p>
        <BarList
          items={minAmountSeg.map(({ key, count }) => {
            const minEur = openItemsMinAmountEurForMinSeg(key);
            const segItems = items.filter((i) => getMinAmountSegmentKey(i.open_amount_cents) === key);
            return {
              label: minSegLabel(key),
              value: count,
              href: minEur ? `${worklistBase}?minAmount=${minEur}` : worklistBase,
              hint: formatPlusOpenAmountsByCurrencyLine(sumOpenAmountsByCurrency(segItems), fmt.currency),
            };
          })}
          emptyLabel={t("financeReceivablesPlusAnalytics.emptyState")}
        />
        <p className="mt-2 text-xs text-[var(--shell-text-muted)]">
          {t("financeReceivablesPlusAnalytics.segmentMinDrilldownFootnote")}
        </p>
      </section>

      {/* Priorität / Risiko */}
      <section className="ui-section p-4">
        <h2 className="mb-1 font-medium">{t("financeReceivablesPlusAnalytics.sectionPriorityTitle")}</h2>
        <p className="mb-3 text-xs text-[var(--shell-text-muted)]">
          {t("financeReceivablesPlusAnalytics.priorityHint")}
        </p>
        <BarList
          items={priorityBands.map(({ band, count }) => {
            const priItems = items.filter((i) => priorityBandForRow(i) === band);
            return {
              label: priLabel(band),
              value: count,
              href: `${worklistBase}?priority=${band}`,
              tone: band === "high" ? ("warning" as const) : ("neutral" as const),
              hint: formatPlusOpenAmountsByCurrencyLine(sumOpenAmountsByCurrency(priItems), fmt.currency),
            };
          })}
          emptyLabel={t("financeReceivablesPlusAnalytics.emptyState")}
        />
        <p className="mt-2 text-xs text-[var(--shell-text-muted)]">
          {t("financeReceivablesPlusAnalytics.priorityDrilldownHint")}
        </p>
      </section>

      {/* Mahnfähige – Top-Liste */}
      <section className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/50 p-4">
        <h2 className="mb-1 font-medium text-[var(--status-warn-fg)]">
          {t("financeReceivablesPlusAnalytics.sectionDunningTitle")}
        </h2>
        <p className="mb-3 text-xs text-[var(--status-warn-fg)]">
          {t("financeReceivablesPlusAnalytics.sectionDunningHint")}
        </p>
        {dunningTop.length === 0 ? (
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("financeReceivablesPlusAnalytics.emptyDunning")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--status-warn-border)] text-left">
                  <th className="pb-2 pr-4 font-medium text-[var(--status-warn-fg)]">
                    {t("financeOpenItems.document")}
                  </th>
                  <th className="pb-2 pr-4 font-medium text-[var(--status-warn-fg)]">
                    {t("financeOpenItems.counterparty")}
                  </th>
                  <th className="pb-2 pr-4 font-medium text-[var(--status-warn-fg)]">
                    {t("financeOpenItems.daysOverdue")}
                  </th>
                  <th className="pb-2 pr-4 font-medium text-[var(--status-warn-fg)]">
                    {t("financeOpenItems.openAmount")}
                  </th>
                  <th className="pb-2 font-medium text-[var(--status-warn-fg)]">
                    {t("financeReceivablesPlusAnalytics.colWorklistShortcut")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {dunningTop.map((row) => (
                  <tr key={row.id} className="border-b border-[var(--status-warn-border)]">
                    <td className="py-2 pr-4">
                      <Link
                        href={Routes.finance.invoice(row.id)}
                        className="font-medium text-[var(--status-warn-fg)] underline"
                      >
                        {row.invoice_number ?? row.id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="py-2 pr-4">{row.customer_name ?? "—"}</td>
                    <td className="py-2 pr-4">{row.days_overdue}</td>
                    <td className="py-2 pr-4">{fmt.currency(row.open_amount_cents, row.currency_code)}</td>
                    <td className="py-2">
                      <Link
                        href={`${worklistBase}?q=${encodeURIComponent(row.invoice_number ?? row.id)}&dunning=1`}
                        className="text-xs font-medium text-[var(--status-warn-fg)] underline"
                      >
                        {t("financeReceivablesPlusAnalytics.filterInWorklist")}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Link
          href={`${worklistBase}?dunning=1`}
          className="mt-3 inline-block text-sm font-medium text-[var(--status-warn-fg)] underline"
        >
          {t("financeReceivablesPlusAnalytics.toDunningWorklist")}
        </Link>
      </section>
    </div>
  );
}
