"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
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
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  FinanceViewDialogCloseButton,
  financeViewDialogContentClass,
  financeViewDialogFooterActionsClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
  financeViewDialogTitleClass,
} from "@/components/finance/FinanceViewDialogParts";
import { useT } from "@/i18n/useT";
import {
  FINANCE_AUDIT_DEFAULT_QUERY,
  financeAuditQueryActive,
  filterFinanceAuditRows,
  sortFinanceAuditRows,
} from "@/lib/finance/finance-audit-client-query";
import {
  FINANCE_AUDIT_ACTION_VALUES,
  FINANCE_AUDIT_ENTITY_TYPES,
  FINANCE_AUDIT_SOURCE_VALUES,
  type FinanceAuditRow,
} from "@/lib/finance/finance-audit-types";
import {
  useFinanceAuditBrowseLayout,
  type FinanceAuditColumnId,
} from "@/lib/finance/use-finance-audit-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_CELL_MONO_CLASS,
  listTableTruncateCellCol,
  LIST_TABLE_CLASS,
} from "@/lib/ui/list-table-patterns";

type Props = {
  logs: FinanceAuditRow[];
};

function entityTypeToI18nKey(entityType: string): string | null {
  const map: Record<string, string> = {
    "finance.customers": "customer",
    "finance.vendors": "vendor",
    "finance.offers": "offer",
    "finance.orders": "order",
    "finance.invoices": "invoice",
  };
  return map[entityType] ?? null;
}

function actionBadgeVariant(action: string): "default" | "secondary" | "destructive" {
  if (action === "INSERT") return "default";
  if (action === "DELETE") return "destructive";
  return "secondary";
}

