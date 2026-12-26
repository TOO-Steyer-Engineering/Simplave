"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableContextRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { Badge } from "@/components/ui/badge";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import {
  FinanceDocumentAmountRangeTableHeader,
  FinanceDocumentCustomerTableHeader,
  FinanceDocumentDateRangeTableHeader,
  FinanceDocumentStatusTableHeader,
  FinanceDocumentTextTableHeader,
} from "@/components/finance/FinanceDocumentTableHeaders";
import { useT } from "@/i18n/useT";
import { FINANCE_HUB_DOCUMENT_LIST_TABLE_CLASS } from "@/lib/finance/finance-ui-patterns";
import type {
  FinanceHubDocumentBrowseRow,
  FinanceHubDocumentExtraColumn,
  FinanceHubDocumentViewData,
} from "@/lib/finance/finance-hub-document-list-types";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import type { useFinanceDocumentBrowseFilters } from "@/lib/finance/use-finance-document-browse-filters";

type BrowseFilters = ReturnType<typeof useFinanceDocumentBrowseFilters>;

type Props<T extends FinanceHubDocumentBrowseRow> = {
  rows: T[];
  viewById: Record<string, FinanceHubDocumentViewData>;
  statusLabelPrefix: string;
  statusLabels: Record<string, string>;
  emptyMessage: string;
  extraColumns: FinanceHubDocumentExtraColumn<T>[];
  extraSelectOptions: Record<string, { value: string; label: string }[]>;
  onOpenView: (view: FinanceHubDocumentViewData) => void;
  layout: ListBrowseTableLayout<string>;
  browseFilters: BrowseFilters;
};

