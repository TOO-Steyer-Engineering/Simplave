"use client";

/**
 * Die Zusammenfassung der eigenen Freigaben: wer sieht welche Datei.
 */

import { FileIcon, FolderClosed } from "lucide-react";
import type { PointerEvent as ReactPointerEvent } from "react";

import {
  AppTable,
  AppTableCell,
  AppTableContextRow,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useI18n } from "@/i18n/I18nProvider";
import type { FilesOutgoingShare } from "@/lib/files/outgoing-space";
import { sharePersonLabel } from "@/lib/files/share-recipients";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
  APP_TABLE_SHELL_INSET_CLASS,
  listTableCellCol,
  listTableNameCellCol,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

const COL_WIDTHS = {
  name: 260,
  space: 140,
  with: 260,
  actions: 120,
} as const;

const COL_MIN_WIDTHS = {
  name: 160,
  space: 100,
  with: 140,
  actions: 90,
} as const;

type ColId = keyof typeof COL_WIDTHS;

function roleLabel(
  t: (key: string) => string,
  role: FilesOutgoingShare["recipients"][number]["role"],
): string {
  if (role === "viewer") return t("files.share.roleViewer");
  if (role === "editor") return t("files.share.roleEditor");
  return "—";
}

export function FilesSharesTable({
  shares,
  canShare,
  emptyMessage,
  onOpen,
  onShare,
}: {
  shares: FilesOutgoingShare[];
  canShare: boolean;
  emptyMessage: string;
  onOpen: (share: FilesOutgoingShare) => void;
  onShare: (share: FilesOutgoingShare) => void;
}) {
  const { t } = useI18n();
  const layout = useListBrowseTableResize("easy-erp:files-shares", COL_WIDTHS, COL_MIN_WIDTHS);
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
          <AppTableHead onResizeStart={resize("name")}>
            <AppTableColumnHeader title={t("common.name")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("space")}>
            <AppTableColumnHeader title={t("files.sharesList.space")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("with")}>
            <AppTableColumnHeader title={t("files.sharesList.with")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("common.actions")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {shares.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
        ) : (
          shares.map((share) => {
            const rowActions: ListTableRowAction[] = [
              {
                id: "open",
                label: t("files.sharesList.open"),
                onSelect: () => onOpen(share),
              },
              ...(canShare
                ? [
                    {
                      id: "share",
                      label: t("files.actions.share"),
                      onSelect: () => onShare(share),
                    },
                  ]
                : []),
            ];
            return (
            <AppTableContextRow
              key={`${share.driveId}:${share.path}`}
              contextMenuActions={rowActions}
            >
              <AppTableCell className={listTableNameCellCol()}>
                <button
                  type="button"
                  className={cn(LIST_TABLE_PRIMARY_LINK_CLASS, "flex min-w-0 items-center gap-2")}
                  onClick={() => onOpen(share)}
                >
                  {share.isFolder ? (
                    <FolderClosed className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  ) : (
                    <FileIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                  <span className="truncate">{share.name}</span>
                </button>
              </AppTableCell>
              <AppTableCell className={listTableCellCol("", "muted")}>
                {t(`files.spaces.${share.spaceKind}`)}
              </AppTableCell>
              <AppTableCell className={listTableCellCol("", "muted")}>
                {share.recipients
                  .map((recipient) => {
                    const person = sharePersonLabel(
                      recipient.displayName,
                      t("files.share.unknownPerson"),
                    );
                    return `${person} (${roleLabel(t, recipient.role)})`;
                  })
                  .join(", ")}
              </AppTableCell>
              <AppTableCell data-mobile-browse-actions="">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <button type="button" className="ui-link" onClick={() => onOpen(share)}>
                    {t("files.sharesList.open")}
                  </button>
                  {canShare ? (
                    <button type="button" className="ui-link" onClick={() => onShare(share)}>
                      {t("files.actions.share")}
                    </button>
                  ) : null}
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
