"use client";

/**
 * Der Inhalt eines Ordners als Listen-Tabelle.
 *
 * Zwei Dinge unterscheiden sie von den uebrigen Listen der Anwendung, und beide
 * folgen aus der Spec:
 *
 * - **Ein Ordner ist ein Knopf, eine Datei auch.** Ordnerklick steigt ab,
 *   Dateiklick oeffnet die Vorschau. Herunterladen bleibt ein eigener Verweis
 *   in den Aktionen -- Office-Dateien oeffnen sich in dieser Stufe nicht im
 *   Office-Modul.
 * - **Was schreibt, erscheint nur mit `files.write`, und Teilen nur mit
 *   `files.share`.** Die beiden Rechte sind getrennt und schliessen einander
 *   nicht ein: Schreiben aendert Inhalt, Freigeben aendert, wer den Inhalt
 *   ueberhaupt sieht. Verbergen allein genuegt dabei nicht: die Routen weisen
 *   dieselbe Person noch einmal ab. Beides gilt, keines ersetzt das andere.
 *
 * Die Adresse zum Herunterladen baut diese Tabelle nicht selbst -- sie bekommt
 * sie als `downloadHref`. Der Vertrag mit `/api/files/*` hat eine Stelle, und
 * die ist `FilesClient`.
 */

import { EllipsisVertical, FileIcon, FolderClosed, Users } from "lucide-react";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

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
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useI18n } from "@/i18n/I18nProvider";
import type { FilesCreateOfficeKind } from "@/lib/files/create-office-in-folder";
import {
  FILES_DROP_TARGET_HIGHLIGHT_CLASS,
  FILES_ENTRY_DRAG_MIME,
  isAcceptedFilesDropTarget,
  isInvalidInternalMove,
  parseFilesEntryDrag,
  serializeFilesEntryDrag,
} from "@/lib/files/files-entry-drag";
import type { FilesEntry } from "@/lib/files/ocis-webdav";
import { triggerNativeFileDownload } from "@/lib/files/open-named-file";
import { formatBytes } from "@/lib/backup/format-bytes";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { visibleContextMenuActions } from "@/lib/ui/app-context-menu-actions";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import {
  LIST_TABLE_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
  APP_TABLE_SHELL_INSET_CLASS,
  listTableCellCol,
  listTableNameCellCol,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

const COL_WIDTHS = {
  name: 320,
  size: 110,
  modified: 170,
  actions: 72,
} as const;

const COL_MIN_WIDTHS = {
  name: 180,
  size: 88,
  modified: 128,
  actions: 56,
} as const;

type ColId = keyof typeof COL_WIDTHS;

const nameLinkClass = cn(LIST_TABLE_PRIMARY_LINK_CLASS, "flex min-w-0 items-center gap-2");

function FilesEntryName({
  entry,
  canShare,
  loadShareHint,
  onClick,
}: {
  entry: FilesEntry;
  canShare: boolean;
  loadShareHint?: (entry: FilesEntry) => Promise<string>;
  onClick: () => void;
  "data-mobile-browse-badge"?: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !entry.shared || !canShare || !loadShareHint) return;
    let cancelled = false;
    void loadShareHint(entry).then((text) => {
      if (!cancelled) setHint(text);
    });
    return () => {
      cancelled = true;
    };
  }, [canShare, entry, loadShareHint, open]);

  const showHint = Boolean(entry.shared && canShare && loadShareHint);

  const prefetchHint = () => {
    if (!showHint || !loadShareHint) return;
    void loadShareHint(entry).then(setHint);
  };

  const icon = entry.isFolder ? (
    <FolderClosed className="size-4 shrink-0 text-muted-foreground" aria-hidden />
  ) : (
    <FileIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
  );

  const label = (
    <>
      {icon}
      <span className="truncate">{entry.name}</span>
      {entry.shared ? <Users className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /> : null}
    </>
  );

  if (!showHint) {
    return (
      <button
        type="button"
        className={nameLinkClass}
        data-mobile-browse-title={entry.name}
        onClick={onClick}
      >
        {label}
      </button>
    );
  }

  return (
    <Tooltip onOpenChange={setOpen}>
      <TooltipTrigger
        render={
          <button
            type="button"
            className={nameLinkClass}
            data-mobile-browse-title={entry.name}
            title={hint ?? undefined}
            onPointerEnter={prefetchHint}
            onClick={onClick}
          />
        }
      >
        {label}
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs whitespace-normal">
        {hint ?? t("files.shareHint.loading")}
      </TooltipContent>
    </Tooltip>
  );
}

