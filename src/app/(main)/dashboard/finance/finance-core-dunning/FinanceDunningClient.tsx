"use client";

import { useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Sparkles } from "lucide-react";
import { AiDunningPanel, type DunningCustomerOption } from "@/components/ai/AiDunningPanel";
import type { AiDraftView } from "@/components/ai/ai-draft-view";
import { FinanceDunningCreateDialog } from "@/components/finance/create/FinanceVertriebCreateDialogs";
import { FinanceDocumentBrowseListShell } from "@/components/finance/FinanceDocumentBrowseListShell";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { FinanceDocumentListContextRow } from "@/components/finance/FinanceDocumentListContextRow";
import { FinanceDocumentListDialogHost } from "@/components/finance/FinanceDocumentListDialogHost";
import { FinanceDocumentNumberLink } from "@/components/finance/FinanceDocumentNumberLink";
import {
  FinanceDocumentDateRangeTableHeader,
  FinanceDocumentLevelTableHeader,
  FinanceDocumentStatusTableHeader,
  FinanceDocumentTextTableHeader,
} from "@/components/finance/FinanceDocumentTableHeaders";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { LIST_BROWSE_SHELL_HEADER_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { useT } from "@/i18n/useT";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import { useFinanceDocumentBrowseFilters } from "@/lib/finance/use-finance-document-browse-filters";
import { financeColumnSortProps } from "@/lib/finance/finance-document-browse-sort";
import {
  FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS,
  FINANCE_DOCUMENT_LIST_COL_WIDTHS,
  FINANCE_DOCUMENT_LIST_TABLE_CLASS,
} from "@/lib/finance/finance-ui-patterns";
import { useFinanceDocumentListLayout } from "@/lib/finance/use-finance-document-list-layout";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { MODULE_HUB_PAGE_PANEL_CLASS } from "@/lib/ui/list-table-patterns";
import { formDialogContentClass } from "@/lib/ui/dialog-form-patterns";
import { regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

export type DunningListRow = {
  id: string;
  dunning_number: string;
  status: string;
  dunning_level: number;
  due_date: string;
  issue_date: string;
};

type DunningColumnId = "id" | "level" | "status" | "dueDate" | "issueDate";

type Props = {
  items: DunningListRow[];
  regionalSettings: EffectiveRegionalSettings;
  canWrite: boolean;
  canDeleteDrafts?: boolean;
  createOptions: FinanceDocumentCreateFormOptions;
  aiAvailable?: boolean;
  aiCustomers?: DunningCustomerOption[];
  aiDrafts?: AiDraftView[];
};

export default function FinanceDunningClient({
  items: itemsProp,
  regionalSettings,
  canWrite,
  canDeleteDrafts = false,
  createOptions,
  aiAvailable = false,
  aiCustomers = [],
  aiDrafts = [],
}: Props) {
  const { tenantId } = useQueryScope();
  const items = useRscSeededQuery({
    queryKey: financeKeys.dunning(tenantId),
    initialData: itemsProp,
  });
  const t = useT();
  const listSearchQuery = useListSearchQuery();
  const fmt = regionalFormatters(regionalSettings);
  const [createOpen, setCreateOpen] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);

  const dunningColumns = useMemo(
    () =>
      (
        [
          {
            id: "id" as DunningColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.id,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.id,
            label: t("common.id"),
            hideable: false,
          },
          {
            id: "level" as DunningColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.meta,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.meta,
            label: t("financeDunning.level"),
          },
          {
            id: "status" as DunningColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.status,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
          },
          {
            id: "dueDate" as DunningColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.date,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.date,
            label: t("financeDunning.dueDate"),
          },
          {
            id: "issueDate" as DunningColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.date,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.date,
            label: t("financeDunning.issueDate"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  const tableLayout = useFinanceDocumentListLayout("easy-erp:finance-dunning-v2", dunningColumns);
  const resize = (id: DunningColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    tableLayout.startResize(id, e);

  const statusLabels: Record<string, string> = {
    draft: t("financeDunning.status.draft"),
    sent: t("financeDunning.status.sent"),
    paid: t("financeDunning.status.paid"),
    void: t("financeDunning.status.void"),
  };

  const dunningLevels = useMemo(
    () => [...new Set(items.map((d) => d.dunning_level))].sort((a, b) => a - b),
    [items],
  );

  const {
    query,
    statusFilter,
    setStatusFilter,
    idFilter,
    setIdFilter,
    levelFilter,
    setLevelFilter,
    getDateFilter,
    setDateFilterFrom,
    setDateFilterTo,
    sort,
    order,
    setSort,
    clearSort,
    filtered,
    filtersActive,
    resetFilters,
  } = useFinanceDocumentBrowseFilters(
    items,
    (d) => [d.dunning_number, d.status],
    {
      getStatus: (d) => d.status,
      getDocumentNumber: (d) => d.dunning_number,
      getLevel: (d) => d.dunning_level,
      getDateValue: (d, field) => {
        if (field === "dueDate") return d.due_date;
        if (field === "issueDate") return d.issue_date;
        return null;
      },
      dateFields: ["dueDate", "issueDate"],
      getSortValue: (d, column) => {
        switch (column) {
          case "id":
            return d.dunning_number;
          case "level":
            return d.dunning_level;
          case "status":
            return d.status;
          case "dueDate":
            return d.due_date;
          case "issueDate":
            return d.issue_date;
          default:
            return null;
        }
      },
    },
    listSearchQuery,
  );

  const sortProps = (column: DunningColumnId) =>
    financeColumnSortProps(column, sort, order, setSort, clearSort);

  const atlasHint = aiAvailable
    ? {
        title: t("dashboard.aiAssistant.dunning.title"),
        body: [
          t("dashboard.aiAssistant.dunning.description"),
          aiCustomers.length === 0 ? t("dashboard.aiAssistant.dunning.emptyCustomers") : null,
        ]
          .filter(Boolean)
          .join(" "),
      }
    : null;
  const showAtlasPanel = aiAvailable && (aiCustomers.length > 0 || aiDrafts.length > 0);

  return (
    <FinanceDocumentListDialogHost regionalSettings={regionalSettings} canWrite={canWrite} canDeleteDrafts={canDeleteDrafts}>
      <div className={MODULE_HUB_PAGE_PANEL_CLASS}>
      {canWrite ? (
        <FinanceDunningCreateDialog open={createOpen} onOpenChange={setCreateOpen} options={createOptions} />
      ) : null}
      <FinanceDocumentBrowseListShell
      title={t("financeDunning.title")}
      searchId="finance-dunning-search"
      searchValue={query}
      onSearchChange={() => {}}
      filtersActive={filtersActive}
      onResetFilters={resetFilters}
      hint={atlasHint}
      toolbarEnd={
        <>
          {showAtlasPanel ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={LIST_BROWSE_SHELL_HEADER_BUTTON_CLASS}
              data-keep-mobile-label
              aria-label={t("dashboard.aiAssistant.dunning.openPanel")}
              onClick={() => setDraftOpen(true)}
            >
              <Sparkles className="size-3.5" aria-hidden />
              {t("dashboard.aiAssistant.dunning.openPanel")}
            </Button>
          ) : null}
          <ListBrowseFiltersPopover
            title={t("finance.documentsHub.documentListFiltersTitle")}
            filtersActive={
              statusFilter !== "" || idFilter.trim() !== "" || levelFilter !== ""
            }
            fields={[
              {
                id: "status",
                label: t("common.status"),
                value: statusFilter,
                onChange: setStatusFilter,
                options: [
                  { value: "", label: t("projects.list.statusAll") },
                  ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
                ],
              },
              {
                type: "text",
                id: "id",
                label: t("common.id"),
                value: idFilter,
                onChange: setIdFilter,
              },
              {
                id: "level",
                label: t("financeDunning.level"),
                value: levelFilter,
                onChange: setLevelFilter,
                options: [
                  { value: "", label: t("projects.list.statusAll") },
                  ...dunningLevels.map((level) => ({
                    value: String(level),
                    label: level === 0 ? t("financeDunning.levelReminder") : String(level),
                  })),
                ],
              },
            ]}
          />
          <ListTableColumnVisibility
            columns={tableLayout.toggleableColumns}
            visibility={tableLayout.visibility}
            onVisibilityChange={(id, visible) =>
              tableLayout.setColumnVisible(id as DunningColumnId, visible)
            }
          />
        </>
      }
      count={filtered.length}
      countLabel={t("financeDunning.title")}
    >
      <AppTable
        className={FINANCE_DOCUMENT_LIST_TABLE_CLASS}
        style={{ minWidth: tableLayout.tableMinWidth }}
      >
        <ListBrowseTableColGroup
          columns={listBrowseTableColGroup(tableLayout.visibleColumnIds, (id) =>
            tableLayout.getWidth(id as DunningColumnId),
          )}
        />
        <AppTableHeader>
          <TableRow>
            <AppTableHead onResizeStart={resize("id")}>
              <FinanceDocumentTextTableHeader
                title={t("common.id")}
                filterValue={idFilter}
                onFilterChange={setIdFilter}
                {...sortProps("id")}
              />
            </AppTableHead>
            {tableLayout.isColumnVisible("level") ? (
              <AppTableHead onResizeStart={resize("level")}>
                <FinanceDocumentLevelTableHeader
                  title={t("financeDunning.level")}
                  levels={dunningLevels}
                  filterValue={levelFilter}
                  onFilterChange={setLevelFilter}
                  {...sortProps("level")}
                />
              </AppTableHead>
            ) : null}
            {tableLayout.isColumnVisible("status") ? (
              <AppTableHead onResizeStart={resize("status")}>
                <FinanceDocumentStatusTableHeader
                  title={t("common.status")}
                  statusLabels={statusLabels}
                  filterValue={statusFilter}
                  onFilterChange={setStatusFilter}
                  {...sortProps("status")}
                />
              </AppTableHead>
            ) : null}
            {tableLayout.isColumnVisible("dueDate") ? (
              <AppTableHead onResizeStart={resize("dueDate")}>
                <FinanceDocumentDateRangeTableHeader
                  title={t("financeDunning.dueDate")}
                  fromValue={getDateFilter("dueDate").from}
                  toValue={getDateFilter("dueDate").to}
                  onFromChange={(v) => setDateFilterFrom("dueDate", v)}
                  onToChange={(v) => setDateFilterTo("dueDate", v)}
                  {...sortProps("dueDate")}
                />
              </AppTableHead>
            ) : null}
            {tableLayout.isColumnVisible("issueDate") ? (
              <AppTableHead onResizeStart={resize("issueDate")}>
                <FinanceDocumentDateRangeTableHeader
                  title={t("financeDunning.issueDate")}
                  fromValue={getDateFilter("issueDate").from}
                  toValue={getDateFilter("issueDate").to}
                  onFromChange={(v) => setDateFilterFrom("issueDate", v)}
                  onToChange={(v) => setDateFilterTo("issueDate", v)}
                  {...sortProps("issueDate")}
                />
              </AppTableHead>
            ) : null}
          </TableRow>
        </AppTableHeader>
        <TableBody>
          {filtered.length === 0 ? (
            <AppTableEmptyRow colSpan={tableLayout.colSpan}>{t("financeDunning.noItems")}</AppTableEmptyRow>
          ) : (
            filtered.map((d) => (
              <FinanceDocumentListContextRow key={d.id} kind="dunning" documentId={d.id} status={d.status}>
                <AppTableCell className="font-mono text-xs font-medium text-muted-foreground">
                  <FinanceDocumentNumberLink
                    kind="dunning"
                    documentId={d.id}
                    label={d.dunning_number}
                  />
                </AppTableCell>
                {tableLayout.isColumnVisible("level") ? (
                  <AppTableCell>
                    {d.dunning_level === 0
                      ? t("financeDunning.levelReminder")
                      : t("financeDunning.levelValue", { level: d.dunning_level })}
                  </AppTableCell>
                ) : null}
                {tableLayout.isColumnVisible("status") ? (
                  <AppTableCell>
                    <Badge variant={financeDocumentStatusBadgeVariant(d.status)}>
                      {statusLabels[d.status] ?? d.status}
                    </Badge>
                  </AppTableCell>
                ) : null}
                {tableLayout.isColumnVisible("dueDate") ? (
                  <AppTableCell className="text-xs">{fmt.date(d.due_date)}</AppTableCell>
                ) : null}
                {tableLayout.isColumnVisible("issueDate") ? (
                  <AppTableCell className="text-xs">{fmt.date(d.issue_date)}</AppTableCell>
                ) : null}
              </FinanceDocumentListContextRow>
            ))
          )}
        </TableBody>
      </AppTable>
      </FinanceDocumentBrowseListShell>
      {showAtlasPanel ? (
        <Dialog open={draftOpen} onOpenChange={setDraftOpen}>
          <DialogContent className={formDialogContentClass} open={draftOpen}>
            <DialogHeader className="shrink-0">
              <DialogTitle>{t("dashboard.aiAssistant.dunning.title")}</DialogTitle>
              <DialogDescription>
                {t("dashboard.aiAssistant.dunning.description")}
              </DialogDescription>
            </DialogHeader>
            <ModalDialogBody variant="form" centered={false}>
              <AiDunningPanel customers={aiCustomers} drafts={aiDrafts} hideIntro />
            </ModalDialogBody>
          </DialogContent>
        </Dialog>
      ) : null}
      </div>
    </FinanceDocumentListDialogHost>
  );
}
