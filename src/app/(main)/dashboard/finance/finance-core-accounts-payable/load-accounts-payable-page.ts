import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { parseAccountsPayableListQuery } from "@/lib/finance/ap-kpi-service";
import {
  accountsPayableOpenCurrencyCodes,
  getAccountsPayableAggregates,
  getAccountsPayableAgingSummary,
  listAccountsPayableItems,
} from "@/lib/finance/accounts-payable-service";
import { loadProjectLabelsByIds } from "@/lib/finance/finance-project-allocation-tenant";
import type {
  AccountsPayableAgingBucket,
  AccountsPayableAggregates,
  AccountsPayableAgingSummary,
  AccountsPayableRow,
  AccountsPayableStatus,
} from "@/lib/finance/accounts-payable-types";
import type { AccountsPayablePageQuery } from "@/lib/finance/accounts-payable-page-query";
import {
  buildApColumnFilterOptions,
  type ApColumnFilterOption,
} from "@/lib/finance/accounts-payable-client-query";

export type AccountsPayablePageData = {
  items: AccountsPayableRow[];
  aggregates: AccountsPayableAggregates;
  aging: AccountsPayableAgingSummary[];
  query: AccountsPayablePageQuery;
  projectLabels: Record<string, string>;
  displayCurrencyCode: string;
  currencyMixed: boolean;
  statusLabels: Record<AccountsPayableStatus, string>;
  agingLabels: Record<AccountsPayableAgingBucket, string>;
  vendorFilterOptions: ApColumnFilterOption[];
  projectFilterOptions: ApColumnFilterOption[];
  invoiceFilterOptions: ApColumnFilterOption[];
  kpiFormatted: {
    notDue: string;
    dueToday: string;
    overdue: string;
    noDueDate: string;
    notDueCount: number;
    dueTodayCount: number;
    overdueCount: number;
    noDueDateCount: number;
  };
};

