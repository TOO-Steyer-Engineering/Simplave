"use client";

/**
 * Projekt-Wiki im Aufbau der Dateiablage: eine Tabelle der aktuellen Ebene,
 * Brotkrumen zum Aufsteigen, Notiz öffnet den Editor auf derselben Fläche.
 */

import { EllipsisVertical, FileIcon, FolderClosed, Trash2 } from "lucide-react";
import { Fragment, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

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
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useI18n } from "@/i18n/I18nProvider";
import { notesFolderTrail } from "@/lib/notes/folder-tree";
import type { NoteFolderRow, NoteRow, NoteScope } from "@/lib/notes/types";
import {
  listWikiExplorerEntries,
  type WikiExplorerEntry,
  type WikiExplorerLocation,
} from "@/lib/notes/wiki-explorer";
import { visibleContextMenuActions } from "@/lib/ui/app-context-menu-actions";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";
import {
  APP_TABLE_SHELL_INSET_CLASS,
  LIST_TABLE_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
  listTableCellCol,
  listTableNameCellCol,
} from "@/lib/ui/list-table-patterns";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { cn } from "@/lib/utils";

const COL_WIDTHS = { name: 320, size: 110, modified: 170, actions: 72 } as const;
const COL_MIN_WIDTHS = { name: 180, size: 88, modified: 128, actions: 56 } as const;
type ColId = keyof typeof COL_WIDTHS;

const nameLinkClass = cn(LIST_TABLE_PRIMARY_LINK_CLASS, "flex min-w-0 items-center gap-2");

