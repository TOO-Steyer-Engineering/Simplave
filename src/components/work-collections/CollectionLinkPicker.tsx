"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Folder, Loader2 } from "lucide-react";
import {
  addCollectionLink,
  addCollectionProject,
  searchCalendarEventsForLink,
  searchDocumentsForLink,
  searchMailMessagesForLink,
  searchProjectsForLink,
  searchTasksForLink,
} from "@/app/(main)/dashboard/collections/actions";
import { searchFoldersForLink, searchNotesForLink } from "@/app/(main)/dashboard/notes/actions";
import { FilesBreadcrumb } from "@/components/files/FilesBreadcrumb";
import type { FilesSpace } from "@/components/files/FilesSpaceList";
import {
  LINK_PICKER_CONTENT_CLASS,
  LINK_PICKER_FIELD_CLASS,
  LinkPickerPopover,
} from "@/components/ui/link-picker-popover";
import { useT } from "@/i18n/useT";
import type { FilesEntry } from "@/lib/files/ocis-webdav";
import { encodeCollectionFileItemId } from "@/lib/work-collections/file-item-id";
import { collectionsErrorMessage } from "@/lib/work-collections/error-messages";

export type CollectionLinkKind =
  | "note"
  | "note_folder"
  | "task"
  | "file"
  | "project_document"
  | "mail_message"
  | "calendar_event";

const ALL_KINDS: CollectionLinkKind[] = [
  "note",
  "note_folder",
  "task",
  "file",
  "project_document",
  "mail_message",
  "calendar_event",
];

const LISTABLE_SPACE_KINDS = new Set(["personal", "company", "shared"]);

type FilesResult<T> = { ok: true; data: T } | { ok: false; code: string };

async function filesRequest<T>(input: string): Promise<FilesResult<T>> {
  try {
    const response = await fetch(input);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const code = (payload as { error?: unknown } | null)?.error;
      return { ok: false, code: typeof code === "string" ? code : "unknown" };
    }
    return { ok: true, data: payload as T };
  } catch {
    return { ok: false, code: "ocis_unavailable" };
  }
}

function targetQuery(driveId: string, path: string): string {
  return `driveId=${encodeURIComponent(driveId)}&path=${encodeURIComponent(path)}`;
}

function isLinkKind(value: string): value is CollectionLinkKind {
  return (ALL_KINDS as readonly string[]).includes(value);
}

type Props = {
  collectionId: string;
  disabled?: boolean;
  defaultKind?: CollectionLinkKind;
  kinds?: CollectionLinkKind[];
  triggerLabel?: string;
  hideTypeSelect?: boolean;
};

