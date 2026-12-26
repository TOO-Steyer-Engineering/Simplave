import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import {
  aggregateOpenAmountCentsByCurrency,
  formatOpenAmountMinorAggregateForDisplay,
} from "@/lib/finance/finance-currency-aggregation";
import { getFinanceOverviewAggregates } from "@/lib/finance/finance-overview-aggregates";
import {
  aggregateAgingBucketsFromItems,
  getDunningEligibleAggregatesForFilters,
  getOpenItemsAggregatesForFilters,
  listOpenItems,
  type OpenItemRow,
} from "@/lib/finance/open-items-service";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import {
  FinanceOverviewClient,
  type FinanceOverviewData,
} from "./FinanceOverviewClient";

function formatOpenItemsSum(
  fmt: ReturnType<typeof regionalFormatters>,
  count: number,
  sumCents: number | null | undefined,
  byCurrency: { currencyCode: string; sumOpenMinor: number }[],
  displayCurrencyCode: string,
): string {
  if (count === 0) return "–";
  if (sumCents != null) {
    return fmt.currency(sumCents, byCurrency[0]?.currencyCode ?? displayCurrencyCode);
  }
  return (
    byCurrency
      .filter((s) => s.sumOpenMinor > 0)
      .map((s) => fmt.currency(s.sumOpenMinor, s.currencyCode))
      .join(" · ") || "–"
  );
}

function buildTopCustomers(
  items: OpenItemRow[],
  fmt: ReturnType<typeof regionalFormatters>,
  limit: number,
): FinanceOverviewData["topCustomers"] {
  const byCustomer = new Map<string, { customerId: string; name: string; rows: OpenItemRow[] }>();
  for (const item of items) {
    const cur = byCustomer.get(item.customer_id) ?? {
      customerId: item.customer_id,
      name: item.customer_name ?? item.customer_id.slice(0, 8),
      rows: [],
    };
    cur.rows.push(item);
    byCustomer.set(item.customer_id, cur);
  }

  return [...byCustomer.values()]
    .map(({ customerId, name, rows }) => ({
      customerId,
      customerName: name,
      openCount: rows.length,
      amountLabel: formatOpenAmountMinorAggregateForDisplay(
        aggregateOpenAmountCentsByCurrency(rows),
        (minor, code) => fmt.currency(minor, code),
      ),
    }))
    .sort((a, b) => b.openCount - a.openCount)
    .slice(0, limit);
}

