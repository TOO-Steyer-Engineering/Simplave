"use client";

import type { ComponentType, ReactNode } from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  Boxes,
  ClipboardList,
  Package,
  PackageMinus,
  ScrollText,
  Warehouse,
} from "lucide-react";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Badge } from "@/components/ui/badge";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { useT } from "@/i18n/useT";
import {
  inventoryArticleHref,
  inventoryCountHref,
  inventoryStockWarehouseHref,
} from "@/lib/inventory/inventory-entity-href";
import { lagerHubHref } from "@/lib/nav/module-hub-tabs";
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
import { buildDistinctFilterOptions } from "@/lib/ui/build-distinct-filter-options";
import { cn } from "@/lib/utils";

export type InventoryOverviewData = {
  activeArticlesCount: number;
  warehouseCount: number;
  stockPositionsCount: number;
  belowMinCount: number;
  openReservationsCount: number;
  openCountsCount: number;
  movementsLast7Days: number;
  lowStockItems: {
    articleId: string;
    articleLabel: string;
    warehouseLabel: string;
    available: number;
    minStock: number;
  }[];
  stockByWarehouse: { warehouseId: string; label: string; positions: number; onHand: number }[];
  openCounts: { id: string; label: string; countDate: string; status: string }[];
};

type Props = {
  data: InventoryOverviewData;
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";
const KPI_GRID_CLASS = "mt-2 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4";

/** Dashboard-Übersicht: feste Spalten mit umbrechenden Headern (kein Abschneiden langer Labels). */
const OVERVIEW_NUM_HEAD_CLASS =
  "min-w-[6.5rem] w-[6.5rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";
const OVERVIEW_NUM_HEAD_WIDE_CLASS =
  "min-w-[8.5rem] w-[8.5rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";
const OVERVIEW_STATUS_COL_CLASS =
  "min-w-[10rem] w-[10rem] text-xs font-medium leading-tight text-muted-foreground whitespace-normal";

export function InventoryOverviewClient({ data }: Props) {
  const t = useT();
  const allLabel = t("projects.list.statusAll");

  const [lowStockArticleFilter, setLowStockArticleFilter] = useState("");
  const [lowStockWarehouseFilter, setLowStockWarehouseFilter] = useState("");
  const [lowStockAvailableFilter, setLowStockAvailableFilter] = useState("");
  const [lowStockMinStockFilter, setLowStockMinStockFilter] = useState("");
  const [stockWarehouseFilter, setStockWarehouseFilter] = useState("");
  const [stockPositionsFilter, setStockPositionsFilter] = useState("");
  const [stockOnHandFilter, setStockOnHandFilter] = useState("");
  const [openCountWarehouseFilter, setOpenCountWarehouseFilter] = useState("");
  const [openCountDateFilter, setOpenCountDateFilter] = useState("");
  const [openCountStatusFilter, setOpenCountStatusFilter] = useState("");

  const lowStockWarehouseOptions = useMemo(() => {
    const labels = [...new Set(data.lowStockItems.map((r) => r.warehouseLabel))].sort();
    return [{ value: "", label: allLabel }, ...labels.map((l) => ({ value: l, label: l }))];
  }, [data.lowStockItems, allLabel]);

  const lowStockAvailableOptions = useMemo(
    () => buildDistinctFilterOptions(data.lowStockItems.map((r) => r.available), allLabel),
    [data.lowStockItems, allLabel],
  );

  const lowStockMinStockOptions = useMemo(
    () => buildDistinctFilterOptions(data.lowStockItems.map((r) => r.minStock), allLabel),
    [data.lowStockItems, allLabel],
  );

  const stockByWarehouseOptions = useMemo(() => {
    const labels = [...new Set(data.stockByWarehouse.map((r) => r.label))].sort();
    return [{ value: "", label: allLabel }, ...labels.map((l) => ({ value: l, label: l }))];
  }, [data.stockByWarehouse, allLabel]);

  const stockPositionsOptions = useMemo(
    () => buildDistinctFilterOptions(data.stockByWarehouse.map((r) => r.positions), allLabel),
    [data.stockByWarehouse, allLabel],
  );

  const stockOnHandOptions = useMemo(
    () => buildDistinctFilterOptions(data.stockByWarehouse.map((r) => r.onHand), allLabel),
    [data.stockByWarehouse, allLabel],
  );

  const openCountWarehouseOptions = useMemo(() => {
    const labels = [...new Set(data.openCounts.map((r) => r.label))].sort();
    return [{ value: "", label: allLabel }, ...labels.map((l) => ({ value: l, label: l }))];
  }, [data.openCounts, allLabel]);

  const openCountDateOptions = useMemo(
    () => buildDistinctFilterOptions(data.openCounts.map((r) => r.countDate), allLabel),
    [data.openCounts, allLabel],
  );

  const openCountStatusOptions = useMemo(() => {
    const statuses = [...new Set(data.openCounts.map((r) => r.status))].sort();
    return [
      { value: "", label: allLabel },
      ...statuses.map((s) => ({ value: s, label: t(`inventory.countStatus.${s}`) })),
    ];
  }, [data.openCounts, allLabel, t]);

  const filteredLowStockItems = useMemo(
    () =>
      data.lowStockItems.filter((row) => {
        if (lowStockArticleFilter && !row.articleLabel.toLowerCase().includes(lowStockArticleFilter.trim().toLowerCase())) {
          return false;
        }
        if (lowStockWarehouseFilter && row.warehouseLabel !== lowStockWarehouseFilter) return false;
        if (lowStockAvailableFilter && String(row.available) !== lowStockAvailableFilter) return false;
        if (lowStockMinStockFilter && String(row.minStock) !== lowStockMinStockFilter) return false;
        return true;
      }),
    [data.lowStockItems, lowStockArticleFilter, lowStockWarehouseFilter, lowStockAvailableFilter, lowStockMinStockFilter],
  );

  const filteredStockByWarehouse = useMemo(
    () =>
      data.stockByWarehouse.filter((row) => {
        if (stockWarehouseFilter && row.label !== stockWarehouseFilter) return false;
        if (stockPositionsFilter && String(row.positions) !== stockPositionsFilter) return false;
        if (stockOnHandFilter && String(row.onHand) !== stockOnHandFilter) return false;
        return true;
      }),
    [data.stockByWarehouse, stockWarehouseFilter, stockPositionsFilter, stockOnHandFilter],
  );

  const filteredOpenCounts = useMemo(
    () =>
      data.openCounts.filter((row) => {
        if (openCountWarehouseFilter && row.label !== openCountWarehouseFilter) return false;
        if (openCountDateFilter && row.countDate !== openCountDateFilter) return false;
        if (openCountStatusFilter && row.status !== openCountStatusFilter) return false;
        return true;
      }),
    [data.openCounts, openCountWarehouseFilter, openCountDateFilter, openCountStatusFilter],
  );

  const stockKpis = [
    {
      key: "articles",
      label: t("inventory.dashboard.kpiActiveArticles"),
      value: String(data.activeArticlesCount),
      icon: Package,
      tone: "default" as const,
      href: Routes.inventory.articles,
    },
    {
      key: "warehouses",
      label: t("inventory.dashboard.kpiWarehouses"),
      value: String(data.warehouseCount),
      icon: Warehouse,
      tone: "default" as const,
      href: Routes.inventory.stock,
    },
    {
      key: "positions",
      label: t("inventory.dashboard.kpiStockPositions"),
      value: String(data.stockPositionsCount),
      icon: Boxes,
      tone: "default" as const,
      href: Routes.inventory.stock,
    },
    {
      key: "belowMin",
      label: t("inventory.dashboard.kpiBelowMinStock"),
      value: String(data.belowMinCount),
      icon: PackageMinus,
      tone: data.belowMinCount > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.inventory.stock,
    },
  ];

  const operationsKpis = [
    {
      key: "reservations",
      label: t("inventory.dashboard.kpiOpenReservations"),
      value: String(data.openReservationsCount),
      icon: ClipboardList,
      tone: data.openReservationsCount > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.inventory.reservations,
    },
    {
      key: "counts",
      label: t("inventory.dashboard.kpiOpenCounts"),
      value: String(data.openCountsCount),
      icon: ScrollText,
      tone: data.openCountsCount > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.inventory.counts,
    },
    {
      key: "movements",
      label: t("inventory.dashboard.kpiMovements7d"),
      value: String(data.movementsLast7Days),
      icon: ArrowLeftRight,
      tone: "default" as const,
      href: Routes.inventory.movements,
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle
        title={t("inventory.dashboard.title")}
        description={t("inventory.dashboard.description")}
      />

      <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="inventory-dashboard-kpi-strip">
        <h2
          id="inventory-dashboard-kpi-strip"
          className="text-sm font-semibold text-[var(--shell-text-primary)]"
        >
          {t("inventory.dashboard.kpiStripTitle")}
        </h2>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            {t("inventory.dashboard.kpiStockTitle")}
          </h3>
          <div className={KPI_GRID_CLASS}>
            {stockKpis.map(({ key: kpiKey, ...kpi }) => (
              <InventoryKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            {t("inventory.dashboard.kpiOperationsTitle")}
          </h3>
          <div className={KPI_GRID_CLASS}>
            {operationsKpis.map(({ key: kpiKey, ...kpi }) => (
              <InventoryKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <InventoryTablePanel
          title={t("inventory.dashboard.lowStockTitle")}
          icon={PackageMinus}
          viewAllHref={Routes.inventory.stock}
          viewAllLabel={t("inventory.dashboard.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  <AppTableColumnHeader
                    title={t("inventory.dashboard.colArticle")}
                    sortable={false}
                    filterActive={Boolean(lowStockArticleFilter.trim())}
                    filterPanel={
                      <TableColumnTextFilter
                        value={lowStockArticleFilter}
                        onChange={setLowStockArticleFilter}
                        placeholder={t("inventory.barcodeSearchPlaceholder")}
                      />
                    }
                    menuContentClassName="min-w-48"
                  />
                </AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  <AppTableColumnHeader
                    title={t("inventory.colWarehouse")}
                    sortable={false}
                    filterValue={lowStockWarehouseFilter}
                    filterOptions={lowStockWarehouseOptions}
                    onFilterChange={setLowStockWarehouseFilter}
                    filterActive={Boolean(lowStockWarehouseFilter)}
                  />
                </AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>
                  <AppTableColumnHeader
                    title={t("inventory.dashboard.colAvailable")}
                    sortable={false}
                    filterValue={lowStockAvailableFilter}
                    filterOptions={lowStockAvailableOptions}
                    onFilterChange={setLowStockAvailableFilter}
                    filterActive={Boolean(lowStockAvailableFilter)}
                  />
                </AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_WIDE_CLASS}>
                  <AppTableColumnHeader
                    title={t("inventory.dashboard.colMinStock")}
                    sortable={false}
                    filterValue={lowStockMinStockFilter}
                    filterOptions={lowStockMinStockOptions}
                    onFilterChange={setLowStockMinStockFilter}
                    filterActive={Boolean(lowStockMinStockFilter)}
                  />
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {filteredLowStockItems.length === 0 ? (
                <AppTableEmptyRow colSpan={4}>
                  <Link href={lagerHubHref("articles")} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {t("common.noResults")}
                  </Link>
                </AppTableEmptyRow>
              ) : (
                filteredLowStockItems.map((row, index) => (
                  <TableRow key={`${row.articleLabel}-${row.warehouseLabel}-${index}`}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link href={inventoryArticleHref(row.articleId)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {row.articleLabel}
                      </Link>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="block truncate text-muted-foreground">{row.warehouseLabel}</span>
                    </AppTableCell>
                    <AppTableCell
                      className={cn(
                        LIST_TABLE_CELL_CLASS,
                        "text-right tabular-nums text-[var(--status-warn-fg)]",
                      )}
                    >
                      {row.available}
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right tabular-nums")}>
                      {row.minStock}
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </InventoryTablePanel>

        <InventoryTablePanel
          title={t("inventory.dashboard.stockByWarehouseTitle")}
          icon={Warehouse}
          viewAllHref={Routes.inventory.stock}
          viewAllLabel={t("inventory.dashboard.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  <AppTableColumnHeader
                    title={t("inventory.colWarehouse")}
                    sortable={false}
                    filterValue={stockWarehouseFilter}
                    filterOptions={stockByWarehouseOptions}
                    onFilterChange={setStockWarehouseFilter}
                    filterActive={Boolean(stockWarehouseFilter)}
                  />
                </AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>
                  <AppTableColumnHeader
                    title={t("inventory.dashboard.colPositions")}
                    sortable={false}
                    filterValue={stockPositionsFilter}
                    filterOptions={stockPositionsOptions}
                    onFilterChange={setStockPositionsFilter}
                    filterActive={Boolean(stockPositionsFilter)}
                  />
                </AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>
                  <AppTableColumnHeader
                    title={t("inventory.dashboard.colOnHand")}
                    sortable={false}
                    filterValue={stockOnHandFilter}
                    filterOptions={stockOnHandOptions}
                    onFilterChange={setStockOnHandFilter}
                    filterActive={Boolean(stockOnHandFilter)}
                  />
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {filteredStockByWarehouse.length === 0 ? (
                <AppTableEmptyRow colSpan={3}>
                  <Link href={Routes.inventory.stock} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {t("common.noResults")}
                  </Link>
                </AppTableEmptyRow>
              ) : (
                filteredStockByWarehouse.map((row) => (
                  <TableRow key={row.warehouseId}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link href={inventoryStockWarehouseHref(row.warehouseId)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {row.label}
                      </Link>
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right tabular-nums")}>
                      {row.positions}
                    </AppTableCell>
                    <AppTableCell
                      className={cn(LIST_TABLE_CELL_CLASS, "text-right font-medium tabular-nums")}
                    >
                      {row.onHand}
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </InventoryTablePanel>
      </div>

      <InventoryTablePanel
        title={t("inventory.dashboard.openCountsTitle")}
        icon={ScrollText}
        viewAllHref={Routes.inventory.counts}
        viewAllLabel={t("inventory.dashboard.viewAll")}
      >
        <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
          <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
            <TableRow>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                <AppTableColumnHeader
                  title={t("inventory.colWarehouse")}
                  sortable={false}
                  filterValue={openCountWarehouseFilter}
                  filterOptions={openCountWarehouseOptions}
                  onFilterChange={setOpenCountWarehouseFilter}
                  filterActive={Boolean(openCountWarehouseFilter)}
                />
              </AppTableHead>
              <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>
                <AppTableColumnHeader
                  title={t("inventory.dashboard.colCountDate")}
                  sortable={false}
                  filterValue={openCountDateFilter}
                  filterOptions={openCountDateOptions}
                  onFilterChange={setOpenCountDateFilter}
                  filterActive={Boolean(openCountDateFilter)}
                />
              </AppTableHead>
              <AppTableHead className={OVERVIEW_STATUS_COL_CLASS}>
                <AppTableColumnHeader
                  title={t("inventory.dashboard.colStatus")}
                  sortable={false}
                  filterValue={openCountStatusFilter}
                  filterOptions={openCountStatusOptions}
                  onFilterChange={setOpenCountStatusFilter}
                  filterActive={Boolean(openCountStatusFilter)}
                />
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filteredOpenCounts.length === 0 ? (
              <AppTableEmptyRow colSpan={3}>
                <Link href={Routes.inventory.counts} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                  {t("common.noResults")}
                </Link>
              </AppTableEmptyRow>
            ) : (
              filteredOpenCounts.map((row) => (
                <TableRow key={row.id}>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <Link href={inventoryCountHref(row.id)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                      {row.label}
                    </Link>
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.countDate}</AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                    <Badge variant="secondary">{t(`inventory.countStatus.${row.status}`)}</Badge>
                  </AppTableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </InventoryTablePanel>
    </div>
  );
}

function InventoryKpiCard({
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

function InventoryTablePanel({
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
