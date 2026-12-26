import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import {
  appendApAccountsPayableListContext,
  parseApLiabilitiesSteeringQuery,
} from "@/lib/finance/ap-liabilities-steering-query";
import { loadApLiabilitiesSteeringData } from "@/lib/finance/ap-liabilities-steering-service";
import {
  buildApAgingBucketDrilldownUrl,
  buildApKpiDrilldownUrl,
} from "@/lib/finance/ap-kpi-service";
import type { AccountsPayableAgingBucket, AccountsPayableStatus } from "@/lib/finance/accounts-payable-types";
import { Routes } from "@/lib/routes";
import {
  ApLiabilitiesSteeringClient,
  type ApLiabilitiesSteeringViewData,
} from "./ApLiabilitiesSteeringClient";

const AP_STATUS_VALUES: AccountsPayableStatus[] = [
  "draft",
  "open",
  "partially_paid",
  "paid",
  "void",
];

const AP_STATUS_LABEL_KEY: Record<AccountsPayableStatus, string> = {
  draft: "financeAccountsPayable.statusDraft",
  open: "financeAccountsPayable.statusOpen",
  partially_paid: "financeAccountsPayable.statusPartiallyPaid",
  paid: "financeAccountsPayable.statusPaid",
  void: "financeAccountsPayable.statusVoid",
};

export default async function ApLiabilitiesSteeringPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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

  const raw = await searchParams;
  const sp = {
    asOf: typeof raw.asOf === "string" ? raw.asOf : undefined,
    procFrom: typeof raw.procFrom === "string" ? raw.procFrom : undefined,
    procTo: typeof raw.procTo === "string" ? raw.procTo : undefined,
    vendorId: typeof raw.vendorId === "string" ? raw.vendorId : undefined,
    legalEntityId: typeof raw.legalEntityId === "string" ? raw.legalEntityId : undefined,
    apStatus: typeof raw.apStatus === "string" ? raw.apStatus : undefined,
  };

  const query = parseApLiabilitiesSteeringQuery(sp);

  const [{ data: vendors }, { data: legalEntities }, regionalSettings, { t }] = await Promise.all([
    supabase
      .schema("finance")
      .from("vendors")
      .select("id, name, vendor_number")
      .eq("tenant_id", tenantId)
      .eq("status", "active")
      .order("name", { ascending: true })
      .limit(500),
    supabase
      .from("hr_core_legal_entities")
      .select("id, name")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(200),
    loadEffectiveRegionalSettings(supabase, tenantId),
    getServerTranslator(),
  ]);

  const data = await loadApLiabilitiesSteeringData(
    supabase,
    tenantId,
    query,
    regionalSettings.defaultCurrencyCode,
  );

  const fmt = regionalFormatters(regionalSettings);
  const displayCurrencyCode = regionalSettings.defaultCurrencyCode;
  const ctx = {
    vendorId: query.vendorId,
    legalEntityId: query.legalEntityId,
    asOf: query.asOf,
  };

  const agingLabels: Record<AccountsPayableAgingBucket, string> = {
    current: t("financeAccountsPayable.agingCurrent"),
    "1_30": t("financeAccountsPayable.aging1_30"),
    "31_60": t("financeAccountsPayable.aging31_60"),
    "61_90": t("financeAccountsPayable.aging61_90"),
    "90_plus": t("financeAccountsPayable.aging90_plus"),
  };

  const hrefOpenTotal = appendApAccountsPayableListContext(buildApKpiDrilldownUrl("open_liabilities"), ctx);
  const hrefDueToday = appendApAccountsPayableListContext(buildApKpiDrilldownUrl("due_today_liabilities"), ctx);
  const hrefOverdue = appendApAccountsPayableListContext(buildApKpiDrilldownUrl("overdue_liabilities"), ctx);
  const hrefNotDue = appendApAccountsPayableListContext(buildApKpiDrilldownUrl("not_due_liabilities"), ctx);
  const hrefNoDueDate = appendApAccountsPayableListContext(buildApKpiDrilldownUrl("no_due_date_liabilities"), ctx);

  const viewData: ApLiabilitiesSteeringViewData = {
    stockKpis: [
      {
        key: "open",
        label: t("financeApKpi.openLiabilities"),
        value: fmt.currency(data.stock.totalOpenMinor, displayCurrencyCode),
        href: hrefOpenTotal,
        tone: "default",
      },
      {
        key: "dueToday",
        label: t("financeApKpi.dueTodayLiabilities"),
        value: fmt.currency(data.stock.aggregates.dueTodayTotalMinor, displayCurrencyCode),
        href: hrefDueToday,
        tone: "default",
      },
      {
        key: "overdue",
        label: t("financeApKpi.overdueLiabilities"),
        value: fmt.currency(data.stock.aggregates.overdueTotalMinor, displayCurrencyCode),
        href: hrefOverdue,
        tone: data.stock.aggregates.overdueTotalMinor > 0 ? "warning" : "default",
      },
      {
        key: "notDue",
        label: t("financeApKpi.notDueLiabilities"),
        value: fmt.currency(data.stock.aggregates.openTotalMinor, displayCurrencyCode),
        href: hrefNotDue,
        tone: "default",
      },
      {
        key: "noDueDate",
        label: t("financeApKpi.noDueDateLiabilities"),
        value: fmt.currency(data.stock.aggregates.noDueDateTotalMinor, displayCurrencyCode),
        href: hrefNoDueDate,
        tone: "default",
      },
    ],
    aging: data.stock.aging.map((a) => ({
      bucket: a.bucket,
      label: agingLabels[a.bucket],
      amountLabel: fmt.currency(a.sumRemainingMinor, displayCurrencyCode),
      count: a.count,
      href: appendApAccountsPayableListContext(buildApAgingBucketDrilldownUrl(a.bucket), ctx),
    })),
    processCards: [
      {
        key: "planned",
        title: t("financeApLiabilitiesSteering.modulePlannedTitle"),
        body: t("financeApLiabilitiesSteering.modulePlannedBody"),
        extraHint: t("financeCashFlowFoundation.plannedOutflowProcessWindowHint"),
        amountLabel: fmt.currency(data.plannedOutflow.sumMinor, data.plannedOutflow.currencyCode),
        rowsLabel: t("financeApLiabilitiesSteering.moduleRows", { count: data.plannedOutflow.rowCount }),
        ctaHref: Routes.finance.vendorPaymentRuns,
        ctaLabel: t("financeApLiabilitiesSteering.ctaVendorRuns"),
        icon: "planned",
      },
      {
        key: "executed",
        title: t("financeApLiabilitiesSteering.moduleExecutedTitle"),
        body: t("financeApLiabilitiesSteering.moduleExecutedBody"),
        extraHint: t("financeApLiabilitiesSteering.moduleExecutedScope"),
        amountLabel: fmt.currency(data.executedOutflow.sumMinor, data.executedOutflow.currencyCode),
        rowsLabel: t("financeApLiabilitiesSteering.moduleRows", { count: data.executedOutflow.rowCount }),
        ctaHref: Routes.finance.vendorPaymentReporting,
        ctaLabel: t("financeApLiabilitiesSteering.ctaReporting"),
        icon: "executed",
      },
      {
        key: "expenses",
        title: t("financeApLiabilitiesSteering.moduleExpensesTitle"),
        body: t("financeApLiabilitiesSteering.moduleExpensesBody"),
        amountLabel: fmt.currency(data.expensesRecorded.sumMinor, data.expensesRecorded.currencyCode),
        rowsLabel: t("financeApLiabilitiesSteering.moduleRows", { count: data.expensesRecorded.rowCount }),
        ctaHref: Routes.finance.expenseReceipts,
        ctaLabel: t("financeApLiabilitiesSteering.ctaExpenseReceipts"),
        icon: "expenses",
      },
    ],
  };

  const vendorFilterOptions = [
    { value: "", label: t("financeApLiabilitiesSteering.filterAll") },
    ...(vendors ?? []).map((v) => ({
      value: v.id,
      label: `${v.vendor_number ? `${v.vendor_number} · ` : ""}${v.name}`,
    })),
  ];

  const legalEntityFilterOptions = [
    { value: "", label: t("financeApLiabilitiesSteering.filterAll") },
    ...(legalEntities ?? []).map((e) => ({
      value: e.id,
      label: e.name ?? e.id,
    })),
  ];

  const apStatusFilterOptions = [
    { value: "", label: t("financeApLiabilitiesSteering.filterAll") },
    ...AP_STATUS_VALUES.map((s) => ({
      value: s,
      label: t(AP_STATUS_LABEL_KEY[s]),
    })),
  ];

  return (
    <ApLiabilitiesSteeringClient
      data={viewData}
      query={query}
      vendorFilterOptions={vendorFilterOptions}
      legalEntityFilterOptions={legalEntityFilterOptions}
      apStatusFilterOptions={apStatusFilterOptions}
    />
  );
}
