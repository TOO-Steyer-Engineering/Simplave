"use client";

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
import { useT } from "@/i18n/useT";
import { FINANCE_SITES_LIST_TABLE_CLASS } from "@/lib/finance/finance-sites-ui-patterns";
import { listTableCellCol, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import type { FinanceSitesBrowseColumnId } from "@/lib/finance/use-finance-sites-list-layout";
import type { LocationOption, SiteRow } from "./FinanceSitesLocationsClient";

type Props = {
  sites: SiteRow[];
  locations: LocationOption[];
  local: Record<string, string>;
  onLocalChange: (siteId: string, locationId: string) => void;
  canConfigure: boolean;
  pending: boolean;
  onApply: (siteId: string) => void;
  emptyMessage: string;
  layout: ListBrowseTableLayout<FinanceSitesBrowseColumnId>;
};

export function FinanceSitesLocationsBrowseTable({
  sites,
  locations,
  local,
  onLocalChange,
  canConfigure,
  pending,
  onApply,
  emptyMessage,
  layout,
}: Props) {
  const t = useT();

  const resize = (id: FinanceSitesBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  return (
    <AppTable className={FINANCE_SITES_LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as FinanceSitesBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          {layout.isColumnVisible("code") ? (
            <AppTableHead onResizeStart={resize("code")}>{t("settings.financeSites.code")}</AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("name")}>{t("settings.financeSites.name")}</AppTableHead>
          {layout.isColumnVisible("location") ? (
            <AppTableHead onResizeStart={resize("location")}>
              {t("settings.financeSites.mappedLocation")}
            </AppTableHead>
          ) : null}
          {canConfigure && layout.isColumnVisible("actions") ? (
            <AppTableHead onResizeStart={resize("actions")}>{t("common.actions")}</AppTableHead>
          ) : null}
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {sites.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          sites.map((s) => {
            const mappedName = s.location_id
              ? locations.find((l) => l.id === s.location_id)?.name ?? s.location_id
              : "—";

            const rowActions: ListTableRowAction[] =
              canConfigure && layout.isColumnVisible("actions")
                ? [
                    {
                      id: "apply",
                      label: pending ? t("common.saving") : t("common.save"),
                      onSelect: () => onApply(s.id),
                      disabled: pending,
                    },
                  ]
                : [];

            return (
              <AppTableContextRow key={s.id} contextMenuActions={rowActions}>
                {layout.isColumnVisible("code") ? (
                  <AppTableCell className={listTableCellCol("", "mono")}>{s.code}</AppTableCell>
                ) : null}
                <AppTableCell className={listTableNameCellCol()}>
                  <span className="block truncate font-medium" title={s.name}>{s.name}</span>
                </AppTableCell>
                {layout.isColumnVisible("location") ? (
                  <AppTableCell className={listTableCellCol("", "default")}>
                    {canConfigure ? (
                      <select
                        className="w-full max-w-full rounded-[5px] border border-input bg-transparent px-2.5 py-2 text-sm"
                        value={local[s.id] ?? ""}
                        onChange={(e) => onLocalChange(s.id, e.target.value)}
                        disabled={pending}
                      >
                        <option value="">{t("settings.financeSites.noLocationOption")}</option>
                        {locations.map((l) => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-muted-foreground">{mappedName}</span>
                    )}
                  </AppTableCell>
                ) : null}
                {canConfigure && layout.isColumnVisible("actions") ? (
                  <AppTableCell>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => onApply(s.id)}
                      className={buttonClasses({ variant: "outline", size: "xs" })}
                    >
                      {pending ? t("common.saving") : t("common.save")}
                    </button>
                  </AppTableCell>
                ) : null}
              </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}
