"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useCrmOpportunitiesBrowseLayout, type CrmOpportunitiesColumnId } from "@/components/crm/use-crm-opportunities-browse-layout";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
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
import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { useT } from "@/i18n/useT";
import type { CrmOpportunityRow, CrmPipelineStage } from "@/lib/crm/types";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  listTableNameCellCol,
  listTableTruncateCellCol,
  LIST_TABLE_CLASS,
} from "@/lib/ui/list-table-patterns";
import { buildDistinctTextFilterOptions } from "@/lib/ui/text-column-filter-options";
import {
  CRM_OPPORTUNITIES_DEFAULT_QUERY,
  CRM_OPPORTUNITY_STATUS_VALUES,
  crmOpportunitiesQueryActive,
  filterCrmOpportunityRows,
  sortCrmOpportunityRows,
} from "./crm-opportunities-client-query";

type Props = {
  opportunities: CrmOpportunityRow[];
  stages: CrmPipelineStage[];
};

export function OpportunitiesListClient({ opportunities, stages }: Props) {
  const t = useT();
  const router = useRouter();
  const fmt = useRegionalFormatters();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseQuery, setBrowseQuery] = useState(CRM_OPPORTUNITIES_DEFAULT_QUERY);

  const layout = useCrmOpportunitiesBrowseLayout(t);
  const resize = (id: CrmOpportunitiesColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const statusLabels = useMemo(
    () =>
      Object.fromEntries(
        CRM_OPPORTUNITY_STATUS_VALUES.map((status) => [status, t(`crm.status.${status}`)]),
      ),
    [t],
  );

  const allLabel = t("projects.list.statusAll");

  const nameFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(opportunities, (o) => o.name, allLabel),
    [opportunities, allLabel],
  );

  const leadFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(opportunities, (o) => o.lead_company, allLabel),
    [opportunities, allLabel],
  );

  const filtered = useMemo(() => {
    const filteredRows = filterCrmOpportunityRows(opportunities, {
      query,
      stage: browseQuery.stage,
      status: browseQuery.status,
      filter_name: browseQuery.filter_name,
      filter_lead: browseQuery.filter_lead,
      statusLabels,
    });
    return sortCrmOpportunityRows(filteredRows, browseQuery.sort, browseQuery.order);
  }, [opportunities, query, browseQuery, statusLabels]);

  const tableFiltersActive = crmOpportunitiesQueryActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseQuery(CRM_OPPORTUNITIES_DEFAULT_QUERY);
  }

  const sort = browseQuery.sort;
  const order = browseQuery.order;

  function setSort(column: string, sortOrder: "asc" | "desc") {
    setBrowseQuery((prev) => ({ ...prev, sort: column, order: sortOrder }));
  }

  function clearSort() {
    setBrowseQuery((prev) => ({
      ...prev,
      sort: CRM_OPPORTUNITIES_DEFAULT_QUERY.sort,
      order: CRM_OPPORTUNITIES_DEFAULT_QUERY.order,
    }));
  }

  const stageFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...stages.map((stage) => ({ value: stage.id, label: stage.label })),
  ];

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...CRM_OPPORTUNITY_STATUS_VALUES.map((status) => ({
      value: status,
      label: statusLabels[status],
    })),
  ];

  function formatValue(valueMinor: number): string {
    return fmt.currency(valueMinor);
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("crm.opportunities.title")}
        searchId="crm-opportunities-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <>
            <ListBrowseFiltersPopover
              title={t("common.filter")}
              filtersActive={Boolean(browseQuery.status || browseQuery.stage || browseQuery.filter_name)}
              fields={[
                {
                  id: "status",
                  label: t("common.status"),
                  value: browseQuery.status,
                  onChange: (value) => setBrowseQuery((prev) => ({ ...prev, status: value })),
                  options: statusFilterOptions,
                },
                {
                  id: "stage",
                  label: t("crm.leads.stage"),
                  value: browseQuery.stage,
                  onChange: (value) => setBrowseQuery((prev) => ({ ...prev, stage: value })),
                  options: stageFilterOptions,
                },
                {
                  type: "text",
                  id: "name",
                  label: t("common.name"),
                  value: browseQuery.filter_name,
                  onChange: (value) => setBrowseQuery((prev) => ({ ...prev, filter_name: value })),
                },
              ]}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as CrmOpportunitiesColumnId, visible)
              }
            />
          </>
        }
      />

      <ListBrowseTableSlot>
      <AppTable className={LIST_TABLE_CLASS}>
        <ListBrowseTableColGroup
          columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
            layout.getWidth(id as CrmOpportunitiesColumnId),
          )}
        />
        <AppTableHeader>
          <TableRow>
            <AppTableHead onResizeStart={resize("name")}>
              <AppTableColumnHeader
                title={t("common.name")}
                sortActive={sort === "name"}
                sortOrder={order === "desc" ? "desc" : "asc"}
                onSortAsc={() => setSort("name", "asc")}
                onSortDesc={() => setSort("name", "desc")}
                onClearSort={clearSort}
                filterValue={browseQuery.filter_name}
                filterActive={Boolean(browseQuery.filter_name)}
                filterOptions={nameFilterOptions}
                onFilterChange={(value) =>
                  setBrowseQuery((prev) => ({ ...prev, filter_name: value }))
                }
                menuContentClassName="max-h-64 overflow-y-auto"
              />
            </AppTableHead>
            {layout.isColumnVisible("lead") ? (
              <AppTableHead onResizeStart={resize("lead")}>
                <AppTableColumnHeader
                  title={t("crm.opportunities.lead")}
                  sortActive={sort === "lead"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => setSort("lead", "asc")}
                  onSortDesc={() => setSort("lead", "desc")}
                  onClearSort={clearSort}
                  filterValue={browseQuery.filter_lead}
                  filterActive={Boolean(browseQuery.filter_lead)}
                  filterOptions={leadFilterOptions}
                  onFilterChange={(value) =>
                    setBrowseQuery((prev) => ({ ...prev, filter_lead: value }))
                  }
                  menuContentClassName="max-h-64 overflow-y-auto"
                />
              </AppTableHead>
            ) : null}
            {layout.isColumnVisible("stage") ? (
              <AppTableHead onResizeStart={resize("stage")}>
                <AppTableColumnHeader
                  title={t("crm.leads.stage")}
                  sortable={false}
                  filterValue={browseQuery.stage}
                  filterActive={Boolean(browseQuery.stage)}
                  filterOptions={stageFilterOptions}
                  onFilterChange={(value) => setBrowseQuery((prev) => ({ ...prev, stage: value }))}
                />
              </AppTableHead>
            ) : null}
            {layout.isColumnVisible("value") ? (
              <AppTableHead onResizeStart={resize("value")}>
                <AppTableColumnHeader
                  title={t("crm.opportunities.value")}
                  sortActive={sort === "value"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => setSort("value", "asc")}
                  onSortDesc={() => setSort("value", "desc")}
                  onClearSort={clearSort}
                />
              </AppTableHead>
            ) : null}
            {layout.isColumnVisible("probability") ? (
              <AppTableHead onResizeStart={resize("probability")}>
                <AppTableColumnHeader
                  title={t("crm.opportunities.probability")}
                  sortActive={sort === "probability"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => setSort("probability", "asc")}
                  onSortDesc={() => setSort("probability", "desc")}
                  onClearSort={clearSort}
                />
              </AppTableHead>
            ) : null}
            {layout.isColumnVisible("status") ? (
              <AppTableHead onResizeStart={resize("status")}>
                <AppTableColumnHeader
                  title={t("common.status")}
                  sortable={false}
                  filterValue={browseQuery.status}
                  filterActive={Boolean(browseQuery.status)}
                  filterOptions={statusFilterOptions}
                  onFilterChange={(value) => setBrowseQuery((prev) => ({ ...prev, status: value }))}
                />
              </AppTableHead>
            ) : null}
          </TableRow>
        </AppTableHeader>
        <TableBody>
          {filtered.length === 0 ? (
            <AppTableEmptyRow colSpan={layout.colSpan}>{t("common.noResults")}</AppTableEmptyRow>
          ) : (
            filtered.map((o) => (
              <TableRow key={o.id}>
                <AppTableCell className={listTableNameCellCol()}>
                  <ListTablePrimaryLink
                    label={o.name}
                    onClick={() => router.push(Routes.crm.opportunity(o.id))}
                  />
                </AppTableCell>
                {layout.isColumnVisible("lead") ? (
                  <AppTableCell className={listTableTruncateCellCol()}>
                    {o.lead_company ?? "—"}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("stage") ? (
                  <AppTableCell className={listTableTruncateCellCol()}>
                    {o.stage_label ?? "—"}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("value") ? (
                  <AppTableCell className="min-w-0 truncate text-xs tabular-nums text-muted-foreground">
                    {formatValue(o.value_minor)}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("probability") ? (
                  <AppTableCell className="min-w-0 truncate text-xs tabular-nums text-muted-foreground">
                    {o.probability}%
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("status") ? (
                  <AppTableCell className="py-2 whitespace-normal">
                    <Badge
                      variant={
                        o.status === "won" ? "default" : o.status === "lost" ? "destructive" : "secondary"
                      }
                      className="text-[0.65rem]"
                    >
                      {statusLabels[o.status]}
                    </Badge>
                  </AppTableCell>
                ) : null}
              </TableRow>
            ))
          )}
        </TableBody>
      </AppTable>
      </ListBrowseTableSlot>

      <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} / {opportunities.length}
      </p>
    </ListBrowsePageFrame>
  );
}