function createOfficeMenuActions(
  t: (key: string) => string,
  onCreateOffice: (kind: FilesCreateOfficeKind) => void,
): ListTableRowAction {
  return {
    id: "create-office",
    label: t("files.actions.create"),
    children: [
      {
        id: "create-word",
        label: t("files.actions.createDocument"),
        onSelect: () => onCreateOffice("word"),
      },
      {
        id: "create-sheet",
        label: t("files.actions.createSpreadsheet"),
        onSelect: () => onCreateOffice("sheet"),
      },
      {
        id: "create-slides",
        label: t("files.actions.createPresentation"),
        onSelect: () => onCreateOffice("slides"),
      },
      {
        id: "create-markdown",
        label: t("files.actions.createMarkdown"),
        onSelect: () => onCreateOffice("markdown"),
      },
    ],
  };
}

function createFolderFieldActions(
  t: (key: string) => string,
  options: {
    onUpload?: () => void;
    onNewFolder?: () => void;
    onCreateOffice?: (kind: FilesCreateOfficeKind) => void;
  },
): ListTableRowAction[] {
  const actions: ListTableRowAction[] = [];
  if (options.onUpload) {
    actions.push({
      id: "upload",
      label: t("files.actions.upload"),
      onSelect: options.onUpload,
    });
  }
  if (options.onNewFolder) {
    actions.push({
      id: "new-folder",
      label: t("files.actions.newFolder"),
      onSelect: options.onNewFolder,
    });
  }
  if (options.onCreateOffice) {
    actions.push(createOfficeMenuActions(t, options.onCreateOffice));
  }
  return actions;
}

function FilesTableDropdownActionItems({ actions }: { actions: ListTableRowAction[] }) {
  const visible = visibleContextMenuActions(actions);

  return (
    <>
      {visible.map((action, index) => {
        const subActions = visibleContextMenuActions(action.children);
        const separator =
          action.separatorBefore && index > 0 ? <DropdownMenuSeparator key={`${action.id}-sep`} /> : null;

        if (subActions.length > 0) {
          return (
            <Fragment key={action.id}>
              {separator}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger disabled={action.disabled}>{action.label}</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <FilesTableDropdownActionItems actions={subActions} />
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </Fragment>
          );
        }

        return (
          <Fragment key={action.id}>
            {separator}
            <DropdownMenuItem
              variant={action.variant}
              disabled={action.disabled}
              onClick={() => action.onSelect?.()}
            >
              {action.label}
            </DropdownMenuItem>
          </Fragment>
        );
      })}
    </>
  );
}

function hasOsFiles(event: DragEvent): boolean {
  const types = event.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes("Files");
}

function filesFromDrop(event: DragEvent): File[] {
  const transfer = event.dataTransfer;
  if (!transfer) return [];
  const fromList = transfer.files ? Array.from(transfer.files) : [];
  const fromItems =
    transfer.items && fromList.length === 0
      ? Array.from(transfer.items)
          .filter((item) => item.kind === "file")
          .map((item) => item.getAsFile())
          .filter((file): file is File => file !== null)
      : [];
  return [...fromList, ...fromItems].filter((file) => {
    const relative = file.webkitRelativePath;
    return !relative || relative === file.name;
  });
}

/** „Für Externe ausblenden / freigeben" – nur unter `Projekte/` im Unternehmens-Space. */
export type FilesExternalToggle = {
  visibilityOf: (entry: FilesEntry) => "shown" | "hidden" | null;
  onToggle: (entry: FilesEntry) => void;
};

function createEntryRowActions(
  t: (key: string) => string,
  entry: FilesEntry,
  options: {
    canWrite: boolean;
    canShare: boolean;
    downloadHref: (entry: FilesEntry) => string;
    onRename: (entry: FilesEntry) => void;
    onDelete: (entry: FilesEntry) => void;
    onShare: (entry: FilesEntry) => void;
    onCreateOffice?: (kind: FilesCreateOfficeKind, folder: FilesEntry | null) => void;
    externalToggle?: FilesExternalToggle;
  },
): ListTableRowAction[] {
  const actions: ListTableRowAction[] = [];

  if (!entry.isFolder) {
    actions.push({
      id: "download",
      label: t("files.actions.download"),
      onSelect: () => triggerNativeFileDownload(options.downloadHref(entry)),
    });
  }

  if (options.canWrite && options.onCreateOffice) {
    actions.push(
      createOfficeMenuActions(t, (kind) =>
        options.onCreateOffice!(kind, entry.isFolder ? entry : null),
      ),
    );
  }

  if (options.canWrite) {
    actions.push({
      id: "rename",
      label: t("files.actions.rename"),
      onSelect: () => options.onRename(entry),
    });
  }

  const externalVisibility = options.canWrite ? options.externalToggle?.visibilityOf(entry) ?? null : null;
  if (externalVisibility !== null && options.externalToggle) {
    const toggle = options.externalToggle;
    actions.push({
      id: "toggle-external",
      label:
        externalVisibility === "shown"
          ? t("files.actions.hideFromExternals")
          : t("files.actions.showToExternals"),
      onSelect: () => toggle.onToggle(entry),
    });
  }

  if (options.canShare) {
    actions.push({
      id: "share",
      label: t("files.actions.share"),
      onSelect: () => options.onShare(entry),
    });
  }

  if (options.canWrite) {
    actions.push({
      id: "delete",
      label: t("files.actions.delete"),
      variant: "destructive",
      separatorBefore: true,
      onSelect: () => options.onDelete(entry),
    });
  }

  return actions;
}