function ActionMenu({
  label,
  actions,
}: {
  label: string;
  actions: AppContextMenuAction[];
}) {
  const visible = visibleContextMenuActions(actions);
  if (visible.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={label} />
        }
      >
        <EllipsisVertical className="size-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {visible.map((action, index) => (
          <Fragment key={action.id}>
            {action.separatorBefore && index > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem
              variant={action.variant}
              disabled={action.disabled}
              onClick={() => action.onSelect?.()}
            >
              {action.label}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NotesFolderExplorer({
  folders,
  notes,
  location,
  query = "",
  rootLabel,
  canWrite,
  pending,
  noteTitle,
  detail,
  onOpenScope,
  onOpenFolder,
  onOpenNote,
  onOpenTrash,
  onOpenLocation,
  onCreateFolder,
  onCreateNote,
  onRenameFolder,
  onDeleteFolder,
  onLinkFolder,
  onShareFolder,
  onLinkNote,
  onShareNote,
  onDeleteNote,
  onRestoreFolder,
  onRestoreNote,
}: {
  folders: NoteFolderRow[];
  notes: NoteRow[];
  location: WikiExplorerLocation;
  query?: string;
  /** Erster Brotkrumen. Im Projekt „Wiki“, im Notizbuch der Seitentitel. */
  rootLabel: string;
  canWrite: boolean;
  pending: boolean;
  /** Gesetzter Titel: die Notiz ist offen, die Tabelle weicht dem Editor. */
  noteTitle: string | null;
  detail: ReactNode;
  onOpenScope: (scope: NoteScope) => void;
  onOpenFolder: (folderId: string) => void;
  onOpenNote: (noteId: string) => void;
  onOpenTrash: () => void;
  onOpenLocation: (location: WikiExplorerLocation) => void;
  onCreateFolder: (parentId: string | null, scope: NoteScope) => void;
  onCreateNote: (folderId: string) => void;
  onRenameFolder: (folderId: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onLinkFolder: (folderId: string) => void;
  onShareFolder: (folderId: string) => void;
  onLinkNote: (noteId: string) => void;
  onShareNote: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onRestoreFolder: (folderId: string) => void;
  onRestoreNote: (noteId: string) => void;
}) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const layout = useListBrowseTableResize("easy-erp:wiki-explorer", COL_WIDTHS, COL_MIN_WIDTHS);
  const resize = (id: ColId) => (event: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, event);

  const entries = listWikiExplorerEntries({
    folders,
    notes,
    location,
    query: noteTitle ? "" : query,
    untitled: t("notes.untitled"),
  });

  const scopeLabel = (scope: NoteScope) =>
    scope === "company" ? t("notes.tree.companyRoot") : t("notes.tree.personalRoot");

  const crumbs: { key: string; label: string; target: WikiExplorerLocation | null }[] = [
    { key: "root", label: rootLabel, target: { kind: "root" } },
  ];
  if (location.kind === "trash") {
    crumbs.push({ key: "trash", label: t("notes.tree.trashRoot"), target: null });
  } else if (location.kind === "scope") {
    crumbs.push({ key: location.scope, label: scopeLabel(location.scope), target: null });
  } else if (location.kind === "folder") {
    const trail = notesFolderTrail(folders, location.folderId, scopeLabel);
    for (const item of trail) {
      const target: WikiExplorerLocation =
        item.folderId === null
          ? {
              kind: "scope",
              scope: folders.find((folder) => folder.id === location.folderId)?.scope ?? "personal",
            }
          : { kind: "folder", folderId: item.folderId };
      const isLast = item.folderId === location.folderId;
      crumbs.push({ key: item.key, label: item.label, target: isLast ? null : target });
    }
  }
  if (noteTitle) {
    const last = crumbs[crumbs.length - 1];
    if (last && last.target === null && location.kind !== "root") {
      last.target =
        location.kind === "folder"
          ? location
          : location.kind === "scope"
            ? location
            : { kind: "trash" };
    }
    crumbs.push({ key: "note", label: noteTitle, target: null });
  }

  const showCrumbs = crumbs.length > 1;

  const fieldActions: AppContextMenuAction[] = [];
  if (canWrite && !noteTitle && location.kind !== "trash") {
    if (location.kind === "folder") {
      const folder = folders.find((row) => row.id === location.folderId);
      fieldActions.push({
        id: "new-note",
        label: t("notes.tree.newNote"),
        disabled: pending,
        onSelect: () => onCreateNote(location.folderId),
      });
      if (folder) {
        fieldActions.push({
          id: "new-subfolder",
          label: t("notes.tree.newSubfolder"),
          disabled: pending,
          onSelect: () => onCreateFolder(location.folderId, folder.scope),
        });
      }
    } else if (location.kind === "scope") {
      fieldActions.push({
        id: "new-folder",
        label: t("notes.tree.newFolder"),
        disabled: pending,
        onSelect: () => onCreateFolder(null, location.scope),
      });
    } else {
      fieldActions.push(
        {
          id: "new-folder-personal",
          label: `${t("notes.tree.newFolder")} (${t("notes.tree.personalRoot")})`,
          disabled: pending,
          onSelect: () => onCreateFolder(null, "personal"),
        },
        {
          id: "new-folder-company",
          label: `${t("notes.tree.newFolder")} (${t("notes.tree.companyRoot")})`,
          disabled: pending,
          onSelect: () => onCreateFolder(null, "company"),
        },
      );
    }
  }

  const rowActions = (entry: WikiExplorerEntry): AppContextMenuAction[] => {
    if (!canWrite) {
      if (entry.kind === "trashed-folder" || entry.kind === "trashed-note") return [];
      return [];
    }
    if (entry.kind === "folder") {
      return [
        {
          id: "new-note",
          label: t("notes.tree.newNote"),
          disabled: pending,
          onSelect: () => onCreateNote(entry.id),
        },
        {
          id: "new-subfolder",
          label: t("notes.tree.newSubfolder"),
          disabled: pending,
          onSelect: () => onCreateFolder(entry.id, entry.scope),
        },
        {
          id: "rename",
          label: t("notes.tree.rename"),
          disabled: pending,
          onSelect: () => onRenameFolder(entry.id),
        },
        {
          id: "link",
          label: t("notes.tree.link"),
          disabled: pending,
          onSelect: () => onLinkFolder(entry.id),
        },
        {
          id: "share",
          label: t("notes.tree.share"),
          disabled: pending,
          onSelect: () => onShareFolder(entry.id),
        },
        {
          id: "delete",
          label: t("notes.tree.delete"),
          variant: "destructive",
          separatorBefore: true,
          disabled: pending,
          onSelect: () => onDeleteFolder(entry.id),
        },
      ];
    }
    if (entry.kind === "note") {
      return [
        {
          id: "link",
          label: t("notes.tree.link"),
          disabled: pending,
          onSelect: () => onLinkNote(entry.id),
        },
        {
          id: "share",
          label: t("notes.tree.share"),
          disabled: pending,
          onSelect: () => onShareNote(entry.id),
        },
        {
          id: "delete",
          label: t("notes.tree.delete"),
          variant: "destructive",
          separatorBefore: true,
          disabled: pending,
          onSelect: () => onDeleteNote(entry.id),
        },
      ];
    }
    if (entry.kind === "trashed-folder") {
      return [
        {
          id: "restore",
          label: t("notes.trash.restore"),
          disabled: pending,
          onSelect: () => onRestoreFolder(entry.id),
        },
      ];
    }
    if (entry.kind === "trashed-note") {
      return [
        {
          id: "restore",
          label: t("notes.trash.restore"),
          disabled: pending,
          onSelect: () => onRestoreNote(entry.id),
        },
      ];
    }
    if (entry.kind === "scope") {
      return [
        {
          id: "new-folder",
          label: t("notes.tree.newFolder"),
          disabled: pending,
          onSelect: () => onCreateFolder(null, entry.scope),
        },
      ];
    }
    return [];
  };

  const openEntry = (entry: WikiExplorerEntry) => {
    if (entry.kind === "scope") onOpenScope(entry.scope);
    else if (entry.kind === "folder") onOpenFolder(entry.id);
    else if (entry.kind === "note") onOpenNote(entry.id);
    else if (entry.kind === "trash") onOpenTrash();
    else if (entry.kind === "trashed-note") onOpenNote(entry.id);
  };

  const entryName = (entry: WikiExplorerEntry) => {
    if (entry.kind === "scope") return scopeLabel(entry.scope);
    if (entry.kind === "trash") return t("notes.tree.trashRoot");
    return entry.name;
  };

  const entryCount = (entry: WikiExplorerEntry) => {
    if (entry.kind === "scope" || entry.kind === "trash" || entry.kind === "folder") {
      return t("notes.tree.trashCount", { count: entry.count });
    }
    if (entry.kind === "trashed-folder") return t("notes.trash.folderKind");
    if (entry.kind === "trashed-note") return entry.folderName ?? t("notes.untitled");
    return "—";
  };

  const entryModified = (entry: WikiExplorerEntry) => {
    if ((entry.kind === "folder" || entry.kind === "note") && entry.modifiedAt) {
      return fmt.dateTime(entry.modifiedAt);
    }
    return "—";
  };

  const emptyMessage =
    location.kind === "trash" ? t("notes.trash.empty") : t("notes.noNotesInFolder");

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden">
      {showCrumbs ? (
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Breadcrumb>
            <BreadcrumbList>
              {crumbs.map((crumb, index) => {
                const last = index === crumbs.length - 1;
                return (
                  <Fragment key={crumb.key}>
                    {index > 0 ? <BreadcrumbSeparator /> : null}
                    <BreadcrumbItem>
                      {last || crumb.target === null ? (
                        <BreadcrumbPage className="truncate font-medium">{crumb.label}</BreadcrumbPage>
                      ) : (
                        <button
                          type="button"
                          className="truncate text-muted-foreground hover:text-foreground"
                          onClick={() => crumb.target && onOpenLocation(crumb.target)}
                        >
                          {crumb.label}
                        </button>
                      )}
                    </BreadcrumbItem>
                  </Fragment>
                );
              })}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      ) : null}

      {noteTitle ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{detail}</div>
      ) : (
        <ListBrowseTableSlot fillAvailable>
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
                  <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
                ) : (
                  entries.map((entry) => {
                    const key =
                      entry.kind === "scope"
                        ? `scope:${entry.scope}`
                        : entry.kind === "trash"
                          ? "trash"
                          : `${entry.kind}:${entry.id}`;
                    const icon =
                      entry.kind === "trash" ? (
                        <Trash2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      ) : entry.kind === "note" || entry.kind === "trashed-note" ? (
                        <FileIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      ) : (
                        <FolderClosed className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      );
                    const actions = rowActions(entry);
                    return (
                      <AppTableContextRow key={key} contextMenuActions={actions}>
                        <AppTableCell className={listTableNameCellCol()}>
                          <button type="button" className={nameLinkClass} onClick={() => openEntry(entry)}>
                            {icon}
                            <span className="truncate">{entryName(entry)}</span>
                          </button>
                        </AppTableCell>
                        <AppTableCell className={listTableCellCol("", "muted")}>{entryCount(entry)}</AppTableCell>
                        <AppTableCell className={listTableCellCol("", "muted")}>{entryModified(entry)}</AppTableCell>
                        <AppTableCell>
                          <div className="flex justify-end">
                            <ActionMenu label={t("files.actions.more")} actions={actions} />
                          </div>
                        </AppTableCell>
                      </AppTableContextRow>
                    );
                  })
                )}
              </TableBody>
            </AppTable>
          </AppContextMenuSurface>
        </ListBrowseTableSlot>
      )}
    </div>
  );
}
