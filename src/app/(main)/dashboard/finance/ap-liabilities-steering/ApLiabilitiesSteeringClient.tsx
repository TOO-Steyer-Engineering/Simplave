"use client";

import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Banknote,
  CalendarClock,
  CircleHelp,
  Clock,
  FileText,
  Landmark,
  Receipt,
  Truck,
  Wallet,
} from "lucide-react";
import { ApLiabilitiesSteeringScopePopover } from "@/components/finance/ApLiabilitiesSteeringScopePopover";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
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
import {
  apLiabilitiesSteeringFiltersActive,
  buildApLiabilitiesSteeringHref,
  type ApLiabilitiesSteeringQuery,
} from "@/lib/finance/ap-liabilities-steering-query";
import { Routes } from "@/lib/routes";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CELL_MONO_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
  OVERVIEW_AMOUNT_CELL_CLASS,
  OVERVIEW_AMOUNT_HEAD_CLASS,
  OVERVIEW_NUM_HEAD_CLASS,
  OVERVIEW_TABLE_CLASS,
} from "@/lib/ui/list-table-patterns";
import {
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_CLASS,
  OVERVIEW_TABLE_PANEL_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { cn } from "@/lib/utils";

export type ApLiabilitiesSteeringViewData = {
  stockKpis: {
    key: string;
    label: string;
    value: string;
    href: string;
    tone: "default" | "warning";
  }[];
  aging: {
    bucket: string;
    label: string;
    amountLabel: string;
    count: number;
    href: string;
  }[];
  processCards: {
    key: string;
    title: string;
    body: string;
    extraHint?: string;
    amountLabel: string;
    rowsLabel: string;
    ctaHref: string;
    ctaLabel: string;
    icon: "planned" | "executed" | "expenses";
  }[];
};

type SelectOption = { value: string; label: string };

type Props = {
  data: ApLiabilitiesSteeringViewData;
  query: ApLiabilitiesSteeringQuery;
  vendorFilterOptions: SelectOption[];
  legalEntityFilterOptions: SelectOption[];
  apStatusFilterOptions: SelectOption[];
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";
const KPI_GRID_CLASS = "mt-2 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4";

const STOCK_KPI_ICONS: Record<string, ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  open: Landmark,
  dueToday: Clock,
  overdue: AlertTriangle,
  notDue: Wallet,
  noDueDate: CalendarClock,
};

const PROCESS_ICONS = {
  planned: Truck,
  executed: Banknote,
  expenses: Receipt,
} as const;

export function ApLiabilitiesSteeringClient({
  data,
  query,
  vendorFilterOptions,
  legalEntityFilterOptions,
  apStatusFilterOptions,
}: Props) {
  const t = useT();
  const router = useRouter();
  const filtersActive = apLiabilitiesSteeringFiltersActive(query);

  function navigate(next: Partial<ApLiabilitiesSteeringQuery>) {
    router.push(buildApLiabilitiesSteeringHref({ ...query, ...next }));
  }

  function resetFilters() {
    router.push(Routes.finance.apLiabilitiesSteering);
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("financeApLiabilitiesSteering.title")}
        description={t("financeApLiabilitiesSteering.subtitle")}
        searchValue=""
        onSearchChange={() => {}}
        filtersActive={filtersActive}
        onResetFilters={resetFilters}
        grow={false}
        toolbarEnd={
          <ApLiabilitiesSteeringScopePopover
            query={query}
            filtersActive={filtersActive}
            vendorFilterOptions={vendorFilterOptions}
            legalEntityFilterOptions={legalEntityFilterOptions}
            apStatusFilterOptions={apStatusFilterOptions}
            onNavigate={navigate}
          />
        }
        trailing={
          <BrowseHoverHint
            title={t("financeApLiabilitiesSteering.title")}
            body={t("financeApLiabilitiesSteering.stockVsProcessHint")}
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
                aria-label={t("financeApLiabilitiesSteering.title")}
              />
            }
          >
            <CircleHelp className="size-3.5" aria-hidden />
          </BrowseHoverHint>
        }
      />

      <section className={cn(OVERVIEW_KPI_STRIP_CLASS, "shrink-0")} aria-labelledby="ap-steering-kpi-strip">
        <div>
          <h2 id="ap-steering-kpi-strip" className="text-sm font-semibold text-[var(--shell-text-primary)]">
            {t("financeApLiabilitiesSteering.dashboard.kpiStripTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("financeApLiabilitiesSteering.kpiRowHint")}</p>
        </div>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            {t("financeApLiabilitiesSteering.dashboard.kpiStockTitle")}
          </h3>
          <div className={KPI_GRID_CLASS}>
            {data.stockKpis.map((kpi) => (
              <SteeringKpiCard
                key={kpi.key}
                label={kpi.label}
                value={kpi.value}
                icon={STOCK_KPI_ICONS[kpi.key] ?? FileText}
                tone={kpi.tone}
                href={kpi.href}
              />
            ))}
          </div>
        </div>
      </section>

      <SteeringTablePanel title={t("financeApLiabilitiesSteering.agingTitle")} icon={FileText}>
        <AppTable scrollable={false} className={OVERVIEW_TABLE_CLASS}>
          <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
            <TableRow>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                {t("financeApLiabilitiesSteering.dashboard.colBucket")}
              </AppTableHead>
              <AppTableHead className={OVERVIEW_AMOUNT_HEAD_CLASS}>
                {t("financeApLiabilitiesSteering.dashboard.colAmount")}
              </AppTableHead>
              <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>
                {t("financeApLiabilitiesSteering.dashboard.colCount")}
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {data.aging.length === 0 ? (
              <AppTableEmptyRow colSpan={3}>{t("common.noResults")}</AppTableEmptyRow>
            ) : (
              data.aging.map((row) => (
                <TableRow key={row.bucket}>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                      {row.label}
                    </Link>
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, OVERVIEW_AMOUNT_CELL_CLASS)}>
                    {row.amountLabel}
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_MONO_CLASS, "text-right tabular-nums")}>
                    {row.count}
                  </AppTableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </SteeringTablePanel>

      <section className={cn(OVERVIEW_PANEL_CLASS, "shrink-0 space-y-3")} aria-labelledby="ap-steering-process">
        <h2 id="ap-steering-process" className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("financeApLiabilitiesSteering.dashboard.kpiProcessTitle")}
        </h2>
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
          {data.processCards.map((card) => {
            const Icon = PROCESS_ICONS[card.icon];
            return (
              <div key={card.key} className="ui-section-muted flex h-full flex-col gap-3 p-4">
                <div className="flex min-h-0 flex-1 items-start gap-2">
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{card.title}</h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">{card.body}</p>
                    {card.extraHint ? (
                      <p className="text-xs leading-relaxed text-[var(--status-warn-fg)]">{card.extraHint}</p>
                    ) : null}
                  </div>
                </div>
                <div className="mt-auto shrink-0">
                  <p className="text-xl font-semibold tabular-nums leading-none text-[var(--shell-text-primary)]">
                    {card.amountLabel}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{card.rowsLabel}</p>
                </div>
                <Link href={card.ctaHref} className={cn(shellInlineLinkClasses("text-sm"), "shrink-0")}>
                  {card.ctaLabel}
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      <p className="shrink-0 text-xs text-muted-foreground">{t("financeApLiabilitiesSteering.footerScope")}</p>
    </ListBrowsePageFrame>
  );
}

function SteeringKpiCard({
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
  href: string;
}) {
  return (
    <Link href={href} className={cn(KPI_CARD_CLASS, "cursor-pointer no-underline")}>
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
    </Link>
  );
}

function SteeringTablePanel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: ReactNode;
}) {
  return (
    <section className={cn(OVERVIEW_TABLE_PANEL_CLASS, "shrink-0")}>
      <div className="flex min-w-0 items-center gap-2">
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <h2 className="truncate text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h2>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

