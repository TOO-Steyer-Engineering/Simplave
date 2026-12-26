"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import { ContextTabs } from "@/components/nav/ContextTabs";
import { DesignbookPane } from "@/components/notes/DesignbookPane";
import { NotesFolderExplorer } from "@/components/notes/NotesFolderExplorer";
import { NotePromptDialog } from "@/components/notes/NotePromptDialog";
import { NoteEditor } from "@/components/notes/NoteEditor";
import { NoteVersionsDialog } from "@/components/notes/NoteVersionsDialog";
import { NoteLinkDialog, type NoteLinkSubject } from "@/components/notes/NoteLinkDialog";
import { NotesShareDialog, type NotesShareSubject } from "@/components/notes/NotesShareDialog";
import type { NoteAttachmentRow, NoteFolderRow, NoteRow, NoteScope } from "@/lib/notes/types";
// notesErrorMessage lebt in einem eigenen Blatt-Modul (nicht mehr hier
// definiert) -- siehe dessen Kommentar zum Zirkelimport, den ein Export von
// hier aus mit NoteEditor.tsx erzeugt haette (Review-Runde 1 zu Task 12).
import { notesErrorMessage } from "@/lib/notes/error-messages";
import { notesKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";
import { useIsMobile } from "@/hooks/use-mobile";
import { useLockShellScroll } from "@/lib/ui/use-lock-shell-scroll";
import { cn } from "@/lib/utils";
import { useAtlasCreateQuery } from "@/lib/ai/use-atlas-create-query";
import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";
import {
  createFolderLink,
  createNote,
  createNoteAndLink,
  createNoteFolder,
  createNoteLink,
  deleteNote,
  deleteNoteFolder,
  listLinkedSubjectIds,
  renameNoteFolder,
  restoreNote,
  restoreNoteFolder,
} from "./actions";
import type { ProjectWikiLinkScope } from "@/lib/notes/project-wiki-scope";
import type { WikiExplorerLocation } from "@/lib/notes/wiki-explorer";
import type { DesignboardSummary } from "./board-actions";

type NotesSection = "notes" | "designbook";

/** Verhindert Doppel-Anlegen bei React-Strict-Mode-Remount. */
let atlasNoteCreateLock = false;

export function NotesClient({
  folders: foldersProp,
  notes: notesProp,
  attachments: attachmentsProp,
  canWrite,
  currentUserId,
  folderOwnerNames,
  linkScope = null,
  embedded = false,
  boards = [],
}: {
  folders: NoteFolderRow[];
  notes: NoteRow[];
  /** Alle Anhaenge, die die aktuelle Person lesen darf (Finding 3, Ganzheits-Review) -- gefiltert auf die geoeffnete Notiz weiter unten. */
  attachments: NoteAttachmentRow[];
  canWrite: boolean;
  /** Fuer den Eigentuemer-Hinweis im Editor (Design-Dokument, Abschnitt "Grundmodell"). */
  currentUserId: string | null;
  /** owner_id -> Anzeigename, nur fuer Ordner-Eigentuemer, die nicht die aktuelle Person sind. */
  folderOwnerNames: Record<string, string>;
  /** Projekt-Wiki: nur diese Entitaet; Anlegen setzt note_links/folder_links. */
  linkScope?: ProjectWikiLinkScope | null;
  /** Projekt-Tab: ohne Kartenrahmen, bündig wie Organigramm. */
  embedded?: boolean;
  /** Eigene Skizzen der Person. Die Zeichenfläche bleibt gemountet, wenn der Tab wechselt. */
  boards?: DesignboardSummary[];
}) {
  const { t } = useI18n();
  const { tenantId } = useQueryScope();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [section, setSection] = useState<NotesSection>(() =>
    !embedded && searchParams.get("section") === "designbook" ? "designbook" : "notes",
  );
  const [designbookMounted, setDesignbookMounted] = useState(
    () => !embedded && searchParams.get("section") === "designbook",
  );
  const isMobile = useIsMobile();
  const notesShellRef = useRef<HTMLDivElement>(null);
  useLockShellScroll(isMobile, notesShellRef);

  const folders = useRscSeededQuery({
    queryKey: linkScope
      ? [...notesKeys.folders(tenantId), linkScope.entityType, linkScope.entityId]
      : notesKeys.folders(tenantId),
    initialData: foldersProp,
  });
  const notes = useRscSeededQuery({
    queryKey: linkScope
      ? [...notesKeys.list(tenantId), linkScope.entityType, linkScope.entityId]
      : notesKeys.list(tenantId),
    initialData: notesProp,
  });
  const attachments = useRscSeededQuery({
    queryKey: linkScope
      ? [...notesKeys.attachments(tenantId), linkScope.entityType, linkScope.entityId]
      : notesKeys.attachments(tenantId),
    initialData: attachmentsProp,
  });

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(() => {
    const fromNote = searchParams.get("note");
    const note = fromNote ? notesProp.find((n) => n.id === fromNote) : null;
    if (note) return note.folder_id;
    const fromFolder = searchParams.get("folder");
    return fromFolder && foldersProp.some((f) => f.id === fromFolder) ? fromFolder : null;
  });
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() => {
    const fromQuery = searchParams.get("note");
    return fromQuery && notesProp.some((n) => n.id === fromQuery) ? fromQuery : null;
  });
  const [linkSubject, setLinkSubject] = useState<NoteLinkSubject | null>(null);
  const [shareSubject, setShareSubject] = useState<NotesShareSubject | null>(null);
  const [renameFolderId, setRenameFolderId] = useState<string | null>(null);
  /** null = kein Dialog; sonst Parent/Scope fuer createNoteFolder nach Namens-Eingabe. */
  const [createFolderDraft, setCreateFolderDraft] = useState<{
    parentId: string | null;
    scope: "personal" | "company";
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Papierkorb-Ansicht (Task 13): steuert nur, was RECHTS gerendert wird --
  // links bleibt der Ordnerbaum immer vollstaendig bedienbar, damit man z. B.
  // waehrend geoeffnetem Papierkorb weiterhin einen neuen Ordner anlegen kann.
  // selectedFolderId/selectedNoteId bleiben beim Umschalten unangetastet, man
  // landet also beim Schliessen wieder dort, wo man vorher war.
  const [showTrash, setShowTrash] = useState(false);
  /** Wiki-Explorer: Notizbuch-Ebene (Meine Notizen / Unternehmen), solange kein Ordner offen ist. */
  const [explorerScope, setExplorerScope] = useState<NoteScope | null>(null);
  const [versionsNoteId, setVersionsNoteId] = useState<string | null>(null);
  const deepLinkAppliedRef = useRef<string | null>(null);

  useEffect(() => {
    const fromQuery = searchParams.get("note");
    if (!fromQuery || deepLinkAppliedRef.current === fromQuery) return;
    const note = notes.find((n) => n.id === fromQuery);
    if (!note) return;
    deepLinkAppliedRef.current = fromQuery;
    setSelectedNoteId(note.id);
    setSelectedFolderId(note.folder_id);
    setShowTrash(Boolean(note.deleted_at));
  }, [searchParams, notes]);

  useEffect(() => {
    const fromFolder = searchParams.get("folder");
    if (!fromFolder || searchParams.get("note") || deepLinkAppliedRef.current === `folder:${fromFolder}`) {
      return;
    }
    if (!folders.some((f) => f.id === fromFolder)) return;
    deepLinkAppliedRef.current = `folder:${fromFolder}`;
    setSelectedFolderId(fromFolder);
    setSelectedNoteId(null);
    setShowTrash(false);
  }, [searchParams, folders]);

  const reloadLinkedSubjects = () => {
    void listLinkedSubjectIds().then((result) => {
      if (!result.ok) return;
    });
  };

  useEffect(() => {
    reloadLinkedSubjects();
  }, []);

  const openNote = (noteId: string) => {
    setSelectedNoteId(noteId);
  };
  // Erzwingt einen Remount des Editors NUR nach einem Versions-Wiederherstellen
  // (siehe pendingVersionRestoreRef/Effekt unten) -- NICHT bei jedem
  // gewoehnlichen Speichern. NoteEditor haelt seinen Y.Doc absichtlich ueber
  // die gesamte Sitzung (siehe dortiger Kommentar); ein `key`, der bei jedem
  // Autosave wechselt, wuerde den Editor mitten im Tippen neu montieren und
  // Fokus/Cursor verlieren. Ein `key`, der sich NIE aendert, wuerde dagegen
  // den nach einem Wiederherstellen frisch von der Datenbank gelesenen Inhalt
  // (neue initialHtml/initialYdocState-Props) nie sichtbar machen, weil der
  // Editor seinen eigenen Zustand nur beim allerersten Rendern initialisiert.
  const [editorReloadToken, setEditorReloadToken] = useState(0);
  // Merkt sich, auf welche Notiz gerade ein Versions-Wiederherstellen wartet,
  // UND den updated_at-Stand von VOR dem Wiederherstellen (Task 13,
  // Fix-Runde 1: race condition beim manuellen Test gefunden).
  // restoreNoteVersion() ruft server-seitig revalidatePath() auf, aber diese
  // Server-Aktion laeuft in NoteVersionsDialog.tsx unter EINEM EIGENEN
  // useTransition -- die Server-Komponente liefert die neuen `notes` also
  // AUF EINEM EIGENEN, von hier aus nicht beobachtbaren Zeitplan nach, nicht
  // zwingend schon fertig verarbeitet, wenn der onRestored()-Callback
  // (unmittelbar nach dem await der Aktion) feuert. Ein sofortiges
  // setEditorReloadToken() in genau diesem Callback montierte den Editor
  // deshalb manchmal neu, WAEHREND `notes` noch den alten Stand traegt --
  // sichtbar geprueft: der wiederhergestellte Text erschien nicht, bis die
  // Seite komplett neu geladen wurde, obwohl die Datenbank bereits korrekt
  // war. Der Effekt unten wartet stattdessen auf das tatsaechliche Eintreffen
  // der neuen Daten (notes-Prop-Aenderung mit einem neuen updated_at fuer
  // GENAU diese Notiz), bevor er den Remount ausloest -- dadurch unabhaengig
  // von der genauen Ankunftszeit der Revalidierung immer korrekt.
  const pendingVersionRestoreRef = useRef<{ noteId: string; previousUpdatedAt: string } | null>(
    null,
  );
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const pendingRestore = pendingVersionRestoreRef.current;
    if (!pendingRestore) return;
    const note = notes.find((n) => n.id === pendingRestore.noteId);
    if (note && note.updated_at !== pendingRestore.previousUpdatedAt) {
      pendingVersionRestoreRef.current = null;
      setEditorReloadToken((n) => n + 1);
    }
  }, [notes]);

  // Loescht jemand einen Ordner-Teilbaum, verschwinden auch alle
  // Nachfahren des ausgewaehlten Ordners aus `folders` (Server-Revalidierung
  // nach der RPC in deleteNoteFolder) -- selectedFolderId selbst wurde dabei
  // aber nicht zwingend angefasst (nur ein Vorfahre wurde geloescht, nicht
  // zwingend der ausgewaehlte Ordner). Ohne diese Pruefung bliebe die
  // Notizliste auf einem Ordner "haengen", der gerade unter ihr weggeloescht
  // wurde -- sichtbar als stiller Leerzustand statt des Hinweises, links
  // einen Ordner auszuwaehlen.
  const activeFolderId = useMemo(() => {
    if (selectedFolderId === null) return null;
    const stillLive = folders.some((f) => f.id === selectedFolderId && f.deleted_at === null);
    return stillLive ? selectedFolderId : null;
  }, [folders, selectedFolderId]);

  // Design-Dokument, Abschnitt "Grundmodell": der Ordner regiert seinen
  // Inhalt, auch fremden. Liegt eine Notiz in einem Ordner, der nicht der
  // aktuellen Person gehoert, muss das beim Bearbeiten sichtbar sein -- ein
  // Ordner ohne owner_id (z. B. waehrend eines Eigentuemerwechsels) loest
  // bewusst KEINEN Hinweis aus, weil sich "gehoert wem" dann nicht sinnvoll
  // beantworten laesst.
  const activeFolderOwnerId = useMemo(
    () => folders.find((f) => f.id === activeFolderId)?.owner_id ?? null,
    [folders, activeFolderId],
  );
  const foreignFolderOwnerName = useMemo(() => {
    if (!activeFolderOwnerId || activeFolderOwnerId === currentUserId) return null;
    // Faellt NIEMALS auf die rohe UUID zurueck (Review-Runde 1, Important):
    // folderOwnerNames stammt aus einer RLS-gebundenen profiles-Abfrage
    // (page.tsx) -- eine fuer die aktuelle Person unlesbare Zeile ist
    // realistisch, und "Dieser Ordner gehoert 3f2a...-..." sagt niemandem,
    // wem der Ordner gehoert. Ein neutraler, uebersetzter Text stattdessen.
    return folderOwnerNames[activeFolderOwnerId] ?? t("notes.editor.foreignFolderOwnerUnknown");
  }, [activeFolderOwnerId, currentUserId, folderOwnerNames, t]);

  const run = (fn: () => Promise<{ ok: true } | { ok: true; id: string } | { ok: false; error: string }>) => {
    setErrorMessage(null);
    startTransition(() => {
      void fn().then((result) => {
        if (!result.ok) setErrorMessage(notesErrorMessage(t, result.error));
      });
    });
  };

  const createNoteMaybeLinked = async (folderId: string, title?: string) => {
    const result = await createNote({
      folderId,
      ...(title ? { title } : {}),
    });
    if (result.ok && linkScope) {
      const link = await createNoteLink({
        noteId: result.id,
        entityType: linkScope.entityType,
        entityId: linkScope.entityId,
      });
      if (!link.ok) return link;
    }
    return result;
  };

  useAtlasCreateQuery(canWrite, (prefill) => {
    if (atlasNoteCreateLock) return;
    const folderId =
      selectedFolderId ?? folders.find((folder) => folder.deleted_at === null)?.id ?? null;
    if (!folderId) return;
    atlasNoteCreateLock = true;
    run(async () => {
      const result = await createNoteMaybeLinked(folderId, prefill.title);
      if (result.ok) {
        setSelectedFolderId(folderId);
        setSelectedNoteId(result.id);
        window.setTimeout(() => {
          atlasNoteCreateLock = false;
        }, 1500);
      } else {
        atlasNoteCreateLock = false;
      }
      return result;
    });
  });

  useAreaCreateActionBridge("wiki.note", () => {
    if (linkScope || !canWrite) return;
    const folderId =
      selectedFolderId ?? folders.find((folder) => folder.deleted_at === null)?.id ?? null;
    if (!folderId) return;
    run(async () => {
      const result = await createNote({ folderId });
      if (result.ok) {
        setSelectedFolderId(folderId);
        setSelectedNoteId(result.id);
      }
      return result;
    });
  });
  useAreaCreateActionBridge("wiki.folder", () => {
    if (linkScope || !canWrite) return;
    setCreateFolderDraft({
      parentId: null,
      scope: "personal",
    });
  });
  useAreaCreateActionBridge("projekte.note", () => {
    if (!linkScope || !canWrite) return;
    const folderId =
      selectedFolderId ?? folders.find((folder) => folder.deleted_at === null)?.id ?? null;
    run(async () => {
      const result = await createNoteAndLink({
        entityType: linkScope.entityType,
        entityId: linkScope.entityId,
        ...(folderId ? { folderId } : {}),
      });
      if (result.ok) {
        if (folderId) setSelectedFolderId(folderId);
        setSelectedNoteId(result.noteId);
      }
      return result.ok ? { ok: true, id: result.noteId } : result;
    });
  });

  const createNoteInFolder = (folderId: string) => {
    run(async () => {
      const result = await createNoteMaybeLinked(folderId);
      if (result.ok) {
        setSelectedFolderId(folderId);
        setSelectedNoteId(result.id);
      }
      return result;
    });
  };

  function selectSection(id: string) {
    const next: NotesSection = id === "designbook" ? "designbook" : "notes";
    setSection(next);
    if (next === "designbook") setDesignbookMounted(true);
    if (embedded) return;
    const params = new URLSearchParams(searchParams.toString());
    if (next === "designbook") params.set("section", "designbook");
    else params.delete("section");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }

  const explorerLocation: WikiExplorerLocation = showTrash
    ? { kind: "trash" }
    : activeFolderId
      ? { kind: "folder", folderId: activeFolderId }
      : explorerScope
        ? { kind: "scope", scope: explorerScope }
        : { kind: "root" };

  const openExplorerLocation = (next: WikiExplorerLocation) => {
    setSelectedNoteId(null);
    if (next.kind === "root") {
      setShowTrash(false);
      setExplorerScope(null);
      setSelectedFolderId(null);
      return;
    }
    if (next.kind === "trash") {
      setShowTrash(true);
      setSelectedNoteId(null);
      setSelectedFolderId(null);
      return;
    }
    if (next.kind === "scope") {
      setShowTrash(false);
      setExplorerScope(next.scope);
      setSelectedFolderId(null);
      return;
    }
    setShowTrash(false);
    const folder = folders.find((row) => row.id === next.folderId);
    if (folder) setExplorerScope(folder.scope);
    setSelectedFolderId(next.folderId);
  };

  const designbookActive = !embedded && section === "designbook";

  const openNotePane = (() => {
    if (!selectedNoteId) return null;
    const note = notes.find((n) => n.id === selectedNoteId);
    if (!note) return null;
    const isTrashed = note.deleted_at !== null;
    const noteCanWrite = canWrite && !isTrashed;
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {isTrashed ? (
          <p className="text-xs text-muted-foreground">{t("notes.trash.editingDisabledHint")}</p>
        ) : null}
        <NoteEditor
          key={`${note.id}:${editorReloadToken}`}
          noteId={note.id}
          editorKind={note.editor_kind}
          initialHtml={note.content_html}
          initialTitle={note.title}
          initialYdocState={note.ydoc_state}
          canWrite={noteCanWrite}
          foreignFolderOwnerName={foreignFolderOwnerName}
          attachments={attachments.filter((a) => a.note_id === note.id)}
          onOpenVersions={() => setVersionsNoteId(note.id)}
          onMoveToTrash={
            canWrite && !isTrashed
              ? () =>
                  run(async () => {
                    const result = await deleteNote({ noteId: note.id });
                    if (result.ok) {
                      setSelectedNoteId(null);
                    }
                    return result;
                  })
              : undefined
          }
          trashPending={pending}
          showHeaderLinkAction
          omitEntityLink={linkScope}
        />
        <NoteVersionsDialog
          noteId={note.id}
          open={versionsNoteId === note.id}
          canWrite={noteCanWrite}
          onClose={() => setVersionsNoteId(null)}
          onRestored={() => {
            pendingVersionRestoreRef.current = {
              noteId: note.id,
              previousUpdatedAt: note.updated_at,
            };
          }}
        />
      </div>
    );
  })();

  const openNoteTitle = (() => {
    if (!selectedNoteId) return null;
    const note = notes.find((n) => n.id === selectedNoteId);
    if (!note) return null;
    return note.title.trim().length > 0 ? note.title : t("notes.untitled");
  })();

  return (
    <div
      ref={notesShellRef}
      data-notes-section={designbookActive ? "designbook" : "notes"}
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 shadow-none",
        designbookActive ? "bg-[var(--shell-main-bg)]" : "bg-[var(--shell-card-bg)]",
      )}
    >
      {embedded ? null : (
        <ContextTabs
          placement="shell"
          ariaLabel={t("notes.sections.aria")}
          tabs={[
            { id: "notes", label: t("notes.sections.notes") },
            { id: "designbook", label: t("notes.sections.designbook") },
          ]}
          activeTab={designbookActive ? "designbook" : "notes"}
          onTabChange={selectSection}
        />
      )}
      {designbookMounted ? (
        <div className={designbookActive ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
          <DesignbookPane boards={boards} canWrite={canWrite} active={designbookActive} />
        </div>
      ) : null}
      {designbookActive ? null : (
        <>
          {errorMessage ? (
            <p role="alert" className="mb-3 shrink-0 text-sm text-destructive">
              {errorMessage}
            </p>
          ) : null}
          <NotesFolderExplorer
          folders={folders}
          notes={notes}
          location={explorerLocation}
          query={searchParams.get("q") ?? ""}
          rootLabel={embedded ? t("notes.tree.wikiTrail") : t("notes.title")}
          canWrite={canWrite}
          pending={pending}
          noteTitle={openNoteTitle}
          detail={openNotePane}
          onOpenScope={(scope) => openExplorerLocation({ kind: "scope", scope })}
          onOpenFolder={(folderId) => openExplorerLocation({ kind: "folder", folderId })}
          onOpenNote={(noteId) => {
            const note = notes.find((row) => row.id === noteId);
            if (note) {
              const scope = folders.find((folder) => folder.id === note.folder_id)?.scope;
              if (scope) setExplorerScope(scope);
              setSelectedFolderId(note.folder_id);
            }
            setShowTrash(false);
            openNote(noteId);
          }}
          onOpenTrash={() => openExplorerLocation({ kind: "trash" })}
          onOpenLocation={openExplorerLocation}
          onCreateFolder={(parentId, scope) => {
            setExplorerScope(scope);
            setCreateFolderDraft({ parentId, scope });
          }}
          onCreateNote={createNoteInFolder}
          onRenameFolder={(folderId) => setRenameFolderId(folderId)}
          onDeleteFolder={(folderId) =>
            run(async () => {
              const result = await deleteNoteFolder({ folderId });
              if (result.ok && selectedFolderId === folderId) setSelectedFolderId(null);
              return result;
            })
          }
          onLinkFolder={(folderId) => setLinkSubject({ kind: "folder", id: folderId })}
          onShareFolder={(folderId) => setShareSubject({ kind: "folder", id: folderId })}
          onLinkNote={(noteId) => setLinkSubject({ kind: "note", id: noteId })}
          onShareNote={(noteId) => setShareSubject({ kind: "note", id: noteId })}
          onDeleteNote={(noteId) =>
            run(async () => {
              const result = await deleteNote({ noteId });
              if (result.ok && selectedNoteId === noteId) setSelectedNoteId(null);
              return result;
            })
          }
          onRestoreFolder={(folderId) => run(() => restoreNoteFolder({ folderId }))}
          onRestoreNote={(noteId) => run(() => restoreNote({ noteId }))}
        />
        </>
      )}
      <NotePromptDialog
        open={createFolderDraft !== null}
        title={
          createFolderDraft?.parentId
            ? t("notes.tree.newSubfolder")
            : t("notes.tree.newFolder")
        }
        initialValue=""
        onSubmit={(name) => {
          const draft = createFolderDraft;
          if (!draft) return;
          run(async () => {
            const result = await createNoteFolder({
              parentId: draft.parentId,
              scope: draft.scope,
              name,
            });
            if (result.ok) {
              if (linkScope) {
                const link = await createFolderLink({
                  folderId: result.id,
                  entityType: linkScope.entityType,
                  entityId: linkScope.entityId,
                });
                if (!link.ok) return link;
              }
              setExplorerScope(draft.scope);
              setSelectedFolderId(result.id);
              setSelectedNoteId(null);
            }
            return result;
          });
        }}
        onClose={() => setCreateFolderDraft(null)}
      />
      <NotePromptDialog
        open={renameFolderId !== null}
        title={t("notes.tree.renameTitle")}
        initialValue={folders.find((f) => f.id === renameFolderId)?.name ?? ""}
        onSubmit={(name) => {
          const folderId = renameFolderId;
          if (folderId) run(() => renameNoteFolder({ folderId, name }));
        }}
        onClose={() => setRenameFolderId(null)}
      />
      <NoteLinkDialog
        open={linkSubject !== null}
        subject={linkSubject}
        onClose={() => setLinkSubject(null)}
        onLinked={() => {
          setLinkSubject(null);
          reloadLinkedSubjects();
        }}
      />
      <NotesShareDialog
        open={shareSubject !== null}
        subject={shareSubject}
        onClose={() => setShareSubject(null)}
      />
    </div>
  );
}
