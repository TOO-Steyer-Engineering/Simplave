"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRouter } from "next/navigation";
import { Eye, HandHelping, Pencil, Trash2 } from "lucide-react";
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import { HrAssetAssignDialog } from "@/components/hr/HrAssetAssignDialog";
import { HrAssetCreateDialog } from "@/components/hr/HrAssetCreateDialog";
import { HrAssetViewDialog } from "@/components/hr/HrAssetViewDialog";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { Badge } from "@/components/ui/badge";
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
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { Button } from "@/components/ui/button";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { useT } from "@/i18n/useT";
import {
  ASSETS_BROWSE_DEFAULT_QUERY,
  assetsBrowseFiltersActive,
  filterAssetsRows,
  sortAssetsRows,
  type AssetsBrowseQuery,
} from "./_lib/assets-client-query";
import { deleteAssetAction } from "./actions";
import type {
  HrAssetAssignmentRow,
  HrAssetCategoryRow,
  HrAssetRow,
  HrEmployeeOption,
} from "@/lib/hr/assets-types";
import { assetCategoryLabel, assignmentEmployeeName } from "@/lib/hr/assets-types";
import { HR_ASSET_STATUS_VALUES } from "@/lib/hr/assets-ui-patterns";
import {
  useAssetsBrowseLayout,
  type HrAssetsBrowseColumnId,
} from "@/lib/hr/use-assets-browse-layout";
import { Routes } from "@/lib/routes";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";

type Props = {
  assets: HrAssetRow[];
  categories: HrAssetCategoryRow[];
  assignments: HrAssetAssignmentRow[];
  allAssignments: HrAssetAssignmentRow[];
  employees: HrEmployeeOption[];
  browseQuery: AssetsBrowseQuery;
  canWrite: boolean;
  displayCurrencyCode: string;
  /** Nur Ausstattung mit aktiver Zuweisung an diesen Mitarbeiter (Self-Service). */
  lockedEmployeeId?: string;
  selfServiceMode?: boolean;
  browseBasePath?: string;
  /** Keine URL-Sync — z. B. Hub-Modal. */
  embedded?: boolean;
};

function statusLabel(t: (k: string) => string, status: string): string {
  const keyMap: Record<string, string> = {
    AVAILABLE: "dashboard.personnel.hrCore.assets.status.available",
    ASSIGNED: "dashboard.personnel.hrCore.assets.status.assigned",
    MAINTENANCE: "dashboard.personnel.hrCore.assets.status.maintenance",
    DISPOSED: "dashboard.personnel.hrCore.assets.status.disposed",
    LOST: "dashboard.personnel.hrCore.assets.status.disposed",
  };
  return t(keyMap[status] ?? status);
}

