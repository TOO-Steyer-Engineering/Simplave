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
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import { buildSequencePreview } from "@/lib/sequences/preview";
import { SEQUENCE_LIST_TABLE_CLASS } from "@/lib/sequences/sequences-ui-patterns";
import type { SequenceFormInitial } from "@/lib/sequences/sequence-form-types";
import { shortSequenceId } from "@/lib/sequences/sequence-form-types";
import { listTableCellCol, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";

export type SequenceBrowseColumnId =
  | "id"
  | "name"
  | "type"
  | "prefix"
  | "infix"
  | "padding"
  | "reset"
  | "next"
  | "preview"
  | "status"
  | "actions";

export type SequencesHeaderControls = {
  idSortActive: boolean;
  idSortOrder: "asc" | "desc";
  onSortAsc: () => void;
  onSortDesc: () => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
};

type SequenceListRow = {
  id: string;
  type: string;
  name: string;
  description: string | null;
  format_prefix: string | null;
  format_infix: string | null;
  padding: number;
  reset_policy: string;
  next_value: number;
  year: number | null;
  is_active: boolean;
};

type Props = {
  sequences: SequenceListRow[];
  sequenceViewById: Record<string, SequenceFormInitial>;
  emptyMessage: string;
  onOpenView: (view: SequenceFormInitial) => void;
  headerControls?: SequencesHeaderControls;
  layout: ListBrowseTableLayout<SequenceBrowseColumnId>;
};

export function SequencesBrowseTable({
  sequences,
  sequenceViewById,
  emptyMessage,
  onOpenView,
  headerControls,
  layout,
}: Props) {
  const t = useT();

  const typeLabel = (type: string) => {
    const lbl = t(`sequencesTypes.${type}`);
    return lbl === `sequencesTypes.${type}` ? type : lbl;
  };

  const resize = (id: SequenceBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  return (
    <AppTable className={SEQUENCE_LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as SequenceBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          {layout.isColumnVisible("id") ? (
            <AppTableHead onResizeStart={resize("id")}>
              {headerControls ? (
                <AppTableColumnHeader
                  title={t("common.id")}
                  sortActive={headerControls.idSortActive}
                  sortOrder={headerControls.idSortOrder}
                  onSortAsc={headerControls.onSortAsc}
                  onSortDesc={headerControls.onSortDesc}
                />
              ) : (
                t("common.id")
              )}
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("name")}>{t("financeSequences.listCol.label")}</AppTableHead>
          {layout.isColumnVisible("type") ? (
            <AppTableHead onResizeStart={resize("type")}>{t("common.type")}</AppTableHead>
          ) : null}
          {layout.isColumnVisible("prefix") ? (
            <AppTableHead onResizeStart={resize("prefix")}>{t("financeSequences.prefix")}</AppTableHead>
          ) : null}
          {layout.isColumnVisible("infix") ? (
            <AppTableHead onResizeStart={resize("infix")}>
              {t("financeSequences.listCol.separator")}
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("padding") ? (
            <AppTableHead onResizeStart={resize("padding")}>
              {t("financeSequences.listCol.padding")}
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("reset") ? (
            <AppTableHead onResizeStart={resize("reset")}>
              {t("financeSequences.listCol.resetPolicy")}
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("next") ? (
            <AppTableHead onResizeStart={resize("next")}>
              {t("financeSequences.listCol.nextValue")}
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("preview") ? (
            <AppTableHead onResizeStart={resize("preview")}>{t("financeSequences.preview")}</AppTableHead>
          ) : null}
          {layout.isColumnVisible("status") ? (
            <AppTableHead onResizeStart={resize("status")}>
              {headerControls ? (
                <AppTableColumnHeader
                  title={t("common.status")}
                  sortable={false}
                  filterValue={headerControls.statusFilter}
                  filterActive={Boolean(headerControls.statusFilter)}
                  filterOptions={[
                    { value: "", label: t("projects.list.statusAll") },
                    { value: "active", label: t("common.active") },
                    { value: "inactive", label: t("common.inactive") },
                  ]}
                  onFilterChange={headerControls.onStatusFilterChange}
                />
              ) : (
                t("common.status")
              )}
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("actions")}>{t("common.actions")}</AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {sequences.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          sequences.map((seq) => {
            const view = sequenceViewById[seq.id];
            const preview = buildSequencePreview({
              format_prefix: seq.format_prefix,
              format_infix: seq.format_infix,
              padding: seq.padding,
              next_value: seq.next_value,
              year: seq.year,
            });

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
                id: "open",
                label: t("projects.list.open"),
                onSelect: () => {
                  if (view) onOpenView(view);
                },
                hidden: !view,
                separatorBefore: true,
              },
            ];

            return (
              <AppTableContextRow key={seq.id} contextMenuActions={rowActions}>
                {layout.isColumnVisible("id") ? (
                  <AppTableCell className={listTableCellCol("", "mono")}>
                    {shortSequenceId(seq.id)}
                  </AppTableCell>
                ) : null}
                <AppTableCell className={listTableNameCellCol()}>
                  <div className="min-w-0">
                    <ListTablePrimaryLink
                      label={seq.name}
                      onClick={() => {
                        if (view) onOpenView(view);
                      }}
                    />
                    {seq.description ? (
                      <div className="truncate text-xs text-muted-foreground" title={seq.description}>
                        {seq.description}
                      </div>
                    ) : null}
                  </div>
                </AppTableCell>
                {layout.isColumnVisible("type") ? (
                  <AppTableCell className={listTableCellCol("", "default")}>
                    <Badge variant="secondary" className="max-w-full truncate text-[0.65rem]">
                      {typeLabel(seq.type)}
                    </Badge>
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("prefix") ? (
                  <AppTableCell className={listTableCellCol("", "mono")}>
                    {seq.format_prefix || "—"}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("infix") ? (
                  <AppTableCell className={listTableCellCol("", "mono")}>
                    {seq.format_infix || "—"}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("padding") ? (
                  <AppTableCell className={listTableCellCol("", "default")}>
                    <span className="tabular-nums">{seq.padding}</span>
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("reset") ? (
                  <AppTableCell className={listTableCellCol("", "muted")}>
                    {seq.reset_policy === "yearly"
                      ? `${t("financeSequences.resetYearly")}${seq.year ? ` (${seq.year})` : ""}`
                      : t("financeSequences.resetNever")}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("next") ? (
                  <AppTableCell className={listTableCellCol("", "mono")}>
                    <span className="tabular-nums">{seq.next_value}</span>
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("preview") ? (
                  <AppTableCell className={listTableCellCol("", "mono")} title={preview}>
                    <span className="truncate">{preview}</span>
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("status") ? (
                  <AppTableCell className={listTableCellCol("", "default")}>
                    <Badge
                      variant={entityStatusBadgeVariant(seq.is_active ? "active" : "blocked")}
                      className="max-w-full truncate text-[0.65rem]"
                    >
                      {seq.is_active ? t("common.active") : t("common.inactive")}
                    </Badge>
                  </AppTableCell>
                ) : null}
                <AppTableCell>
                  <button
                    type="button"
                    className={buttonClasses({ variant: "outline", size: "xs" })}
                    onClick={() => {
                      if (view) onOpenView(view);
                    }}
                  >
                    {t("projects.list.open")}
                  </button>
                </AppTableCell>
              </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}
