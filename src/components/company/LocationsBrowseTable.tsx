"use client";

import Link from "next/link";
import { Building2, Pencil } from "lucide-react";
import type { PointerEvent as ReactPointerEvent } from "react";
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
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useT } from "@/i18n/useT";
import { listBrowseTableColGroup, type ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableCellCol, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { Routes } from "@/lib/routes";
import type { LegalEntity, LocationRow } from "@/app/(main)/company/locations/LocationsListClient";

export type LocationBrowseColumnId = "type" | "name" | "legalEntity" | "city" | "hq" | "actions";

const LOCATION_TYPE_VALUES = ["branch", "office", "warehouse", "project_site", "other"] as const;

function locationTypeLabel(t: (key: string) => string, type: string | null): string {
  switch (type ?? "") {
    case "hq":
      return t("company.locationType.hq");
    case "branch":
      return t("company.locationType.branch");
    case "office":
      return t("company.locationType.office");
    case "warehouse":
      return t("company.locationType.warehouse");
    case "project_site":
      return t("company.locationType.projectSite");
    case "other":
      return t("company.locationType.other");
    default:
      return t("company.locationType.other");
  }
}

type Props = {
  locations: LocationRow[];
  legalEntities: LegalEntity[];
  emptyMessage: string;
  layout: ListBrowseTableLayout<LocationBrowseColumnId>;
  typeFilter: string;
  typeFilterOptions: { value: string; label: string }[];
  onTypeFilterChange: (value: string) => void;
  onEdit: (location: LocationRow) => void;
};

export function LocationsBrowseTable({
  locations,
  legalEntities,
  emptyMessage,
  layout,
  typeFilter,
  typeFilterOptions,
  onTypeFilterChange,
  onEdit,
}: Props) {
  const t = useT();

  const resize = (id: LocationBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  function legalEntityDisplayName(legalEntityId: string | null): string {
    if (!legalEntityId) return t("company.addressesAndLocations.table.legalEntityUnassigned");
    return (
      legalEntities.find((e) => e.id === legalEntityId)?.name ??
      t("company.addressesAndLocations.table.legalEntityUnassigned")
    );
  }

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as LocationBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          {layout.isColumnVisible("type") ? (
            <AppTableHead onResizeStart={resize("type")}>
              <AppTableColumnHeader
                title={t("company.addressesAndLocations.table.type")}
                sortable={false}
                filterValue={typeFilter}
                filterOptions={typeFilterOptions}
                onFilterChange={onTypeFilterChange}
                filterActive={Boolean(typeFilter)}
              />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("name")}>
            <AppTableColumnHeader title={t("company.addressesAndLocations.table.name")} sortable={false} />
          </AppTableHead>
          {layout.isColumnVisible("legalEntity") ? (
            <AppTableHead onResizeStart={resize("legalEntity")}>
              <AppTableColumnHeader
                title={t("company.addressesAndLocations.table.legalEntity")}
                sortable={false}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("city") ? (
            <AppTableHead onResizeStart={resize("city")}>
              <AppTableColumnHeader title={t("company.addressesAndLocations.table.city")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("hq") ? (
            <AppTableHead onResizeStart={resize("hq")}>
              <AppTableColumnHeader title={t("company.addressesAndLocations.table.hq")} sortable={false} />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("common.actions")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {locations.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
        ) : (
          locations.map((loc) => {
            const isHq = (loc.type ?? "") === "hq";
            const hqEditLabel = t("company.addressesAndLocations.hqEditInProfileLink");
            const rowActions: ListTableRowAction[] = isHq
              ? [
                  {
                    id: "edit-hq",
                    label: hqEditLabel,
                    icon: <Building2 className="size-4" aria-hidden />,
                    onSelect: () => {
                      window.location.href = Routes.company.profile;
                    },
                  },
                ]
              : [
                  {
                    id: "edit",
                    label: t("common.edit"),
                    icon: <Pencil className="size-4" aria-hidden />,
                    onSelect: () => onEdit(loc),
                  },
                ];

            return (
              <AppTableContextRow key={loc.id} contextMenuActions={rowActions}>
                {layout.isColumnVisible("type") ? (
                  <AppTableCell className={listTableCellCol("", "default")}>
                    {locationTypeLabel(t, loc.type)}
                  </AppTableCell>
                ) : null}
                <AppTableCell className={listTableNameCellCol()}>
                  <span className="truncate font-medium">{loc.name}</span>
                </AppTableCell>
                {layout.isColumnVisible("legalEntity") ? (
                  <AppTableCell className={listTableCellCol("", "muted")}>
                    {legalEntityDisplayName(loc.legal_entity_id)}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("city") ? (
                  <AppTableCell className={listTableCellCol("", "default")}>
                    {loc.city?.trim() ? loc.city : "—"}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("hq") ? (
                  <AppTableCell className={listTableCellCol("", "default")}>
                    {isHq ? (
                      <span className="inline-block rounded bg-[var(--theme-badge-soft-bg)] px-2 py-0.5 text-xs text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-[var(--theme-badge-soft-text)]">
                        {t("company.locationType.hq")}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </AppTableCell>
                ) : null}
                <AppTableCell className="py-2">
                  <div className="flex items-center justify-end">
                    {isHq ? (
                      <Link
                        href={Routes.company.profile}
                        className={buttonClasses({ variant: "ghost", size: "icon-sm" })}
                        aria-label={hqEditLabel}
                        title={hqEditLabel}
                      >
                        <Building2 className="size-4" aria-hidden />
                      </Link>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => onEdit(loc)}
                        aria-label={t("common.edit")}
                        title={t("common.edit")}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </Button>
                    )}
                  </div>
                </AppTableCell>
              </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

export { LOCATION_TYPE_VALUES, locationTypeLabel };