export function FinanceHubDocumentsBrowseTable<T extends FinanceHubDocumentBrowseRow>({
  rows,
  viewById,
  statusLabelPrefix,
  statusLabels,
  emptyMessage,
  extraColumns,
  extraSelectOptions,
  onOpenView,
  layout,
  browseFilters,
}: Props<T>) {
  const t = useT();
  const allLabel = t("projects.list.statusAll");

  const resize = (id: string) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  function renderExtraHeader(col: FinanceHubDocumentExtraColumn<T>, index: number) {
    const key = `extra-${index}`;
    const filter = col.filter;
    if (!filter) {
      return <span className="block truncate text-xs font-medium">{col.header}</span>;
    }
    switch (filter.kind) {
      case "date": {
        const range = browseFilters.getDateFilter(key);
        return (
          <FinanceDocumentDateRangeTableHeader
            title={col.header}
            fromValue={range.from}
            toValue={range.to}
            onFromChange={(v) => browseFilters.setDateFilterFrom(key, v)}
            onToChange={(v) => browseFilters.setDateFilterTo(key, v)}
          />
        );
      }
      case "amount":
        return (
          <FinanceDocumentAmountRangeTableHeader
            title={col.header}
            minValue={browseFilters.extraAmountMins[key] ?? ""}
            maxValue={browseFilters.extraAmountMaxs[key] ?? ""}
            onMinChange={(v) => browseFilters.setExtraAmountMin(key, v)}
            onMaxChange={(v) => browseFilters.setExtraAmountMax(key, v)}
          />
        );
      case "text":
        return (
          <FinanceDocumentTextTableHeader
            title={col.header}
            filterValue={browseFilters.extraTextFilters[key] ?? ""}
            onFilterChange={(v) => browseFilters.setExtraTextFilter(key, v)}
          />
        );
      case "select": {
        const options = [
          { value: "", label: allLabel },
          ...(extraSelectOptions[key] ?? []),
        ];
        return (
          <AppTableColumnHeader
            title={col.header}
            sortable={false}
            filterValue={browseFilters.extraSelectFilters[key] ?? ""}
            filterOptions={options}
            onFilterChange={(v) => browseFilters.setExtraSelectFilter(key, v)}
            filterActive={Boolean(browseFilters.extraSelectFilters[key])}
            menuContentClassName="min-w-48 max-h-64 overflow-y-auto"
          />
        );
      }
      default:
        return <span className="block truncate text-xs font-medium">{col.header}</span>;
    }
  }

  return (
    <AppTable
      className={FINANCE_HUB_DOCUMENT_LIST_TABLE_CLASS}
      style={{ minWidth: layout.tableMinWidth }}
    >
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) => layout.getWidth(id))}
      />
      <AppTableHeader>
        <TableRow>
          {layout.isColumnVisible("id") ? (
            <AppTableHead onResizeStart={resize("id")}>
              <FinanceDocumentTextTableHeader
                title={t("common.id")}
                filterValue={browseFilters.idFilter}
                onFilterChange={browseFilters.setIdFilter}
              />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("name")}>
            <FinanceDocumentCustomerTableHeader
              title={t("common.name")}
              filterValue={browseFilters.customerFilter}
              onFilterChange={browseFilters.setCustomerFilter}
            />
          </AppTableHead>
          {extraColumns.map((col, index) =>
            layout.isColumnVisible(`extra-${index}`) ? (
              <AppTableHead
                key={col.header}
                onResizeStart={resize(`extra-${index}`)}
                className="text-xs leading-tight whitespace-normal"
              >
                {renderExtraHeader(col, index)}
              </AppTableHead>
            ) : null,
          )}
          {layout.isColumnVisible("status") ? (
            <AppTableHead onResizeStart={resize("status")}>
              <FinanceDocumentStatusTableHeader
                title={t("common.status")}
                statusLabels={statusLabels}
                filterValue={browseFilters.statusFilter}
                onFilterChange={browseFilters.setStatusFilter}
              />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("actions")}>
            <span className="block truncate text-xs font-medium">{t("common.actions")}</span>
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          rows.map((row) => {
            const view = viewById[row.id];
            const statusLabel =
              t(`${statusLabelPrefix}${row.status}`) === `${statusLabelPrefix}${row.status}`
                ? row.status
                : t(`${statusLabelPrefix}${row.status}`);

            const rowActions: ListTableRowAction[] = [
              {
                id: "open-view",
                label: t("common.details"),
                onSelect: () => {
                  if (view) onOpenView(view);
                },
                hidden: !view,
              },
              {
                id: "open-page",
                label: t("projects.list.open"),
                icon: <ExternalLink className="size-4" aria-hidden />,
                onSelect: () => {
                  window.location.href = row.detailHref;
                },
                separatorBefore: true,
              },
            ];

            return (
              <AppTableContextRow key={row.id} contextMenuActions={rowActions}>
                {layout.isColumnVisible("id") ? (
                  <AppTableCell className="font-mono text-xs text-muted-foreground">
                    {row.documentNumber}
                  </AppTableCell>
                ) : null}
                <AppTableCell className={listTableNameCellCol()}>
                  <ListTablePrimaryLink
                    label={row.displayName}
                    onClick={() => {
                      if (view) onOpenView(view);
                    }}
                  />
                </AppTableCell>
                {extraColumns.map((col, index) =>
                  layout.isColumnVisible(`extra-${index}`) ? (
                    <AppTableCell key={col.header} className={col.cellClassName}>
                      {col.renderCell(row)}
                    </AppTableCell>
                  ) : null,
                )}
                {layout.isColumnVisible("status") ? (
                  <AppTableCell className="py-2">
                    <Badge
                      variant={financeDocumentStatusBadgeVariant(row.status)}
                      className="max-w-full truncate text-[0.65rem]"
                    >
                      {statusLabel}
                    </Badge>
                  </AppTableCell>
                ) : null}
                <AppTableCell className="py-2">
                  <Link
                    href={row.detailHref}
                    className={buttonClasses({ variant: "ghost", size: "icon-sm" })}
                    aria-label={t("projects.list.open")}
                    title={t("projects.list.open")}
                  >
                    <ExternalLink className="size-4" aria-hidden />
                  </Link>
                </AppTableCell>
              </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}
