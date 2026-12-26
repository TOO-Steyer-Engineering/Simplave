"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import { useAtlasCreateQuery } from "@/lib/ai/use-atlas-create-query";
import type { PointerEvent as ReactPointerEvent } from "react";
import { CrmScoreBandBadge } from "@/app/(main)/dashboard/crm/CrmDashboardClient";
import { LeadCreateDialog } from "@/components/crm/LeadCreateDialog";
import { LeadFormDialog } from "@/components/crm/LeadFormDialog";
import { LeadViewDialog } from "@/components/crm/LeadViewDialog";
import { useCrmLeadsBrowseLayout, type CrmLeadsColumnId } from "@/components/crm/use-crm-leads-browse-layout";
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
import { Button } from "@/components/ui/button";
import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { useT } from "@/i18n/useT";
import type { CrmLeadFormInitial, CrmLeadRow, CrmOwnerOption, CrmPipelineStage } from "@/lib/crm/types";
import { crmLeadToFormInitial } from "@/lib/crm/crm-utils";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  listTableNameCellCol,
  listTableTruncateCellCol,
  LIST_TABLE_CLASS,
} from "@/lib/ui/list-table-patterns";
import {
  CRM_LEAD_SOURCE_VALUES,
  CRM_LEAD_STATUS_VALUES,
  CRM_LEADS_DEFAULT_QUERY,
  crmLeadsQueryActive,
  filterCrmLeadRows,
  sortCrmLeadRows,
} from "./crm-leads-client-query";
import { buildDistinctTextFilterOptions } from "@/lib/ui/text-column-filter-options";

