"use client";

import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  Bell,
  Clock,
  FileText,
  Landmark,
  Receipt,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { useT } from "@/i18n/useT";
import type { AgingBucket } from "@/lib/finance/open-items-service";
import { partnersCustomersHubUrl } from "@/lib/finance/partners-customers-hub-url";
import { Routes } from "@/lib/routes";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CELL_MONO_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
  LIST_TABLE_WIDTH_CLASS,
} from "@/lib/ui/list-table-patterns";
import {
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_CLASS,
  OVERVIEW_TABLE_PANEL_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { cn } from "@/lib/utils";

export type FinanceOverviewData = {
  openItemsCount: number;
  overdueCount: number;
  openItemsSumLabel: string;
  overdueSumLabel: string;
  paymentsCount30d: number;
  paymentsSum30dLabel: string;
  dunningEligibleCount: number;
  dunningNoticesCount: number;
  vendorRunsDraft: number;
  vendorRunsValidated: number;
  vendorRunsExported: number;
  vendorRunsTotal: number;
  paymentsHref30d: string;
  overdueItems: {
    id: string;
    invoiceLabel: string;
    customerName: string | null;
    dueDate: string | null;
    daysOverdue: number;
    amountLabel: string;
  }[];
  dunningEligibleItems: {
    id: string;
    invoiceLabel: string;
    customerName: string | null;
    dueDate: string | null;
    daysOverdue: number;
    amountLabel: string;
  }[];
  agingBuckets: { bucket: AgingBucket; count: number; amountLabel: string }[];
  recentPayments: {
    id: string;
    paidAt: string;
    customerName: string;
    invoiceId: string | null;
    invoiceLabel: string | null;
    amountLabel: string;
  }[];
  topCustomers: { customerId: string; customerName: string; openCount: number; amountLabel: string }[];
};

type Props = {
  data: FinanceOverviewData;
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";
const KPI_GRID_CLASS = "mt-2 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4";

const OVERVIEW_NUM_HEAD_CLASS =
  "min-w-[6.5rem] w-[6.5rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";
const OVERVIEW_NUM_HEAD_WIDE_CLASS =
  "min-w-[8.5rem] w-[8.5rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";

const AGING_LABEL_KEYS: Record<AgingBucket, string> = {
  current: "financeOpenItems.agingCurrent",
  "1_30": "financeOpenItems.aging1_30",
  "31_60": "financeOpenItems.aging31_60",
  "61_90": "financeOpenItems.aging61_90",
  "90_plus": "financeOpenItems.aging90_plus",
};

export function FinanceOverviewClient({ data }: Props) {
  const t = useT();

  const openItemsHref = Routes.finance.openItems;
  const openOverdueHref = `${Routes.finance.openItems}?overdue=1`;
  const openDunningHref = `${Routes.finance.openItems}?dunning=1`;

  const receivablesKpis = [
    {
      key: "openItems",
      label: t("finance.overview.kpi.openItemsCount"),
      value: String(data.openItemsCount),
      icon: FileText,
      tone: "default" as const,
      href: openItemsHref,
    },
    {
      key: "overdue",
      label: t("finance.overview.kpi.openItemsOverdueCount"),
      value: String(data.overdueCount),
      icon: AlertTriangle,
      tone: data.overdueCount > 0 ? ("warning" as const) : ("default" as const),
      href: openOverdueHref,
    },
    {
      key: "openSum",
      label: t("finance.overview.kpi.openItemsSum"),
      value: data.openItemsSumLabel,
      icon: Wallet,
      tone: "default" as const,
      href: openItemsHref,
    },
    {
      key: "overdueSum",
      label: t("finance.overview.kpi.openItemsOverdueSum"),
      value: data.overdueSumLabel,
      icon: Receipt,
      tone: data.overdueCount > 0 ? ("warning" as const) : ("default" as const),
      href: openOverdueHref,
    },
  ];

  const cashKpis = [
    {
      key: "paymentsCount",
      label: t("finance.overview.kpi.paymentsLast30Days"),
      value: String(data.paymentsCount30d),
      icon: Banknote,
      tone: "default" as const,
      href: data.paymentsHref30d,
    },
    {
      key: "paymentsSum",
      label: t("finance.overview.kpi.paymentsSumLast30Days"),
      value: data.paymentsSum30dLabel,
      icon: Landmark,
      tone: "default" as const,
      href: data.paymentsHref30d,
    },
    {
      key: "dunningEligible",
      label: t("finance.overview.steering.modules.dunningEligible"),
      value: String(data.dunningEligibleCount),
      icon: Bell,
      tone: data.dunningEligibleCount > 0 ? ("warning" as const) : ("default" as const),
      href: openDunningHref,
    },
    {
      key: "dunningNotices",
      label: t("finance.overview.kpi.openDunning"),
      value: String(data.dunningNoticesCount),
      icon: Bell,
      tone: data.dunningNoticesCount > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.finance.dunning,
    },
  ];

  const vendorRunRows = [
    {
      key: "draft",
      label: t("finance.overview.kpi.vendorPaymentRunsDraft"),
      count: data.vendorRunsDraft,
      href: Routes.finance.vendorPaymentRuns,
    },
    {
      key: "validated",
      label: t("finance.overview.kpi.vendorPaymentRunsValidated"),
      count: data.vendorRunsValidated,
      href: Routes.finance.vendorPaymentRuns,
    },
    {
      key: "exported",
      label: t("finance.overview.kpi.vendorPaymentRunsExported"),
      count: data.vendorRunsExported,
      href: Routes.finance.vendorPaymentRuns,
    },
    {
      key: "total",
      label: t("finance.overview.kpi.vendorPaymentRunsTotal"),
      count: data.vendorRunsTotal,
      href: Routes.finance.vendorPaymentRuns,
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle title={t("finance.overview.title")} description={t("finance.overview.subtitle")} />

      <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="finance-dashboard-kpi-strip">
        <h2
          id="finance-dashboard-kpi-strip"
          className="text-sm font-semibold text-[var(--shell-text-primary)]"
        >
          {t("finance.dashboard.kpiStripTitle")}
        </h2>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">{t("finance.dashboard.kpiReceivablesTitle")}</h3>
          <div className={KPI_GRID_CLASS}>
            {receivablesKpis.map(({ key: kpiKey, ...kpi }) => (
              <FinanceKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">{t("finance.dashboard.kpiCashTitle")}</h3>
          <div className={KPI_GRID_CLASS}>
            {cashKpis.map(({ key: kpiKey, ...kpi }) => (
              <FinanceKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <OpenItemsTable
          title={t("finance.overview.focus.overdueOpenItemsTitle")}
          icon={AlertTriangle}
          emptyLabel={t("finance.overview.empty.noOverdue")}
          rows={data.overdueItems}
          viewAllHref={openOverdueHref}
          viewAllLabel={t("finance.overview.focus.viewAll")}
        />
        <OpenItemsTable
          title={t("finance.dashboard.dunningEligibleTitle")}
          icon={Bell}
          emptyLabel={t("finance.dashboard.emptyDunningEligible")}
          rows={data.dunningEligibleItems}
          viewAllHref={openDunningHref}
          viewAllLabel={t("finance.overview.focus.viewAll")}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <FinanceTablePanel title={t("finance.dashboard.agingTitle")} icon={Clock}>
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("financeOpenItems.aging")}</AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("finance.dashboard.colCount")}</AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_WIDE_CLASS}>
                  {t("finance.dashboard.colAmount")}
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.agingBuckets.every((row) => row.count === 0) ? (
                <AppTableEmptyRow colSpan={3}>{t("common.noResults")}</AppTableEmptyRow>
              ) : (
                data.agingBuckets.map((row) => (
                  <TableRow key={row.bucket}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link
                        href={`${Routes.finance.openItems}?aging=${row.bucket}`}
                        className={LIST_TABLE_PRIMARY_LINK_CLASS}
                      >
                        {t(AGING_LABEL_KEYS[row.bucket])}
                      </Link>
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right tabular-nums")}>
                      {row.count}
                    </AppTableCell>
                    <AppTableCell
                      className={cn(
                        LIST_TABLE_CELL_CLASS,
                        "text-right font-medium tabular-nums",
                        (row.bucket === "61_90" || row.bucket === "90_plus") &&
                          row.count > 0 &&
                          "text-[var(--status-warn-fg)]",
                      )}
                    >
                      {row.amountLabel}
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </FinanceTablePanel>

        <FinanceTablePanel
          title={t("finance.dashboard.recentPaymentsTitle")}
          icon={Banknote}
          viewAllHref={data.paymentsHref30d}
          viewAllLabel={t("finance.overview.focus.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>
                  {t("financePayments.paymentDate")}
                </AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t("financePayments.counterparty")}
                </AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t("financePayments.invoiceRef")}
                </AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_WIDE_CLASS}>
                  {t("financePayments.amount")}
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.recentPayments.length === 0 ? (
                <AppTableEmptyRow colSpan={4}>{t("financePayments.noItems")}</AppTableEmptyRow>
              ) : (
                data.recentPayments.map((row) => (
                  <TableRow key={row.id}>
                    <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.paidAt}</AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="block truncate">{row.customerName}</span>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      {row.invoiceId && row.invoiceLabel ? (
                        <Link
                          href={Routes.finance.invoice(row.invoiceId)}
                          className={LIST_TABLE_PRIMARY_LINK_CLASS}
                        >
                          {row.invoiceLabel}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right font-medium tabular-nums")}>
                      {row.amountLabel}
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </FinanceTablePanel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <FinanceTablePanel
          title={t("finance.dashboard.topCustomersTitle")}
          icon={Users}
          viewAllHref={Routes.finance.openItems}
          viewAllLabel={t("finance.overview.focus.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t("finance.dashboard.colCustomer")}
                </AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>
                  {t("finance.dashboard.colOpenCount")}
                </AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_WIDE_CLASS}>
                  {t("finance.dashboard.colAmount")}
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.topCustomers.length === 0 ? (
                <AppTableEmptyRow colSpan={3}>
                  <Link href={partnersCustomersHubUrl()} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {t("common.noResults")}
                  </Link>
                </AppTableEmptyRow>
              ) : (
                data.topCustomers.map((row) => (
                  <TableRow key={row.customerId}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link
                        href={partnersCustomersHubUrl({ customerId: row.customerId })}
                        className={LIST_TABLE_PRIMARY_LINK_CLASS}
                      >
                        {row.customerName}
                      </Link>
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right tabular-nums")}>
                      {row.openCount}
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right font-medium tabular-nums")}>
                      {row.amountLabel}
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </FinanceTablePanel>

        <FinanceTablePanel title={t("finance.overview.focus.vendorPaymentsTitle")} icon={Truck}>
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t("finance.dashboard.colStatus")}
                </AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>
                  {t("finance.dashboard.colCount")}
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {vendorRunRows.map((row) => (
                <TableRow key={row.key}>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                      {row.label}
                    </Link>
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right tabular-nums")}>
                    {row.count}
                  </AppTableCell>
                </TableRow>
              ))}
            </TableBody>
          </AppTable>
        </FinanceTablePanel>
      </div>
    </div>
  );
}

function OpenItemsTable({
  title,
  icon,
  emptyLabel,
  rows,
  viewAllHref,
  viewAllLabel,
}: {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  emptyLabel: string;
  rows: FinanceOverviewData["overdueItems"];
  viewAllHref: string;
  viewAllLabel: string;
}) {
  const t = useT();

  return (
    <FinanceTablePanel title={title} icon={icon} viewAllHref={viewAllHref} viewAllLabel={viewAllLabel}>
      <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
        <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
          <TableRow>
            <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("finance.dashboard.colInvoice")}</AppTableHead>
            <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("finance.dashboard.colCustomer")}</AppTableHead>
            <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("finance.dashboard.colDaysOverdue")}</AppTableHead>
            <AppTableHead className={OVERVIEW_NUM_HEAD_WIDE_CLASS}>{t("finance.dashboard.colAmount")}</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <AppTableEmptyRow colSpan={4}>{emptyLabel}</AppTableEmptyRow>
          ) : (
            rows.map((row) => (
              <TableRow key={row.id}>
                <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                  <Link href={Routes.finance.invoice(row.id)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {row.invoiceLabel}
                  </Link>
                </AppTableCell>
                <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                  <span className="block truncate text-muted-foreground">{row.customerName ?? "—"}</span>
                </AppTableCell>
                <AppTableCell
                  className={cn(
                    LIST_TABLE_CELL_CLASS,
                    "text-right tabular-nums",
                    row.daysOverdue > 0 && "font-medium text-[var(--status-warn-fg)]",
                  )}
                >
                  {row.daysOverdue > 0 ? row.daysOverdue : "—"}
                </AppTableCell>
                <AppTableCell
                  className={cn(
                    LIST_TABLE_CELL_CLASS,
                    "text-right font-medium tabular-nums text-[var(--status-warn-fg)]",
                  )}
                >
                  {row.amountLabel}
                </AppTableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </AppTable>
    </FinanceTablePanel>
  );
}

function FinanceKpiCard({
  label,
  value,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: "default" | "warning";
  href?: string;
}) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="ui-stat-card-label line-clamp-2">{label}</span>
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </div>
      <p
        className={cn(
          "ui-stat-card-value mt-2 text-xl leading-none",
          tone === "warning" && "text-[var(--status-warn-fg)]",
        )}
      >
        {value}
      </p>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cn(KPI_CARD_CLASS, "cursor-pointer no-underline")}>
        {content}
      </Link>
    );
  }

  return <div className={KPI_CARD_CLASS}>{content}</div>;
}

function FinanceTablePanel({
  title,
  icon: Icon,
  children,
  viewAllHref,
  viewAllLabel,
}: {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: ReactNode;
  viewAllHref?: string;
  viewAllLabel?: string;
}) {
  return (
    <section className={OVERVIEW_TABLE_PANEL_CLASS}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <h2 className="truncate text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h2>
        </div>
        {viewAllHref && viewAllLabel ? (
          <Link href={viewAllHref} className={shellInlineLinkClasses("shrink-0 text-xs")}>
            {viewAllLabel}
          </Link>
        ) : null}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
