"use client";

import { Link2 } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_SECONDARY_MIN_ROW_CLASS } from "@/lib/ui/mobile-tap";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { cn } from "@/lib/utils";
import type { NotesTreeNode, NotesTreeRoots } from "@/lib/notes/folder-tree";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";

export function NotesTree({
  roots,
  selectedFolderId,
  canWrite,
  pending,
  showTrash,
  linkedFolderIds,
  hidePersonalHeading = false,
  onSelectFolder,
  onCreateFolder,
  onCreateNote,
  onRenameFolder,
  onDeleteFolder,
  onLinkFolder,
  onShareFolder,
  onToggleTrash,
}: {
  roots: NotesTreeRoots;
  selectedFolderId: string | null;
  canWrite: boolean;
  pending: boolean;
  showTrash: boolean;
  linkedFolderIds: ReadonlySet<string>;
  /** Desktop: Überschrift sitzt in der Collapse-Zeile über dem Baum. */
  hidePersonalHeading?: boolean;
  onSelectFolder: (folderId: string) => void;
  onCreateFolder: (parentId: string | null, scope: "personal" | "company") => void;
  onCreateNote: (folderId: string) => void;
  onRenameFolder: (folderId: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onLinkFolder: (folderId: string) => void;
  onShareFolder: (folderId: string) => void;
  onToggleTrash: () => void;
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();

  const rootCreateActions = (scope: "personal" | "company"): AppContextMenuAction[] =>
    canWrite
      ? [
          {
            id: `new-folder-${scope}`,
            label: t("notes.tree.newFolder"),
            disabled: pending,
            onSelect: () => onCreateFolder(null, scope),
          },
        ]
      : [];

  const renderNode = (node: NotesTreeNode) => (
    <div key={node.id}>
      <AppContextMenuSurface
        actions={
          canWrite
            ? [
                {
                  id: "new-note",
                  label: t("notes.tree.newNote"),
                  disabled: pending,
                  onSelect: () => onCreateNote(node.id),
                },
                {
                  id: "new-subfolder",
                  label: t("notes.tree.newSubfolder"),
                  disabled: pending,
                  onSelect: () => onCreateFolder(node.id, node.scope),
                },
                {
                  id: "link",
                  label: t("notes.tree.link"),
                  disabled: pending,
                  onSelect: () => onLinkFolder(node.id),
                },
                {
                  id: "share",
                  label: t("notes.tree.share"),
                  disabled: pending,
                  onSelect: () => onShareFolder(node.id),
                },
                {
                  id: "rename",
                  label: t("notes.tree.rename"),
                  disabled: pending,
                  onSelect: () => onRenameFolder(node.id),
                },
                {
                  id: "delete",
                  label: t("notes.tree.delete"),
                  variant: "destructive" as const,
                  separatorBefore: true,
                  disabled: pending,
                  onSelect: () => onDeleteFolder(node.id),
                },
              ]
            : []
        }
        render={
          <button
            type="button"
            onClick={() => onSelectFolder(node.id)}
            className={cn(
              "flex w-full min-w-0 items-center gap-2 rounded-md px-2 text-left text-sm",
              isMobile ? `${MOBILE_TAP_SECONDARY_MIN_ROW_CLASS} py-2.5` : "py-1",
              selectedFolderId === node.id ? "bg-muted font-medium" : "hover:bg-muted/60",
            )}
            style={{ paddingLeft: `${8 + node.depth * 12}px` }}
          />
        }
      >
        <span className="min-w-0 truncate">{node.name}</span>
        {linkedFolderIds.has(node.id) ? (
          <Link2 className="size-3 shrink-0 text-muted-foreground" aria-hidden />
        ) : null}
      </AppContextMenuSurface>
      {node.children.map(renderNode)}
    </div>
  );

  return (
    <nav className="flex h-full min-h-0 min-w-0 flex-col gap-2 overflow-y-auto">
      {/* flex-1: Leerfläche unter den Ordnern bleibt Rechtsklick-Ziel (Neuer Ordner). */}
      <AppContextMenuSurface
        actions={rootCreateActions("personal")}
        render={<section className="flex min-h-16 min-w-0 flex-1 flex-col" />}
      >
        {hidePersonalHeading ? null : (
          <h2 className="px-2 py-1 text-xs font-medium text-muted-foreground">
            {t("notes.tree.personalRoot")}
          </h2>
        )}
        {roots.personal.map(renderNode)}
      </AppContextMenuSurface>
      <AppContextMenuSurface
        actions={rootCreateActions("company")}
        render={<section className="flex min-h-16 min-w-0 flex-1 flex-col" />}
      >
        <h2 className="px-2 py-1 text-xs font-medium text-muted-foreground">
          {t("notes.tree.companyRoot")}
        </h2>
        {roots.company.map(renderNode)}
      </AppContextMenuSurface>
      <section className="shrink-0">
        <button
          type="button"
          onClick={onToggleTrash}
          className={cn(
            "flex w-full min-w-0 items-center justify-between rounded-md px-2 text-left text-xs font-medium",
            isMobile ? `${MOBILE_TAP_SECONDARY_MIN_ROW_CLASS} py-2.5` : "py-1",
            showTrash ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60",
          )}
        >
          <span>{t("notes.tree.trashRoot")}</span>
          <span className="shrink-0 font-normal">
            {showTrash ? t("notes.tree.hideTrash") : t("notes.tree.showTrash")}
          </span>
        </button>
        {!showTrash ? (
          <p className="px-2 py-1 text-xs text-muted-foreground">
            {/* roots.trashCount statt roots.trash.length (Finding 4,
                Ganzheits-Review): trash enthaelt nur geloeschte Ordner, die
                Papierkorb-Liste in NotesClient.tsx zeigt aber Ordner UND
                Notizen zusammen -- der Zaehler muss dasselbe zaehlen wie die
                Liste zeigt. */}
            {t("notes.tree.trashCount", { count: roots.trashCount })}
          </p>
        ) : null}
      </section>
    </nav>
  );
}