export async function FinanceOverviewPanel() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const paymentsHref30d = Routes.finance.payments;

  const regionalSettings = await loadEffectiveRegionalSettings(supabase, tenantId);
  const displayCurrencyCode = regionalSettings.defaultCurrencyCode;

  const [
    aggregates,
    openItemsAgg,
    dunningEligibleAgg,
    openItemsForBreakdown,
    overdueSample,
    dunningSample,
    recentPaymentsRes,
  ] = await Promise.all([
    getFinanceOverviewAggregates(supabase, tenantId),
    getOpenItemsAggregatesForFilters(supabase, tenantId, {}),
    getDunningEligibleAggregatesForFilters(supabase, tenantId, {}),
    listOpenItems(supabase, tenantId, { limit: 2000 }),
    listOpenItems(supabase, tenantId, { overdueOnly: true, limit: 8 }),
    listOpenItems(supabase, tenantId, { dunningEligibleOnly: true, limit: 8 }),
    supabase
      .from("finance_payments")
      .select(
        "id, amount, currency_code, status, paid_at, reference, finance_invoices(id, invoice_number, finance_customers(name))",
      )
      .eq("tenant_id", tenantId)
      .eq("status", "succeeded")
      .gte("paid_at", thirtyDaysAgo)
      .lte("paid_at", `${today}T23:59:59.999Z`)
      .order("paid_at", { ascending: false })
      .limit(8),
  ]);

  const fmt = regionalFormatters(regionalSettings);

  const openItemsSumLabel = formatOpenItemsSum(
    fmt,
    openItemsAgg.openCount,
    openItemsAgg.sumOpenCents,
    openItemsAgg.byCurrency.map((s) => ({ currencyCode: s.currencyCode, sumOpenMinor: s.sumOpenMinor })),
    displayCurrencyCode,
  );

  const overdueSumLabel =
    openItemsAgg.overdueCount === 0
      ? "–"
      : openItemsAgg.sumOverdueCents != null
        ? fmt.currency(
            openItemsAgg.sumOverdueCents,
            openItemsAgg.byCurrency[0]?.currencyCode ?? displayCurrencyCode,
          )
        : openItemsAgg.byCurrency
            .filter((s) => s.sumOverdueMinor > 0)
            .map((s) => fmt.currency(s.sumOverdueMinor, s.currencyCode))
            .join(" · ") || "–";

  const paymentsSum30dLabel =
    aggregates.payments.countLast30Days === 0
      ? "–"
      : fmt.currency(aggregates.payments.sumLast30DaysCents, displayCurrencyCode);

  const agingBuckets = aggregateAgingBucketsFromItems(openItemsForBreakdown).map((row) => ({
    bucket: row.bucket,
    count: row.count,
    amountLabel: formatOpenAmountMinorAggregateForDisplay(row, (minor, code) =>
      fmt.currency(minor, code),
    ),
  }));

  type PaymentRow = {
    id: string;
    amount: number | null;
    currency_code: string | null;
    paid_at: string | null;
    reference: string | null;
    finance_invoices:
      | { id: string; invoice_number: string | null; finance_customers: { name: string | null } | null }
      | { id: string; invoice_number: string | null; finance_customers: { name: string | null } | null }[]
      | null;
  };

  const recentPayments = ((recentPaymentsRes.data ?? []) as unknown as PaymentRow[]).map((row) => {
    const inv = Array.isArray(row.finance_invoices)
      ? row.finance_invoices[0]
      : row.finance_invoices;
    const amountCents = Math.round((row.amount ?? 0) * 100);
    return {
      id: row.id,
      paidAt: row.paid_at?.slice(0, 10) ?? "—",
      customerName: inv?.finance_customers?.name ?? row.reference ?? "—",
      invoiceId: inv?.id ?? null,
      invoiceLabel: inv?.invoice_number ?? null,
      amountLabel: fmt.currency(amountCents, row.currency_code ?? displayCurrencyCode),
    };
  });

  const data: FinanceOverviewData = {
    openItemsCount: openItemsAgg.openCount,
    overdueCount: openItemsAgg.overdueCount,
    openItemsSumLabel,
    overdueSumLabel,
    paymentsCount30d: aggregates.payments.countLast30Days,
    paymentsSum30dLabel,
    dunningEligibleCount: dunningEligibleAgg.eligibleCount,
    dunningNoticesCount: aggregates.dunning.openCount,
    vendorRunsDraft: aggregates.vendorPaymentRuns.draftCount,
    vendorRunsValidated: aggregates.vendorPaymentRuns.validatedCount,
    vendorRunsExported: aggregates.vendorPaymentRuns.exportedCount,
    vendorRunsTotal: aggregates.vendorPaymentRuns.totalRuns,
    paymentsHref30d,
    overdueItems: overdueSample.map((row) => ({
      id: row.id,
      invoiceLabel: row.invoice_number ?? row.id.slice(0, 8),
      customerName: row.customer_name,
      dueDate: row.due_date,
      daysOverdue: row.days_overdue,
      amountLabel: fmt.currency(row.open_amount_cents, row.currency_code),
    })),
    dunningEligibleItems: dunningSample.map((row) => ({
      id: row.id,
      invoiceLabel: row.invoice_number ?? row.id.slice(0, 8),
      customerName: row.customer_name,
      dueDate: row.due_date,
      daysOverdue: row.days_overdue,
      amountLabel: fmt.currency(row.open_amount_cents, row.currency_code),
    })),
    agingBuckets,
    recentPayments,
    topCustomers: buildTopCustomers(openItemsForBreakdown, fmt, 8),
  };

  return <FinanceOverviewClient data={data} />;
}
