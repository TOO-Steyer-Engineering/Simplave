"use client";

import type { ComponentType } from "react";
import Link from "next/link";
import { FileText, Package, Receipt } from "lucide-react";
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
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
} from "@/lib/ui/list-table-patterns";
import {
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_TABLE_PANEL_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { vertriebCanonicalHref } from "@/lib/nav/module-hub-tabs";
import { STAT_CARD_VALUE_BASE_CLASS, statCardValueSizeClass } from "@/lib/ui/stat-card-value-size";
import { cn } from "@/lib/utils";

export type AuftragDashboardData = {
  openOffersCount: number;
  staleOffersCount: number;
  openOrdersCount: number;
  openInvoicesCount: number;
  overdueInvoicesCount: number;
  pipelineValueMinor: number;
  recentOffers: Array<{ id: string; label: string; status: string; valueMinor: number }>;
  recentOrders: Array<{ id: string; label: string; status: string; valueMinor: number }>;
  recentInvoices: Array<{ id: string; label: string; status: string; valueMinor: number }>;
};

type Props = {
  data: AuftragDashboardData;
};

const KPI_CARD_CLASS =
  "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] min-w-0 flex-col justify-between";

function AuftragKpiCard({
  label,
  value,
  icon: Icon,
  tone = "default",
  href,
}: {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string }>;
  tone?: "default" | "warning";
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[var(--shell-text-secondary)]">{label}</span>
        <Icon className="size-4 shrink-0 text-[var(--shell-text-secondary)]" aria-hidden />
      </div>
      <span
        className={cn(
          STAT_CARD_VALUE_BASE_CLASS,
          statCardValueSizeClass(value, "emphasis"),
          tone === "warning" ? "text-[var(--status-warn-fg)]" : "text-[var(--shell-text-primary)]",
        )}
      >
        {value}
      </span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cn(KPI_CARD_CLASS, "transition-colors hover:border-[var(--shell-border)]")}>
        {body}
      </Link>
    );
  }

  return <div className={KPI_CARD_CLASS}>{body}</div>;
}

function RecentTable({
  title,
  rows,
  hrefForRow,
}: {
  title: string;
  rows: Array<{ id: string; label: string; status: string; valueMinor: number }>;
  hrefForRow: (id: string) => string;
}) {
  const t = useT();
  const fmt = useRegionalFormatters();

  return (
    <section className={OVERVIEW_TABLE_PANEL_CLASS}>
      <h3 className="mb-3 text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h3>
      <AppTable>
        <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
          <TableRow>
            <AppTableHead className={LIST_TABLE_HEAD_CLASS}>#</AppTableHead>
            <AppTableHead className={LIST_TABLE_HEAD_CLASS}>Status</AppTableHead>
            <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "w-28")}>
              Betrag
            </AppTableHead>
          </TableRow>
        </AppTableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <AppTableEmptyRow colSpan={3}>{t("common.noResults")}</AppTableEmptyRow>
          ) : (
            rows.map((row) => (
              <TableRow key={row.id}>
                <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                  <Link href={hrefForRow(row.id)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {row.label}
                  </Link>
                </AppTableCell>
                <AppTableCell className={LIST_TABLE_CELL_CLASS}>{row.status}</AppTableCell>
                <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                  {fmt.currency(row.valueMinor)}
                </AppTableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </AppTable>
    </section>
  );
}

export function AuftragDashboardClient({ data }: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();

  const kpis = [
    {
      key: "openOffers",
      label: t("crm.dashboard.openOffers"),
      value: String(data.openOffersCount),
      icon: FileText,
      href: vertriebCanonicalHref("offers"),
    },
    {
      key: "staleOffers",
      label: t("crm.dashboard.staleOffers"),
      value: String(data.staleOffersCount),
      icon: FileText,
      tone: data.staleOffersCount > 0 ? ("warning" as const) : ("default" as const),
      href: vertriebCanonicalHref("offers"),
    },
    {
      key: "openOrders",
      label: t("finance.sales.dashboard.openOrders"),
      value: String(data.openOrdersCount),
      icon: Package,
      href: vertriebCanonicalHref("orders"),
    },
    {
      key: "openInvoices",
      label: t("finance.sales.dashboard.openInvoices"),
      value: String(data.openInvoicesCount),
      icon: Receipt,
      href: vertriebCanonicalHref("invoices"),
    },
    {
      key: "overdueInvoices",
      label: t("finance.sales.dashboard.overdueInvoices"),
      value: String(data.overdueInvoicesCount),
      icon: Receipt,
      tone: data.overdueInvoicesCount > 0 ? ("warning" as const) : ("default" as const),
      href: vertriebCanonicalHref("invoices"),
    },
    {
      key: "pipelineValue",
      label: t("finance.sales.dashboard.pipelineValue"),
      value: fmt.currency(data.pipelineValueMinor),
      icon: FileText,
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle title={t("finance.sales.dashboard.title")} />

      <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="auftrag-dashboard-kpi-strip">
        <h2
          id="auftrag-dashboard-kpi-strip"
          className="text-sm font-semibold text-[var(--shell-text-primary)]"
        >
          {t("finance.sales.dashboard.kpiStripTitle")}
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {kpis.map(({ key, ...kpi }) => (
            <AuftragKpiCard key={key} {...kpi} />
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-3">
        <RecentTable
          title={t("nav.offers")}
          rows={data.recentOffers}
          hrefForRow={(id) => `${Routes.finance.offers}/${id}`}
        />
        <RecentTable
          title={t("nav.orders")}
          rows={data.recentOrders}
          hrefForRow={(id) => `${Routes.finance.orders}/${id}`}
        />
        <RecentTable
          title={t("nav.invoices")}
          rows={data.recentInvoices}
          hrefForRow={(id) => `${Routes.finance.invoicesCore}/${id}`}
        />
      </div>
    </div>
  );
}