export async function loadAccountsPayablePageData(
  searchParams: {
    q?: string;
    status?: string;
    apOpen?: string;
    apDueSlice?: string;
    apAging?: string;
    vendorId?: string;
    projectId?: string;
    vendorInvoiceQ?: string;
    sort?: string;
    order?: string;
    legalEntityId?: string;
    asOf?: string;
  },
  tenantId: string,
): Promise<AccountsPayablePageData> {
  const supabase = await createClient();
  const { t } = await getServerTranslator();

  const listQuery = parseAccountsPayableListQuery({
    apOpen: searchParams.apOpen,
    apDueSlice: searchParams.apDueSlice,
    apAging: searchParams.apAging,
  });
  const openLiabilityOnly =
    listQuery.openLiabilityOnly || Boolean(listQuery.dueSlice || listQuery.agingBucket);

  const validStatuses: AccountsPayableStatus[] = [
    "draft",
    "open",
    "partially_paid",
    "paid",
    "void",
  ];
  const statusParam = searchParams.status as AccountsPayableStatus | undefined;
  const statusFilter =
    statusParam && validStatuses.includes(statusParam) ? statusParam : undefined;

  const asOf =
    searchParams.asOf?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.asOf.trim())
      ? searchParams.asOf.trim()
      : undefined;

  const sortParam = searchParams.sort;
  const validSorts = ["remaining", "vendor", "dueDate", "invoiceNumber"] as const;
  const sort = validSorts.includes(sortParam as (typeof validSorts)[number])
    ? (sortParam as (typeof validSorts)[number])
    : undefined;
  const order = searchParams.order === "desc" ? "desc" : searchParams.order === "asc" ? "asc" : undefined;

  const pageQuery: AccountsPayablePageQuery = {
    q: searchParams.q?.trim() || undefined,
    status: statusFilter,
    apOpen: openLiabilityOnly || undefined,
    apDueSlice: listQuery.dueSlice,
    apAging: listQuery.agingBucket,
    vendorId: searchParams.vendorId,
    projectId: searchParams.projectId,
    vendorInvoiceQ: searchParams.vendorInvoiceQ?.trim() || undefined,
    sort,
    order,
    legalEntityId: searchParams.legalEntityId,
    asOf,
  };

  const filters = {
    search: pageQuery.q,
    status: statusFilter,
    limit: 500,
    openLiabilityOnly,
    dueSlice: listQuery.dueSlice,
    agingBucket: listQuery.agingBucket,
    vendorId: pageQuery.vendorId,
    projectId: pageQuery.projectId,
    vendorInvoiceQ: pageQuery.vendorInvoiceQ,
    legalEntityId: pageQuery.legalEntityId,
    evaluationDate: asOf,
  };

  const optionFilters = {
    ...filters,
    vendorId: undefined,
    projectId: undefined,
    vendorInvoiceQ: undefined,
  };

  const aggregateOpts = {
    evaluationDate: asOf,
    vendorId: pageQuery.vendorId,
    legalEntityId: pageQuery.legalEntityId,
    status: statusFilter,
  };

  const [items, optionItems, aggregates, aging, regionalSettings, kpiRows] = await Promise.all([
    listAccountsPayableItems(supabase, tenantId, filters),
    listAccountsPayableItems(supabase, tenantId, optionFilters),
    getAccountsPayableAggregates(supabase, tenantId, aggregateOpts),
    getAccountsPayableAgingSummary(supabase, tenantId, aggregateOpts),
    loadEffectiveRegionalSettings(supabase, tenantId),
    listAccountsPayableItems(supabase, tenantId, {
      limit: 5000,
      vendorId: pageQuery.vendorId,
      legalEntityId: pageQuery.legalEntityId,
      status: statusFilter,
      evaluationDate: asOf,
    }),
  ]);

  const apProjectIds = [
    ...new Set(
      [...items, ...optionItems].map((r) => r.projectId).filter((x): x is string => Boolean(x)),
    ),
  ];
  const apProjectLabelsMap = await loadProjectLabelsByIds(supabase, tenantId, apProjectIds);
  const projectLabels = Object.fromEntries(apProjectLabelsMap);

  const fmt = regionalFormatters(regionalSettings);
  const currencyCodes = accountsPayableOpenCurrencyCodes(kpiRows);
  const currencyMixed = currencyCodes.length > 1;
  const displayCurrencyCode = currencyMixed
    ? regionalSettings.defaultCurrencyCode
    : (currencyCodes[0] ?? regionalSettings.defaultCurrencyCode);
  const formatKpi = (minor: number) => (currencyMixed ? "—" : fmt.currency(minor, displayCurrencyCode));

  const agingLabels: Record<AccountsPayableAgingBucket, string> = {
    current: t("financeAccountsPayable.agingCurrent"),
    "1_30": t("financeAccountsPayable.aging1_30"),
    "31_60": t("financeAccountsPayable.aging31_60"),
    "61_90": t("financeAccountsPayable.aging61_90"),
    "90_plus": t("financeAccountsPayable.aging90_plus"),
  };

  const statusLabels: Record<AccountsPayableStatus, string> = {
    draft: t("financeAccountsPayable.statusDraft"),
    open: t("financeAccountsPayable.statusOpen"),
    partially_paid: t("financeAccountsPayable.statusPartiallyPaid"),
    paid: t("financeAccountsPayable.statusPaid"),
    void: t("financeAccountsPayable.statusVoid"),
  };

  const columnFilterOptions = buildApColumnFilterOptions(
    optionItems,
    projectLabels,
    t("financeAccountsPayable.projectNotAllocated"),
  );

  return {
    items,
    aggregates,
    aging,
    query: pageQuery,
    projectLabels,
    displayCurrencyCode,
    currencyMixed,
    statusLabels,
    agingLabels,
    vendorFilterOptions: columnFilterOptions.vendors,
    projectFilterOptions: columnFilterOptions.projects,
    invoiceFilterOptions: columnFilterOptions.invoices,
    kpiFormatted: {
      notDue: formatKpi(aggregates.openTotalMinor),
      dueToday: formatKpi(aggregates.dueTodayTotalMinor),
      overdue: formatKpi(aggregates.overdueTotalMinor),
      noDueDate: formatKpi(aggregates.noDueDateTotalMinor),
      notDueCount: aggregates.openCount,
      dueTodayCount: aggregates.dueTodayCount,
      overdueCount: aggregates.overdueCount,
      noDueDateCount: aggregates.noDueDateCount,
    },
  };
}