export function CollectionLinkPicker({
  collectionId,
  disabled,
  defaultKind = "note",
  kinds,
  triggerLabel,
  hideTypeSelect = false,
}: Props) {
  const t = useT();
  const router = useRouter();
  const allowedKinds = kinds && kinds.length > 0 ? kinds : ALL_KINDS;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [kind, setKind] = useState<CollectionLinkKind>(
    allowedKinds.includes(defaultKind) ? defaultKind : allowedKinds[0]!,
  );
  const [folderFilter, setFolderFilter] = useState("");
  const [folderChoices, setFolderChoices] = useState<Array<{ id: string; name: string }>>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ id: string; label: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [spaces, setSpaces] = useState<FilesSpace[]>([]);
  const [space, setSpace] = useState<FilesSpace | null>(null);
  const [path, setPath] = useState("");
  const [entries, setEntries] = useState<FilesEntry[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);

  const typeOptions = useMemo(() => {
    const labels: Record<CollectionLinkKind, string> = {
      note: t("notes.links.einzelHeading"),
      note_folder: t("notes.links.foldersHeading"),
      task: t("collections.hub.tasks"),
      file: t("nav.files"),
      project_document: t("nav.office"),
      mail_message: t("nav.mail"),
      calendar_event: t("nav.mailCalendar"),
    };
    return allowedKinds.map((value) => ({ value, label: labels[value] }));
  }, [allowedKinds, t]);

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

  useEffect(() => {
    if (!pickerOpen) return;
    void searchFoldersForLink({ query: "" }).then((result) => {
      if (!result.ok) return;
      setFolderChoices(result.items);
    });
  }, [pickerOpen]);

  useEffect(() => {
    if (!pickerOpen || kind !== "file") return;
    void (async () => {
      const result = await filesRequest<{ spaces: FilesSpace[] }>("/api/files/spaces");
      if (!result.ok) {
        setSpaces([]);
        setSpace(null);
        return;
      }
      const listable = result.data.spaces.filter((item) => LISTABLE_SPACE_KINDS.has(item.kind));
      setSpaces(listable);
      setSpace(listable[0] ?? null);
      setPath("");
    })();
  }, [pickerOpen, kind]);

  useEffect(() => {
    if (!pickerOpen || kind !== "file" || !space) return;
    setFilesLoading(true);
    void (async () => {
      const result = await filesRequest<{ entries: FilesEntry[] }>(
        `/api/files/list?${targetQuery(space.id, path)}`,
      );
      setFilesLoading(false);
      if (!result.ok) {
        setEntries([]);
        return;
      }
      setEntries(result.data.entries);
    })();
  }, [pickerOpen, kind, space, path]);

  useEffect(() => {
    if (!pickerOpen || kind === "file") return;
    const timer = setTimeout(() => {
      startTransition(() => {
        if (kind === "note_folder") {
          void searchFoldersForLink({ query }).then((result) => {
            if (!result.ok) {
              setError(collectionsErrorMessage(t, result.error));
              setResults([]);
              return;
            }
            setError(null);
            setResults(
              result.items.map((item) => ({
                id: item.id,
                label: item.name.trim() || t("notes.untitled"),
              })),
            );
          });
          return;
        }

        if (kind === "note") {
          void searchNotesForLink({
            query,
            folderId: folderFilter || undefined,
          }).then((result) => {
            if (!result.ok) {
              setError(collectionsErrorMessage(t, result.error));
              setResults([]);
              return;
            }
            setError(null);
            setResults(
              result.items.map((item) => ({
                id: item.id,
                label: item.title.trim() || t("notes.untitled"),
              })),
            );
          });
          return;
        }

        const search =
          kind === "project_document"
            ? searchDocumentsForLink
            : kind === "mail_message"
              ? searchMailMessagesForLink
              : kind === "calendar_event"
                ? searchCalendarEventsForLink
                : searchTasksForLink;

        void search({ query }).then((result) => {
          if (!result.ok) {
            setError(collectionsErrorMessage(t, result.error));
            setResults([]);
            return;
          }
          setError(null);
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
      void addCollectionLink({
        collectionId,
        itemType: kind,
        itemId: id,
      }).then((result) => {
        if (!result.ok) {
          setError(collectionsErrorMessage(t, result.error));
          return;
        }
        setPickerOpen(false);
        setQuery("");
        setFolderFilter("");
        router.refresh();
      });
    });
  };

  const linkFile = (entry: FilesEntry) => {
    if (!space || entry.isFolder) return;
    linkSelected(encodeCollectionFileItemId({ driveId: space.id, path: entry.path }));
  };

  const fileBrowse = kind === "file" ? (
    <div className="flex flex-col gap-2">
      {spaces.length > 1 ? (
        <select
          aria-label={t("nav.files")}
          className={LINK_PICKER_FIELD_CLASS}
          value={space?.id ?? ""}
          onChange={(event) => {
            const next = spaces.find((item) => item.id === event.target.value) ?? null;
            setSpace(next);
            setPath("");
          }}
        >
          {spaces.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      ) : null}
      {space ? <FilesBreadcrumb rootLabel={space.name} path={path} onNavigate={setPath} /> : null}
      {filesLoading ? (
        <div className="flex items-center gap-2 px-2 py-3 text-xs text-[var(--shell-text-muted)]">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {t("common.loading")}
        </div>
      ) : (
        <ul className="max-h-56 overflow-y-auto">
          {entries.length === 0 ? (
            <li className="px-2 py-3 text-center text-xs text-[var(--shell-text-muted)]">
              {t("notes.links.noResults")}
            </li>
          ) : (
            entries.map((entry) => (
              <li key={entry.path}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-[color-mix(in_srgb,var(--shell-text-muted)_12%,transparent)]"
                  onClick={() => {
                    if (entry.isFolder) {
                      setPath(entry.path);
                      return;
                    }
                    linkFile(entry);
                  }}
                >
                  {entry.isFolder ? (
                    <Folder className="size-4 shrink-0 text-[var(--shell-text-muted)]" aria-hidden />
                  ) : null}
                  <span className="min-w-0 truncate">{entry.name}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  ) : null;

  return (
    <div className="inline-flex flex-col gap-1">
      <LinkPickerPopover
        open={pickerOpen}
        onOpenChange={(next) => {
          setPickerOpen(next);
          if (!next) {
            setQuery("");
            setFolderFilter("");
            setError(null);
            setKind(allowedKinds.includes(defaultKind) ? defaultKind : allowedKinds[0]!);
          }
        }}
        triggerLabel={triggerLabel ?? t("collections.link")}
        triggerSize="sm"
        align="end"
        triggerDisabled={disabled || pending}
        typeAriaLabel={t("notes.links.type")}
        typeValue={kind}
        onTypeChange={(value) => {
          if (isLinkKind(value) && allowedKinds.includes(value)) {
            setKind(value);
            setResults([]);
          }
        }}
        typeOptions={typeOptions}
        hideTypeSelect={hideTypeSelect}
        hideSearch={kind === "file"}
        hideResults={kind === "file"}
        extraBody={fileBrowse}
        contentClassName={kind === "file" ? LINK_PICKER_CONTENT_CLASS : undefined}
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
      />
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function CollectionProjectPicker({
  collectionId,
  disabled,
  triggerLabel,
}: {
  collectionId: string;
  disabled?: boolean;
  triggerLabel?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ id: string; label: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!pickerOpen) return;
    const timer = setTimeout(() => {
      startTransition(() => {
        void searchProjectsForLink({ query }).then((result) => {
          if (!result.ok) {
            setError(collectionsErrorMessage(t, result.error));
            setResults([]);
            return;
          }
          setError(null);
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
  }, [pickerOpen, query, t]);

  return (
    <div className="inline-flex flex-col gap-1">
      <LinkPickerPopover
        open={pickerOpen}
        onOpenChange={(next) => {
          setPickerOpen(next);
          if (!next) {
            setQuery("");
            setError(null);
          }
        }}
        triggerLabel={triggerLabel ?? t("collections.link")}
        triggerSize="sm"
        align="end"
        triggerDisabled={disabled || pending}
        typeAriaLabel={t("collections.hub.projects")}
        typeValue="project"
        onTypeChange={() => undefined}
        typeOptions={[{ value: "project", label: t("collections.hub.projects") }]}
        hideTypeSelect
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder={t("notes.links.searchPlaceholder")}
        results={results}
        onSelectResult={(id) => {
          startTransition(() => {
            void addCollectionProject({ collectionId, projectId: id }).then((result) => {
              if (!result.ok) {
                setError(collectionsErrorMessage(t, result.error));
                return;
              }
              setPickerOpen(false);
              setQuery("");
              router.refresh();
            });
          });
        }}
        emptyLabel={t("notes.links.noResults")}
      />
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