export function FinanceAuditClient({ logs }: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseQuery, setBrowseQuery] = useState(FINANCE_AUDIT_DEFAULT_QUERY);
  const [jsonDialogLog, setJsonDialogLog] = useState<FinanceAuditRow | null>(null);

  const layout = useFinanceAuditBrowseLayout(t);
  const resize = (id: FinanceAuditColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const entityTypeLabels = useMemo(
    () =>
      Object.fromEntries(
        FINANCE_AUDIT_ENTITY_TYPES.map((type) => {
          const key = entityTypeToI18nKey(type);
          return [type, key ? t(`financeAudit.entityTypes.${key}`) : type];
        }),
      ),
    [t],
  );

  const actionLabels = useMemo(
    () => ({
      INSERT: t("common.created"),
      UPDATE: t("common.updated"),
      DELETE: t("common.deleted"),
      STATUS_CHANGE: t("common.status"),
    }),
    [t],
  );

  const sourceLabels = useMemo(
    () => ({
      ui: t("financeAudit.source.ui"),
      api: t("financeAudit.source.api"),
      system: t("financeAudit.source.system"),
    }),
    [t],
  );

  const filtered = useMemo(() => {
    const filteredRows = filterFinanceAuditRows(logs, {
      query,
      entityType: browseQuery.entityType,
      action: browseQuery.action,
      source: browseQuery.source,
      entityTypeLabels,
      actionLabels,
      sourceLabels,
    });
    return sortFinanceAuditRows(filteredRows, browseQuery.sort, browseQuery.order);
  }, [logs, query, browseQuery, entityTypeLabels, actionLabels, sourceLabels]);

  const tableFiltersActive = financeAuditQueryActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseQuery(FINANCE_AUDIT_DEFAULT_QUERY);
  }

  const sort = browseQuery.sort;
  const order = browseQuery.order;

  function setSort(column: string, sortOrder: "asc" | "desc") {
    setBrowseQuery((prev) => ({ ...prev, sort: column, order: sortOrder }));
  }

  function clearSort() {
    setBrowseQuery((prev) => ({
      ...prev,
      sort: FINANCE_AUDIT_DEFAULT_QUERY.sort,
      order: FINANCE_AUDIT_DEFAULT_QUERY.order,
    }));
  }

  const entityTypeFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...FINANCE_AUDIT_ENTITY_TYPES.map((type) => ({
      value: type,
      label: entityTypeLabels[type] ?? type,
    })),
  ];

  const actionFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...FINANCE_AUDIT_ACTION_VALUES.map((action) => ({
      value: action,
      label: actionLabels[action] ?? action,
    })),
  ];

  const sourceFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...FINANCE_AUDIT_SOURCE_VALUES.map((source) => ({
      value: source,
      label: sourceLabels[source] ?? source,
    })),
  ];

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("financeAudit.title")}
        searchId="finance-audit-search"
        searchValue={query}
        onSearchChange={() => {}}
        searchPlaceholder={t("common.searchAllContent")}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <ListTableColumnVisibility
            columns={layout.toggleableColumns}
            visibility={layout.visibility}
            onVisibilityChange={(id, visible) =>
              layout.setColumnVisible(id as FinanceAuditColumnId, visible)
            }
          />
        }
      />

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
              layout.getWidth(id as FinanceAuditColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              <AppTableHead onResizeStart={resize("date")}>
                <AppTableColumnHeader
                  title={t("common.date")}
                  sortActive={sort === "date"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => setSort("date", "asc")}
                  onSortDesc={() => setSort("date", "desc")}
                  onClearSort={clearSort}
                />
              </AppTableHead>
              {layout.isColumnVisible("type") ? (
                <AppTableHead onResizeStart={resize("type")}>
                  <AppTableColumnHeader
                    title={t("common.type")}
                    sortable={false}
                    filterValue={browseQuery.entityType}
                    filterActive={Boolean(browseQuery.entityType)}
                    filterOptions={entityTypeFilterOptions}
                    onFilterChange={(value) =>
                      setBrowseQuery((prev) => ({ ...prev, entityType: value }))
                    }
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("action") ? (
                <AppTableHead onResizeStart={resize("action")}>
                  <AppTableColumnHeader
                    title={t("common.actions")}
                    sortable={false}
                    filterValue={browseQuery.action}
                    filterActive={Boolean(browseQuery.action)}
                    filterOptions={actionFilterOptions}
                    onFilterChange={(value) => setBrowseQuery((prev) => ({ ...prev, action: value }))}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("source") ? (
                <AppTableHead onResizeStart={resize("source")}>
                  <AppTableColumnHeader
                    title={t("financeAudit.sourceLabel")}
                    sortable={false}
                    filterValue={browseQuery.source}
                    filterActive={Boolean(browseQuery.source)}
                    filterOptions={sourceFilterOptions}
                    onFilterChange={(value) => setBrowseQuery((prev) => ({ ...prev, source: value }))}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("entityId") ? (
                <AppTableHead onResizeStart={resize("entityId")}>
                  <AppTableColumnHeader
                    title={t("financeAudit.entityId")}
                    sortActive={sort === "entityId"}
                    sortOrder={order === "desc" ? "desc" : "asc"}
                    onSortAsc={() => setSort("entityId", "asc")}
                    onSortDesc={() => setSort("entityId", "desc")}
                    onClearSort={clearSort}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("details") ? (
                <AppTableHead onResizeStart={resize("details")}>
                  <AppTableColumnHeader title={t("common.details")} sortable={false} />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>{t("common.noData")}</AppTableEmptyRow>
            ) : (
              filtered.map((log) => {
                const rowActions: ListTableRowAction[] =
                  log.oldValue || log.newValue
                    ? [
                        {
                          id: "view-json",
                          label: t("common.details"),
                          onSelect: () => setJsonDialogLog(log),
                        },
                      ]
                    : [];

                return (
                <AppTableContextRow key={log.id} contextMenuActions={rowActions}>
                  <AppTableCell className={listTableTruncateCellCol(LIST_TABLE_CELL_MONO_CLASS)}>
                    {fmt.dateTime(log.performedAt)}
                  </AppTableCell>
                  {layout.isColumnVisible("type") ? (
                    <AppTableCell className={listTableTruncateCellCol()}>
                      {entityTypeLabels[log.entityType] ?? log.entityType}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("action") ? (
                    <AppTableCell className="py-2 whitespace-normal">
                      <Badge variant={actionBadgeVariant(log.action)} className="text-[0.65rem]">
                        {actionLabels[log.action as keyof typeof actionLabels] ?? log.action}
                      </Badge>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("source") ? (
                    <AppTableCell className={listTableTruncateCellCol()}>
                      {sourceLabels[log.source as keyof typeof sourceLabels] ?? log.source}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("entityId") ? (
                    <AppTableCell
                      className={listTableTruncateCellCol(LIST_TABLE_CELL_MONO_CLASS)}
                      title={log.entityId}
                    >
                      {log.entityId.slice(0, 8)}…
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("details") ? (
                    <AppTableCell className="py-2 whitespace-normal">
                      {log.oldValue || log.newValue ? (
                        <button
                          type="button"
                          className="cursor-pointer text-xs ui-link"
                          onClick={() => setJsonDialogLog(log)}
                        >
                          JSON
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </AppTableCell>
                  ) : null}
                </AppTableContextRow>
                );
              })
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} / {logs.length}
      </p>

      <Dialog
        open={jsonDialogLog != null}
        onOpenChange={(open) => {
          if (!open) setJsonDialogLog(null);
        }}
      >
        <DialogContent
          className={financeViewDialogContentClass}
          open={jsonDialogLog != null}
        >
          {jsonDialogLog ? (
            <>
              <DialogHeader className={financeViewDialogHeaderClass}>
                <DialogTitle className={financeViewDialogTitleClass}>
                  {t("common.details")}
                </DialogTitle>
                <DialogDescription>
                  {fmt.dateTime(jsonDialogLog.performedAt)}
                  {" · "}
                  {entityTypeLabels[jsonDialogLog.entityType] ?? jsonDialogLog.entityType}
                  {" · "}
                  {actionLabels[jsonDialogLog.action as keyof typeof actionLabels] ??
                    jsonDialogLog.action}
                </DialogDescription>
              </DialogHeader>

              <ModalDialogBody centered={false}>
                <div className="space-y-4">
                  {jsonDialogLog.oldValue ? (
                    <div>
                      <div className="text-xs font-medium text-muted-foreground">
                        {t("financeAudit.old")}
                      </div>
                      <pre className="mt-1 overflow-auto rounded-[5px] bg-muted p-3 font-mono text-xs leading-relaxed">
                        {JSON.stringify(jsonDialogLog.oldValue, null, 2)}
                      </pre>
                    </div>
                  ) : null}
                  {jsonDialogLog.newValue ? (
                    <div>
                      <div className="text-xs font-medium text-muted-foreground">
                        {t("financeAudit.new")}
                      </div>
                      <pre className="mt-1 overflow-auto rounded-[5px] bg-muted p-3 font-mono text-xs leading-relaxed">
                        {JSON.stringify(jsonDialogLog.newValue, null, 2)}
                      </pre>
                    </div>
                  ) : null}
                </div>
              </ModalDialogBody>

              <DialogFooter className={financeViewDialogFooterClass} bleed={false}>
                <div className={financeViewDialogFooterActionsClass}>
                  <FinanceViewDialogCloseButton onClick={() => setJsonDialogLog(null)}>
                    {t("common.close")}
                  </FinanceViewDialogCloseButton>
                </div>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </ListBrowsePageFrame>
  );
}