function shouldCancelRowDrag(event: DragEvent): boolean {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest("[data-files-row-menu], button, a"));
}

export function FilesTable({
  entries,
  canWrite,
  canShare,
  enableContextMenu = true,
  emptyMessage,
  downloadHref,
  loadShareHint,
  onOpenFolder,
  onOpenFile,
  onRename,
  onDelete,
  onShare,
  onCreateOffice,
  onUpload,
  onNewFolder,
  onMove,
  onDropOsFiles,
  externalToggle,
}: {
  entries: FilesEntry[];
  canWrite: boolean;
  canShare: boolean;
  /** Rechtsklick-Menü; false z. B. in Vorgänge→Dateien (Inline-Aktionen bleiben). */
  enableContextMenu?: boolean;
  /** „Ordner ist leer" im Normalfall, „lädt…" waehrend des Ladens. */
  emptyMessage: string;
  downloadHref: (entry: FilesEntry) => string;
  /** Nur mit `files.share`: sonst bleibt der Hinweis weg, die Route wiese ab. */
  loadShareHint?: (entry: FilesEntry) => Promise<string>;
  onOpenFolder: (entry: FilesEntry) => void;
  onOpenFile: (entry: FilesEntry) => void;
  onRename: (entry: FilesEntry) => void;
  onDelete: (entry: FilesEntry) => void;
  /** Dateien **und** Ordner: oCIS gibt beides frei. */
  onShare: (entry: FilesEntry) => void;
  /**
   * Leere Office-/Markdown-Datei anlegen.
   * `folder === null`: im offenen Ordner; sonst im angeklickten Unterordner.
   */
  onCreateOffice?: (kind: FilesCreateOfficeKind, folder: FilesEntry | null) => void;
  onUpload?: () => void;
  onNewFolder?: () => void;
  onMove?: (entry: FilesEntry, targetFolder: string) => void;
  onDropOsFiles?: (files: File[], targetFolder: string) => void;
  externalToggle?: FilesExternalToggle;
}) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const [dropHighlightPath, setDropHighlightPath] = useState<string | null>(null);
  const dropDepthRef = useRef(0);
  const dropTargetRef = useRef<string | null>(null);

  const clearDropHighlight = () => {
    dropDepthRef.current = 0;
    dropTargetRef.current = null;
    setDropHighlightPath(null);
  };

  const layout = useListBrowseTableResize("easy-erp:files-explorer", COL_WIDTHS, COL_MIN_WIDTHS);
  const resize = (id: ColId) => (event: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, event);

  const fieldActions: ListTableRowAction[] =
    canWrite && enableContextMenu
      ? createFolderFieldActions(t, {
          onUpload,
          onNewFolder,
          onCreateOffice: onCreateOffice
            ? (kind) => onCreateOffice(kind, null)
            : undefined,
        })
      : [];

  return (
    <TooltipProvider delay={0}>
      <AppContextMenuSurface
        actions={fieldActions}
        render={<div className="flex min-h-0 min-w-0 flex-1 flex-col" />}
      >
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
            <AppTableHead onResizeStart={resize("size")}>
              <AppTableColumnHeader title={t("files.columns.size")} sortable={false} />
            </AppTableHead>
            <AppTableHead onResizeStart={resize("modified")}>
              <AppTableColumnHeader title={t("files.columns.modified")} sortable={false} />
            </AppTableHead>
            <AppTableHead onResizeStart={resize("actions")}>
              <AppTableColumnHeader title={t("common.actions")} sortable={false} />
            </AppTableHead>
          </TableRow>
        </AppTableHeader>
        <TableBody>
          {entries.length === 0 ? (
            fieldActions.length > 0 ? (
              <AppTableContextRow contextMenuActions={fieldActions}>
                <AppTableCell colSpan={layout.colSpan} className="h-24 text-center text-muted-foreground">
                  {emptyMessage}
                </AppTableCell>
              </AppTableContextRow>
            ) : (
              <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
            )
          ) : (
            entries.map((entry) => {
              const rowActions = createEntryRowActions(t, entry, {
                canWrite,
                canShare,
                downloadHref,
                onRename,
                onDelete,
                onShare,
                onCreateOffice,
                externalToggle,
              });
              const contextMenuActions = enableContextMenu ? rowActions : [];

              const handleDragStart = (event: DragEvent) => {
                if (!canWrite || shouldCancelRowDrag(event)) {
                  event.preventDefault();
                  return;
                }
                event.dataTransfer.setData(
                  FILES_ENTRY_DRAG_MIME,
                  serializeFilesEntryDrag({ path: entry.path, isFolder: entry.isFolder }),
                );
                event.dataTransfer.effectAllowed = "move";
              };

              const handleFolderDragEnter = (event: DragEvent) => {
                if (!canWrite || !entry.isFolder || !isAcceptedFilesDropTarget(event, entry.path)) {
                  return;
                }
                event.preventDefault();
                event.stopPropagation();
                if (dropTargetRef.current !== entry.path) {
                  dropDepthRef.current = 0;
                  dropTargetRef.current = entry.path;
                }
                dropDepthRef.current += 1;
                setDropHighlightPath(entry.path);
              };

              const handleFolderDragLeave = (event: DragEvent) => {
                if (dropTargetRef.current !== entry.path) return;
                event.preventDefault();
                event.stopPropagation();
                dropDepthRef.current -= 1;
                if (dropDepthRef.current <= 0) clearDropHighlight();
              };

              const handleFolderDragOver = (event: DragEvent) => {
                if (!canWrite || !entry.isFolder || !isAcceptedFilesDropTarget(event, entry.path)) {
                  return;
                }
                event.preventDefault();
                event.stopPropagation();
              };

              const handleFolderDrop = (event: DragEvent) => {
                event.preventDefault();
                event.stopPropagation();
                clearDropHighlight();

                if (hasOsFiles(event)) {
                  const files = filesFromDrop(event);
                  if (files.length > 0) onDropOsFiles?.(files, entry.path);
                  return;
                }

                const payload = parseFilesEntryDrag(event.dataTransfer.getData(FILES_ENTRY_DRAG_MIME));
                if (!payload || isInvalidInternalMove(payload.path, entry.path)) return;

                const sourceEntry =
                  entries.find((candidate) => candidate.path === payload.path) ??
                  ({
                    ...payload,
                    name: payload.path.split("/").pop() ?? payload.path,
                    sizeBytes: 0,
                    modifiedAt: "",
                    itemId: "",
                    shared: false,
                  } satisfies FilesEntry);

                onMove?.(sourceEntry, entry.path);
              };

              return (
                <AppTableContextRow
                  key={entry.path}
                  contextMenuActions={contextMenuActions}
                  className={cn(
                    entry.isFolder &&
                      dropHighlightPath === entry.path &&
                      FILES_DROP_TARGET_HIGHLIGHT_CLASS,
                  )}
                  data-files-drop-target={
                    entry.isFolder && dropHighlightPath === entry.path ? "true" : undefined
                  }
                  draggable={canWrite}
                  onDragStart={handleDragStart}
                  onDragEnter={entry.isFolder ? handleFolderDragEnter : undefined}
                  onDragLeave={entry.isFolder ? handleFolderDragLeave : undefined}
                  onDragOver={entry.isFolder ? handleFolderDragOver : undefined}
                  onDrop={entry.isFolder ? handleFolderDrop : undefined}
                >
                  <AppTableCell className={listTableNameCellCol()}>
                    <FilesEntryName
                      entry={entry}
                      canShare={canShare}
                      loadShareHint={loadShareHint}
                      onClick={() =>
                        entry.isFolder ? onOpenFolder(entry) : onOpenFile(entry)
                      }
                      {...(entry.shared
                        ? { "data-mobile-browse-badge": t("files.shareHint.badge") }
                        : {})}
                    />
                  </AppTableCell>
                  <AppTableCell className={listTableCellCol("", "muted")}>
                    {entry.isFolder
                      ? t("files.folderItemCount", { count: String(entry.childCount ?? 0) })
                      : formatBytes(entry.sizeBytes)}
                  </AppTableCell>
                  <AppTableCell className={listTableCellCol("", "muted")}>
                    {fmt.dateTime(entry.modifiedAt)}
                  </AppTableCell>
                  <AppTableCell data-mobile-browse-actions="">
                    <div data-files-row-menu className="flex justify-end">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              aria-label={t("files.actions.more")}
                            />
                          }
                        >
                          <EllipsisVertical className="size-4" aria-hidden />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <FilesTableDropdownActionItems actions={rowActions} />
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </AppTableCell>
                </AppTableContextRow>
              );
            })
          )}
        </TableBody>
      </AppTable>
      </AppContextMenuSurface>
    </TooltipProvider>
  );
}