function formatLeadDisplayId(id: string): string {
  return `LD-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

type Props = {
  leads: CrmLeadRow[];
  leadViewById: Record<string, CrmLeadFormInitial>;
  stages: CrmPipelineStage[];
  ownerOptions: CrmOwnerOption[];
  canWrite: boolean;
  defaultStageId: string;
  defaultOwnerUserId: string;
};

export function LeadsListClient({
  leads,
  leadViewById,
  stages,
  ownerOptions,
  canWrite,
  defaultStageId,
  defaultOwnerUserId,
}: Props) {
  const t = useT();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseQuery, setBrowseQuery] = useState(CRM_LEADS_DEFAULT_QUERY);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaults, setCreateDefaults] = useState<{
    company?: string;
    contact_name?: string;
  }>({});
  const [viewLead, setViewLead] = useState<CrmLeadFormInitial | null>(null);
  const [viewLeadRow, setViewLeadRow] = useState<CrmLeadRow | null>(null);

  useAtlasCreateQuery(canWrite, (prefill) => {
    setCreateDefaults({
      ...(prefill.company ? { company: prefill.company } : {}),
      ...(prefill.contact ? { contact_name: prefill.contact } : {}),
    });
    setCreateOpen(true);
  });
  const [editLead, setEditLead] = useState<CrmLeadFormInitial | null>(null);

  const layout = useCrmLeadsBrowseLayout(t);
  const resize = (id: CrmLeadsColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const sourceLabels = useMemo(
    () =>
      Object.fromEntries(CRM_LEAD_SOURCE_VALUES.map((source) => [source, t(`crm.source.${source}`)])),
    [t],
  );

  const statusLabels = useMemo(
    () =>
      Object.fromEntries(CRM_LEAD_STATUS_VALUES.map((status) => [status, t(`crm.status.${status}`)])),
    [t],
  );

  const allLabel = t("projects.list.statusAll");

  const idFilterOptions = useMemo(
    () =>
      buildDistinctTextFilterOptions(leads, (l) => l.id, allLabel, {
        formatLabel: (id) => formatLeadDisplayId(id),
      }),
    [leads, allLabel],
  );

  const companyFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(leads, (l) => l.company, allLabel),
    [leads, allLabel],
  );

  const contactFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(leads, (l) => l.contact_name, allLabel),
    [leads, allLabel],
  );

  const filtered = useMemo(() => {
    const filteredRows = filterCrmLeadRows(leads, {
      query,
      stage: browseQuery.stage,
      source: browseQuery.source,
      status: browseQuery.status,
      filter_id: browseQuery.filter_id,
      filter_company: browseQuery.filter_company,
      filter_contact: browseQuery.filter_contact,
      sourceLabels,
      statusLabels,
    });
    return sortCrmLeadRows(filteredRows, browseQuery.sort, browseQuery.order);
  }, [leads, query, browseQuery, sourceLabels, statusLabels]);

  const tableFiltersActive = crmLeadsQueryActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseQuery(CRM_LEADS_DEFAULT_QUERY);
  }

  const sort = browseQuery.sort;
  const order = browseQuery.order;

  function setSort(column: string, sortOrder: "asc" | "desc") {
    setBrowseQuery((prev) => ({ ...prev, sort: column, order: sortOrder }));
  }

  function clearSort() {
    setBrowseQuery((prev) => ({
      ...prev,
      sort: CRM_LEADS_DEFAULT_QUERY.sort,
      order: CRM_LEADS_DEFAULT_QUERY.order,
    }));
  }

  const stageFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...stages.map((stage) => ({ value: stage.id, label: stage.label })),
  ];

  const sourceFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...CRM_LEAD_SOURCE_VALUES.map((source) => ({
      value: source,
      label: sourceLabels[source],
    })),
  ];

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...CRM_LEAD_STATUS_VALUES.map((status) => ({
      value: status,
      label: statusLabels[status],
    })),
  ];

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("crm.leads.title")}
        searchId="crm-leads-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <>
            <ListBrowseFiltersPopover
              title={t("common.filter")}
              filtersActive={Boolean(browseQuery.status || browseQuery.stage || browseQuery.source)}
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
                  id: "source",
                  label: t("crm.leads.source"),
                  value: browseQuery.source,
                  onChange: (value) => setBrowseQuery((prev) => ({ ...prev, source: value })),
                  options: sourceFilterOptions,
                },
              ]}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as CrmLeadsColumnId, visible)
              }
            />
          </>
        }
      />

      {canWrite ? (
        <LeadCreateDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          stages={stages}
          ownerOptions={ownerOptions}
          defaultStageId={defaultStageId}
          defaultOwnerUserId={defaultOwnerUserId}
          defaults={createDefaults}
        />
      ) : null}

      <ListBrowseTableSlot>
      <AppTable className={LIST_TABLE_CLASS}>
        <ListBrowseTableColGroup
          columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
            layout.getWidth(id as CrmLeadsColumnId),
          )}
        />
        <AppTableHeader>
          <TableRow>
            {layout.isColumnVisible("id") ? (
              <AppTableHead onResizeStart={resize("id")}>
                <AppTableColumnHeader
                  title={t("common.id")}
                  sortActive={sort === "id"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => setSort("id", "asc")}
                  onSortDesc={() => setSort("id", "desc")}
                  onClearSort={clearSort}
                  filterValue={browseQuery.filter_id}
                  filterActive={Boolean(browseQuery.filter_id)}
                  filterOptions={idFilterOptions}
                  onFilterChange={(value) =>
                    setBrowseQuery((prev) => ({ ...prev, filter_id: value }))
                  }
                  menuContentClassName="max-h-64 overflow-y-auto"
                />
              </AppTableHead>
            ) : null}
            <AppTableHead onResizeStart={resize("company")}>
              <AppTableColumnHeader
                title={t("crm.leads.company")}
                sortActive={sort === "company"}
                sortOrder={order === "desc" ? "desc" : "asc"}
                onSortAsc={() => setSort("company", "asc")}
                onSortDesc={() => setSort("company", "desc")}
                onClearSort={clearSort}
                filterValue={browseQuery.filter_company}
                filterActive={Boolean(browseQuery.filter_company)}
                filterOptions={companyFilterOptions}
                onFilterChange={(value) =>
                  setBrowseQuery((prev) => ({ ...prev, filter_company: value }))
                }
                menuContentClassName="max-h-64 overflow-y-auto"
              />
            </AppTableHead>
            {layout.isColumnVisible("contact") ? (
              <AppTableHead onResizeStart={resize("contact")}>
                <AppTableColumnHeader
                  title={t("crm.leads.contact")}
                  sortActive={sort === "contact"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => setSort("contact", "asc")}
                  onSortDesc={() => setSort("contact", "desc")}
                  onClearSort={clearSort}
                  filterValue={browseQuery.filter_contact}
                  filterActive={Boolean(browseQuery.filter_contact)}
                  filterOptions={contactFilterOptions}
                  onFilterChange={(value) =>
                    setBrowseQuery((prev) => ({ ...prev, filter_contact: value }))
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
            {layout.isColumnVisible("source") ? (
              <AppTableHead onResizeStart={resize("source")}>
                <AppTableColumnHeader
                  title={t("crm.leads.source")}
                  sortable={false}
                  filterValue={browseQuery.source}
                  filterActive={Boolean(browseQuery.source)}
                  filterOptions={sourceFilterOptions}
                  onFilterChange={(value) => setBrowseQuery((prev) => ({ ...prev, source: value }))}
                />
              </AppTableHead>
            ) : null}
            {layout.isColumnVisible("score") ? (
              <AppTableHead onResizeStart={resize("score")}>
                <AppTableColumnHeader
                  title={t("crm.leads.score")}
                  sortActive={sort === "score"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => setSort("score", "asc")}
                  onSortDesc={() => setSort("score", "desc")}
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
            filtered.map((lead) => (
              <TableRow key={lead.id}>
                {layout.isColumnVisible("id") ? (
                  <AppTableCell className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                    {formatLeadDisplayId(lead.id)}
                  </AppTableCell>
                ) : null}
                <AppTableCell className={listTableNameCellCol()}>
                  <ListTablePrimaryLink
                    label={lead.company}
                    onClick={() => {
                      setViewLead(leadViewById[lead.id] ?? crmLeadToFormInitial(lead));
                      setViewLeadRow(lead);
                    }}
                  />
                </AppTableCell>
                {layout.isColumnVisible("contact") ? (
                  <AppTableCell className={listTableTruncateCellCol()}>
                    {lead.contact_name ?? "—"}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("stage") ? (
                  <AppTableCell className={listTableTruncateCellCol()}>
                    {lead.stage_label ?? "—"}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("source") ? (
                  <AppTableCell className={listTableTruncateCellCol()}>
                    {sourceLabels[lead.source]}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("score") ? (
                  <AppTableCell>
                    <div className="flex min-w-0 items-center gap-2">
                      <CrmScoreBandBadge band={lead.score_band} />
                      <span className="text-xs tabular-nums">{lead.score}</span>
                    </div>
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("status") ? (
                  <AppTableCell className="py-2 whitespace-normal">
                    <Badge
                      variant={
                        lead.status === "won" ? "default" : lead.status === "lost" ? "destructive" : "secondary"
                      }
                      className="text-[0.65rem]"
                    >
                      {statusLabels[lead.status]}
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
        {filtered.length} / {leads.length}
      </p>

      <LeadViewDialog
        open={!!viewLead}
        lead={viewLead}
        stages={stages}
        ownerOptions={ownerOptions}
        score={viewLeadRow?.score}
        scoreBand={viewLeadRow?.score_band}
        status={viewLeadRow?.status}
        onClose={() => {
          setViewLead(null);
          setViewLeadRow(null);
        }}
        onEdit={() => {
          if (viewLead) {
            setEditLead(viewLead);
            setViewLead(null);
            setViewLeadRow(null);
          }
        }}
        canWrite={canWrite}
      />

      <LeadFormDialog
        open={!!editLead}
        initial={editLead}
        stages={stages}
        ownerOptions={ownerOptions}
        onClose={() => setEditLead(null)}
      />
    </ListBrowsePageFrame>
  );
}
