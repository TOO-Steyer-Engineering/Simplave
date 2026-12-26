"use client";

import { useCallback, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { notesErrorMessage } from "@/lib/notes/error-messages";
import type { NoteLinkEntityType } from "@/lib/notes/note-link-types";
import {
  createFolderLink,
  createNoteAndLink,
  createNoteLink,
  listEntityLinkedItems,
  searchFoldersForLink,
  searchNotesForLink,
} from "@/app/(main)/dashboard/notes/actions";
import { LinkPickerPopover } from "@/components/ui/link-picker-popover";
import {
  useAreaCreateActionBridge,
  useRegisterAreaCreateActions,
} from "@/components/shell/AreaCreateContext";
import type { AreaCreateAction } from "@/lib/shell/filter-area-create-actions";
import { cn } from "@/lib/utils";

const chipClassName =
  "inline-flex max-w-full items-center gap-1 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[color-mix(in_srgb,var(--shell-text-muted)_8%,var(--shell-card-bg))] px-2 py-0.5 text-xs text-[var(--shell-text-primary)]";

const ENTITY_NOTE_CREATE_ACTIONS: Partial<
  Record<NoteLinkEntityType, AreaCreateAction>
> = {
  project: {
    id: "projekte.note",
    areaKey: "projekte",
    labelKey: "notes.links.panelTitle",
    permissionAnyOf: [],
  },
  employee: {
    id: "personal.note",
    areaKey: "personal",
    labelKey: "notes.links.panelTitle",
    permissionAnyOf: [],
  },
};

export function EntityNotesPanel({
  entityType,
  entityId,
  canWrite: canWriteProp,
  className,
  createViaShell = false,
  trailing,
  triggerSize = "default",
}: {
  entityType: NoteLinkEntityType;
  entityId: string;
  /** Optional Override; sonst aus listEntityLinkedItems (notes.write). */
  canWrite?: boolean;
  className?: string;
  /** Hide + Notizen; open the picker from the shell Erstellen menu instead. */
  createViaShell?: boolean;
  trailing?: ReactNode;
  /** Mail-Zeile neben „Verknüpfen mit…“ nutzt xs (24px). */
  triggerSize?: "xs" | "sm" | "default";
}) {
  const { t } = useI18n();
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>([]);
  const [notes, setNotes] = useState<Array<{ id: string; title: string; folderId: string }>>([]);
  const [folderChoices, setFolderChoices] = useState<Array<{ id: string; name: string }>>([]);
  const [canWrite, setCanWrite] = useState(Boolean(canWriteProp));
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [kind, setKind] = useState<"folder" | "note">("folder");
  const [folderFilter, setFolderFilter] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ id: string; label: string }>>([]);
  const [pending, startTransition] = useTransition();

  const typeOptions = useMemo(
    () => [
      { value: "folder", label: t("notes.links.foldersHeading") },
      { value: "note", label: t("notes.links.einzelHeading") },
    ],
    [t],
  );

  const folderFilterOptions = useMemo(
    () => [
      { value: "", label: t("notes.links.allFolders") },
      ...folderChoices.map((folder) => ({
        value: folder.id,
        label: folder.name.trim() || t("notes.untitled"),
      })),
    ],
    [folderChoices, t],
  );

  const noteCreateAction = ENTITY_NOTE_CREATE_ACTIONS[entityType];
  const extraCreateActions = useMemo(
    () => (createViaShell && noteCreateAction ? [noteCreateAction] : []),
    [createViaShell, noteCreateAction],
  );
  useRegisterAreaCreateActions(extraCreateActions);
  const openPicker = useCallback(() => setPickerOpen(true), []);
  useAreaCreateActionBridge(noteCreateAction?.id ?? "__entity_note_noop__", openPicker);

  const reload = () => {
    startTransition(() => {
      void listEntityLinkedItems({ entityType, entityId }).then((result) => {
        if (!result.ok) {
          setError(notesErrorMessage(t, result.error));
          return;
        }
        setError(null);
        setFolders(result.folders);
        setNotes(result.einzelnotizen);
        if (canWriteProp === undefined) setCanWrite(result.canWrite);
      });
    });
  };

  useEffect(() => {
    if (canWriteProp !== undefined) setCanWrite(canWriteProp);
  }, [canWriteProp]);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, entityId]);

  useEffect(() => {
    if (!pickerOpen) return;
    void searchFoldersForLink({ query: "" }).then((result) => {
      if (!result.ok) return;
      setFolderChoices(result.items);
    });
  }, [pickerOpen]);

  useEffect(() => {
    if (!pickerOpen) return;
    const timer = setTimeout(() => {
      startTransition(() => {
        if (kind === "folder") {
          void searchFoldersForLink({ query }).then((result) => {
            if (!result.ok) {
              setError(notesErrorMessage(t, result.error));
              setResults([]);
              return;
            }
            setResults(
              result.items.map((item) => ({
                id: item.id,
                label: item.name.trim() || t("notes.untitled"),
              })),
            );
          });
          return;
        }
        void searchNotesForLink({
          query,
          folderId: folderFilter || undefined,
        }).then((result) => {
          if (!result.ok) {
            setError(notesErrorMessage(t, result.error));
            setResults([]);
            return;
          }
          setResults(
            result.items.map((item) => ({
              id: item.id,
              label: item.title.trim() || t("notes.untitled"),
            })),
          );
        });
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [pickerOpen, kind, query, folderFilter, t]);

  const linkSelected = (id: string) => {
    startTransition(() => {
      const request =
        kind === "folder"
          ? createFolderLink({ folderId: id, entityType, entityId })
          : createNoteLink({ noteId: id, entityType, entityId });
      void request.then((result) => {
        if (!result.ok) {
          setError(notesErrorMessage(t, result.error));
          return;
        }
        setPickerOpen(false);
        setQuery("");
        setFolderFilter("");
        reload();
      });
    });
  };

  const createLinkedNote = () => {
    startTransition(() => {
      void createNoteAndLink({ entityType, entityId }).then((result) => {
        if (!result.ok) {
          setError(notesErrorMessage(t, result.error));
          return;
        }
        window.location.href = Routes.notes.note(result.noteId);
      });
    });
  };

  const showChips = !createViaShell;
  const visibleFolders = showChips
    ? folders.filter(
        (folder) =>
          !(entityType === "project" && folder.name.trim() === "Projects"),
      )
    : [];
  const visibleNotes = showChips ? notes : [];
  const hasVisibleChips = visibleFolders.length > 0 || visibleNotes.length > 0;
  const showChromeRow = hasVisibleChips || trailing != null || error != null;

  const picker = canWrite ? (
    <LinkPickerPopover
          open={pickerOpen}
          onOpenChange={(next) => {
            setPickerOpen(next);
            if (!next) {
              setQuery("");
              setFolderFilter("");
            }
          }}
          triggerLabel={`+ ${t("notes.links.panelTitle")}`}
          triggerDisabled={pending}
          triggerSize={triggerSize}
          hideTrigger={createViaShell}
          typeAriaLabel={t("notes.links.type")}
          typeValue={kind}
          onTypeChange={(value) => setKind(value === "note" ? "note" : "folder")}
          typeOptions={typeOptions}
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder={t("notes.links.searchPlaceholder")}
          results={results}
          onSelectResult={linkSelected}
          emptyLabel={t("notes.links.noResults")}
          filterAriaLabel={kind === "note" ? t("notes.links.foldersHeading") : undefined}
          filterValue={folderFilter}
          onFilterChange={kind === "note" ? setFolderFilter : undefined}
          filterOptions={kind === "note" ? folderFilterOptions : undefined}
          footer={
            <button
              type="button"
              className="w-full rounded-[5px] px-2 py-1.5 text-left text-sm text-[var(--shell-text-primary)] hover:bg-[color-mix(in_srgb,var(--shell-text-muted)_12%,transparent)] disabled:opacity-50"
              disabled={pending}
              onClick={createLinkedNote}
            >
              {t("notes.links.createAndLink")}
            </button>
          }
        />
  ) : null;

  if (!showChromeRow) {
    return picker;
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {visibleFolders.map((folder) => (
        <Link
          key={folder.id}
          href={Routes.notes.folder(folder.id)}
          className={`${chipClassName} hover:underline`}
        >
          <span className="text-[10px] uppercase text-[var(--shell-text-muted)]">
            {t("notes.links.foldersHeading")}
          </span>
          <span className="min-w-0 truncate">{folder.name.trim() || t("notes.untitled")}</span>
        </Link>
      ))}
      {visibleNotes.map((note) => (
        <Link
          key={note.id}
          href={Routes.notes.note(note.id)}
          className={`${chipClassName} hover:underline`}
        >
          <span className="text-[10px] uppercase text-[var(--shell-text-muted)]">
            {t("notes.links.einzelHeading")}
          </span>
          <span className="min-w-0 truncate">{note.title.trim() || t("notes.untitled")}</span>
        </Link>
      ))}
      {picker}
      {trailing}
      {error ? (
        <p role="alert" className="basis-full text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
