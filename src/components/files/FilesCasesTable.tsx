"use client";

/**
 * Die Fallliste: Typ, Nummer, Titel, Oeffnen -- analog Meine Freigaben.
 */

import type { PointerEvent as ReactPointerEvent } from "react";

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
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useI18n } from "@/i18n/I18nProvider";
import type { FilesCase } from "@/lib/files/cases-space";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
  APP_TABLE_SHELL_INSET_CLASS,
  listTableCellCol,
  listTableNameCellCol,
} from "@/lib/ui/list-table-patterns";

const COL_WIDTHS = {
  kind: 140,
  number: 160,
  title: 280,
  actions: 120,
} as const;

const COL_MIN_WIDTHS = {
  kind: 100,
  number: 110,
  title: 160,
  actions: 90,
} as const;

type ColId = keyof typeof COL_WIDTHS;

export function FilesCasesTable({
  cases,
  emptyMessage,
  onOpen,
}: {
  cases: FilesCase[];
  emptyMessage: string;
  onOpen: (item: FilesCase) => void;
}) {
  const { t } = useI18n();
  const layout = useListBrowseTableResize("easy-erp:files-cases", COL_WIDTHS, COL_MIN_WIDTHS);
  const resize = (id: ColId) => (event: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, event);

  return (
    <AppTable
      className={LIST_TABLE_CLASS}
      shellClassName={APP_TABLE_SHELL_INSET_CLASS}
      style={{ minWidth: layout.tableMinWidth }}
    >
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("kind")}>
            <AppTableColumnHeader title={t("files.cases.columns.kind")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("number")}>
            <AppTableColumnHeader title={t("files.cases.columns.number")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("title")}>
            <AppTableColumnHeader title={t("files.cases.columns.title")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("files.sharesList.open")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {cases.length === 0 ? (
          <AppTableEmptyRow colSpan={4}>{emptyMessage}</AppTableEmptyRow>
        ) : (
          cases.map((item) => (
            <TableRow key={`${item.kind}:${item.entityId}`}>
              <AppTableCell className={listTableCellCol()}>
                {t(`files.cases.kinds.${item.kind}`)}
              </AppTableCell>
              <AppTableCell className={listTableNameCellCol()}>
                <button
                  type="button"
                  className={LIST_TABLE_PRIMARY_LINK_CLASS}
                  onClick={() => onOpen(item)}
                >
                  {item.number}
                </button>
              </AppTableCell>
              <AppTableCell className={listTableCellCol()}>{item.title}</AppTableCell>
              <AppTableCell className={listTableCellCol()}>
                <button
                  type="button"
                  className={LIST_TABLE_PRIMARY_LINK_CLASS}
                  onClick={() => onOpen(item)}
                >
                  {t("files.sharesList.open")}
                </button>
              </AppTableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </AppTable>
  );
}