export function HrCoreAssetsClient({
  assets,
  categories,
  assignments,
  allAssignments,
  employees,
  browseQuery,
  canWrite,
  displayCurrencyCode,
  lockedEmployeeId,
  selfServiceMode = false,
  browseBasePath = Routes.inventory.assets,
  embedded = false,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [serialFilter, setSerialFilter] = useState("");
  const [assignedToFilter, setAssignedToFilter] = useState("");
  const [localCategories, setLocalCategories] = useState(categories);
  const [createOpen, setCreateOpen] = useState(false);
  const [editAsset, setEditAsset] = useState<HrAssetRow | null>(null);
  const [viewAsset, setViewAsset] = useState<HrAssetRow | null>(null);
  const [assignAssetRow, setAssignAssetRow] = useState<HrAssetRow | null>(null);
  const [localBrowseQuery, setLocalBrowseQuery] = useState(browseQuery);
  const activeBrowseQuery = embedded ? localBrowseQuery : browseQuery;

  const layout = useAssetsBrowseLayout(t, {
    storageKey: selfServiceMode ? "easy-erp:self-service-assets-browse-v1" : undefined,
    selfService: selfServiceMode,
  });
  const resize = (id: HrAssetsBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const activeAssignmentByAsset = useMemo(() => {
    const map = new Map<string, HrAssetAssignmentRow>();
    for (const a of assignments) {
      if (!a.returned_at) map.set(a.asset_id, a);
    }
    return map;
  }, [assignments]);

  const employeeAssetIds = useMemo(() => {
    if (!lockedEmployeeId) return null;
    const ids = new Set<string>();
    for (const assignment of allAssignments) {
      if (assignment.employee_id === lockedEmployeeId && !assignment.returned_at) {
        ids.add(assignment.asset_id);
      }
    }
    return ids;
  }, [allAssignments, lockedEmployeeId]);

  const scopedAssets = useMemo(() => {
    if (!employeeAssetIds) return assets;
    return assets.filter((row) => employeeAssetIds.has(row.id));
  }, [assets, employeeAssetIds]);

  const filtered = useMemo(() => {
    const rows = filterAssetsRows(scopedAssets, query, activeBrowseQuery).filter((row) => {
      if (serialFilter.trim()) {
        const serial = (row.serial_number ?? "").toLowerCase();
        if (!serial.includes(serialFilter.trim().toLowerCase())) return false;
      }
      const activeAssign = activeAssignmentByAsset.get(row.id);
      if (assignedToFilter === "__unassigned__" && activeAssign) return false;
      if (assignedToFilter && assignedToFilter !== "__unassigned__") {
        if (!activeAssign || activeAssign.employee_id !== assignedToFilter) return false;
      }
      return true;
    });
    return sortAssetsRows(rows, activeBrowseQuery.sort, activeBrowseQuery.order);
  }, [scopedAssets, query, activeBrowseQuery, serialFilter, assignedToFilter, activeAssignmentByAsset]);

  const browseFiltersActive =
    assetsBrowseFiltersActive(activeBrowseQuery) ||
    query.trim() !== "" ||
    Boolean(serialFilter.trim() || assignedToFilter);

  function navigate(next: Partial<AssetsBrowseQuery>) {
    const merged = { ...activeBrowseQuery, ...next };
    if (embedded) {
      setLocalBrowseQuery(merged);
      return;
    }
    const params = new URLSearchParams();
    if (!selfServiceMode) params.set("tab", "assets");
    if (merged.status) params.set("status", merged.status);
    if (merged.categoryId) params.set("category_id", merged.categoryId);
    if (merged.sort !== ASSETS_BROWSE_DEFAULT_QUERY.sort) params.set("sort", merged.sort);
    if (merged.order !== ASSETS_BROWSE_DEFAULT_QUERY.order) params.set("order", merged.order);
    const qs = params.toString();
    router.push(qs ? `${browseBasePath}?${qs}` : browseBasePath);
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    setSerialFilter("");
    setAssignedToFilter("");
    if (embedded) {
      setLocalBrowseQuery(ASSETS_BROWSE_DEFAULT_QUERY);
      return;
    }
    router.push(selfServiceMode ? browseBasePath : `${browseBasePath}?tab=assets`);
  }

  const allLabel = t("projects.list.statusAll");

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...HR_ASSET_STATUS_VALUES.map((s) => ({
      value: s,
      label: statusLabel(t, s),
    })),
  ];

  const categoryFilterOptions = [
    { value: "", label: allLabel },
    ...localCategories.map((c) => ({ value: c.id, label: c.name })),
  ];

  const assignedToFilterOptions = useMemo(() => {
    const assignedIds = new Set<string>();
    for (const assignment of allAssignments) {
      if (!assignment.returned_at) assignedIds.add(assignment.employee_id);
    }
    const options = employees
      .filter((e) => assignedIds.has(e.id))
      .map((e) => ({ value: e.id, label: `${e.last_name} ${e.first_name}`.trim() }))
      .sort((a, b) => a.label.localeCompare(b.label));
    return [
      { value: "", label: allLabel },
      { value: "__unassigned__", label: t("dashboard.tasks.unassigned") },
      ...options,
    ];
  }, [allAssignments, employees, allLabel, t]);

  const visibleColumnIds = layout.visibleColumnIds;
  const tableMinWidth = useMemo(
    () => visibleColumnIds.reduce((sum, id) => sum + layout.getWidth(id), 0),
    [visibleColumnIds, layout],
  );

  async function handleDelete(assetId: string) {
    if (!confirm(t("hrAssets.confirmDelete"))) return;
    await deleteAssetAction(assetId);
    router.refresh();
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        showTitle={false}
        searchId="hr-assets-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <>
            <ListBrowseFiltersPopover
              title={t("common.filter")}
              filtersActive={Boolean(
                activeBrowseQuery.status || activeBrowseQuery.categoryId || assignedToFilter,
              )}
              fields={[
                {
                  id: "status",
                  label: t("dashboard.personnel.hrCore.assets.table.status"),
                  value: activeBrowseQuery.status,
                  onChange: (value) => navigate({ status: value }),
                  options: statusFilterOptions,
                },
                {
                  id: "category",
                  label: t("dashboard.personnel.hrCore.assets.table.category"),
                  value: activeBrowseQuery.categoryId,
                  onChange: (value) => navigate({ categoryId: value }),
                  options: categoryFilterOptions,
                },
                {
                  id: "assigned",
                  label: t("hrAssets.colAssignedTo"),
                  value: assignedToFilter,
                  onChange: setAssignedToFilter,
                  options: assignedToFilterOptions,
                },
              ]}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as HrAssetsBrowseColumnId, visible)
              }
            />
          </>
        }
      />

      <HrAssetCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
        categories={localCategories}
        onCategoriesChange={setLocalCategories}
      />
      <HrAssetCreateDialog
        open={!!editAsset}
        onOpenChange={(open) => !open && setEditAsset(null)}
        mode="edit"
        asset={editAsset}
        categories={localCategories}
        onCategoriesChange={setLocalCategories}
      />
      <HrAssetViewDialog
        open={!!viewAsset}
        onOpenChange={(open) => !open && setViewAsset(null)}
        asset={viewAsset}
        assignments={allAssignments}
        assignedToName={
          viewAsset
            ? (activeAssignmentByAsset.get(viewAsset.id)
                ? assignmentEmployeeName(activeAssignmentByAsset.get(viewAsset.id)!)
                : null)
            : null
        }
        displayCurrencyCode={displayCurrencyCode}
      />
      <HrAssetAssignDialog
        open={!!assignAssetRow}
        onOpenChange={(open) => !open && setAssignAssetRow(null)}
        asset={assignAssetRow}
        employees={employees}
      />

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(visibleColumnIds, (id) =>
              layout.getWidth(id as HrAssetsBrowseColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("assetNumber") ? (
                <AppTableHead onResizeStart={resize("assetNumber")}>
                  <AppTableColumnHeader
                    title={t("dashboard.personnel.hrCore.assets.table.invNo")}
                    sortActive={activeBrowseQuery.sort === "asset_number"}
                    sortOrder={activeBrowseQuery.order}
                    onSortAsc={() => navigate({ sort: "asset_number", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "asset_number", order: "desc" })}
                    onClearSort={() => navigate({ sort: ASSETS_BROWSE_DEFAULT_QUERY.sort, order: "asc" })}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("category") ? (
                <AppTableHead onResizeStart={resize("category")}>
                  <AppTableColumnHeader
                    title={t("dashboard.personnel.hrCore.assets.table.category")}
                    sortable={false}
                    filterValue={activeBrowseQuery.categoryId}
                    filterOptions={categoryFilterOptions}
                    onFilterChange={(v) => navigate({ categoryId: v })}
                    filterActive={Boolean(activeBrowseQuery.categoryId)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("name") ? (
                <AppTableHead onResizeStart={resize("name")}>
                  <AppTableColumnHeader
                    title={t("dashboard.personnel.hrCore.assets.table.name")}
                    sortActive={activeBrowseQuery.sort === "name"}
                    sortOrder={activeBrowseQuery.order}
                    onSortAsc={() => navigate({ sort: "name", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "name", order: "desc" })}
                    onClearSort={() => navigate({ sort: ASSETS_BROWSE_DEFAULT_QUERY.sort, order: "asc" })}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("serialNumber") ? (
                <AppTableHead onResizeStart={resize("serialNumber")}>
                  <AppTableColumnHeader
                    title={t("dashboard.personnel.hrCore.assets.table.serialNumber")}
                    sortable={false}
                    filterActive={Boolean(serialFilter.trim())}
                    filterPanel={
                      <TableColumnTextFilter
                        value={serialFilter}
                        onChange={setSerialFilter}
                        placeholder={t("dashboard.personnel.hrCore.assets.form.serialNumberPlaceholder")}
                      />
                    }
                    menuContentClassName="min-w-48"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableHead onResizeStart={resize("status")}>
                  <AppTableColumnHeader
                    title={t("dashboard.personnel.hrCore.assets.table.status")}
                    sortable={false}
                    filterValue={activeBrowseQuery.status}
                    filterOptions={statusFilterOptions}
                    onFilterChange={(v) => navigate({ status: v })}
                    filterActive={Boolean(activeBrowseQuery.status)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("assignedTo") ? (
                <AppTableHead onResizeStart={resize("assignedTo")}>
                  <AppTableColumnHeader
                    title={t("hrAssets.colAssignedTo")}
                    sortable={false}
                    filterValue={assignedToFilter}
                    filterOptions={assignedToFilterOptions}
                    onFilterChange={setAssignedToFilter}
                    filterActive={Boolean(assignedToFilter)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("purchaseDate") ? (
                <AppTableHead onResizeStart={resize("purchaseDate")}>
                  <AppTableColumnHeader
                    title={t("dashboard.personnel.hrCore.assets.form.purchaseDate")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("warrantyUntil") ? (
                <AppTableHead onResizeStart={resize("warrantyUntil")}>
                  <AppTableColumnHeader
                    title={t("dashboard.personnel.hrCore.assets.form.warrantyUntil")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("purchasePrice") ? (
                <AppTableHead onResizeStart={resize("purchasePrice")}>
                  <AppTableColumnHeader
                    title={t("dashboard.personnel.hrCore.assets.table.purchasePrice")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("actions") ? (
                <AppTableHead onResizeStart={resize("actions")}>
                  <AppTableColumnHeader
                    title={t("finance.planBudget.colActions")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>
                {selfServiceMode
                  ? t("selfService.noAssetsAssigned")
                  : t("dashboard.personnel.hrCore.assets.table.empty")}
              </AppTableEmptyRow>
            ) : (
              filtered.map((row) => {
                const activeAssign = activeAssignmentByAsset.get(row.id);
                const rowActions: ListTableRowAction[] = selfServiceMode
                  ? []
                  : [
                      {
                        id: "view",
                        label: t("common.details"),
                        icon: <Eye className="size-4" aria-hidden />,
                        onSelect: () => setViewAsset(row),
                      },
                      ...(canWrite
                        ? [
                            {
                              id: "edit",
                              label: t("common.edit"),
                              icon: <Pencil className="size-4" aria-hidden />,
                              onSelect: () => setEditAsset(row),
                            },
                            ...(row.status === "AVAILABLE"
                              ? [
                                  {
                                    id: "assign",
                                    label: t("dashboard.personnel.hrCore.assets.assign"),
                                    icon: <HandHelping className="size-4" aria-hidden />,
                                    onSelect: () => setAssignAssetRow(row),
                                  },
                                ]
                              : []),
                            {
                              id: "delete",
                              label: t("common.delete"),
                              icon: <Trash2 className="size-4" aria-hidden />,
                              onSelect: () => void handleDelete(row.id),
                              variant: "destructive" as const,
                              separatorBefore: true,
                            },
                          ]
                        : []),
                    ];

                return (
                  <AppTableContextRow key={row.id} contextMenuActions={rowActions}>
                    {layout.isColumnVisible("assetNumber") ? (
                      <AppTableCell className="font-mono text-xs">{row.asset_number}</AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("category") ? (
                      <AppTableCell>{assetCategoryLabel(row)}</AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("name") ? (
                      <AppTableCell className={listTableNameCellCol()}>{row.name}</AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("serialNumber") ? (
                      <AppTableCell className="font-mono text-xs">{row.serial_number || "—"}</AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("status") ? (
                      <AppTableCell>
                        <Badge variant={entityStatusBadgeVariant(row.status)}>
                          {statusLabel(t, row.status)}
                        </Badge>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("assignedTo") ? (
                      <AppTableCell>
                        {activeAssign ? assignmentEmployeeName(activeAssign) : "—"}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("purchaseDate") ? (
                      <AppTableCell>
                        {row.purchase_date ? fmt.date(row.purchase_date) : "—"}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("warrantyUntil") ? (
                      <AppTableCell>
                        {row.warranty_until ? fmt.date(row.warranty_until) : "—"}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("purchasePrice") ? (
                      <AppTableCell className="text-right tabular-nums">
                        {row.purchase_price != null
                          ? fmt.currency(Math.round(row.purchase_price * 100), displayCurrencyCode)
                          : "—"}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("actions") && !selfServiceMode ? (
                      <AppTableCell>
                        <div className="flex items-center gap-1">
                          <Button type="button" variant="ghost" size="icon-sm" onClick={() => setViewAsset(row)}>
                            <Eye className="size-4" />
                          </Button>
                          {canWrite && (
                            <>
                              <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditAsset(row)}>
                                <Pencil className="size-4" />
                              </Button>
                              {row.status === "AVAILABLE" && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => setAssignAssetRow(row)}
                                >
                                  <HandHelping className="size-4" />
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => void handleDelete(row.id)}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </>
                          )}
                        </div>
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
        {filtered.length} / {scopedAssets.length}
      </p>
    </ListBrowsePageFrame>
  );
}
