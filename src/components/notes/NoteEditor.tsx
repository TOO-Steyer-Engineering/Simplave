"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import * as Y from "yjs";
import { History, Paperclip, Save, Trash2 } from "lucide-react";
import { NotesLinkToolbarButton } from "@/components/notes/NotesLinkToolbarButton";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  MOBILE_TAP_SECONDARY_CONTROL_CLASS,
  MOBILE_TAP_SECONDARY_ROW_CLASS,
  MOBILE_TAP_SECONDARY_TARGET_CLASS,
} from "@/lib/ui/mobile-tap";
import { PinchZoomPane } from "@/components/ui/pinch-zoom-pane";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/backup/format-bytes";
// NIEMALS @/lib/notes/note-content.server importieren -- server-only, ein
// Import von hier aus dem Client-Bundle bricht `next build`.
import {
  NOTES_TITLE_MAX_LENGTH,
  type NoteAttachmentRow,
  type NoteEditorKind,
} from "@/lib/notes/types";
import { uint8ArrayToBase64 } from "@/lib/notes/ydoc-transport";
import {
  convertLegacyNoteToBlockSuite,
  deleteNoteAttachment,
  saveNoteUpdate,
  uploadNoteAttachment,
} from "@/app/(main)/dashboard/notes/actions";
import { notesErrorMessage } from "@/lib/notes/error-messages";
import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import { useFilePreview } from "@/hooks/use-file-preview";
import { NoteLinksBar } from "@/components/notes/NoteLinksBar";
import type { ProjectWikiLinkScope } from "@/lib/notes/project-wiki-scope";
import { LegacyNoteContent } from "@/components/notes/LegacyNoteContent";

type SaveState = "idle" | "saving" | "saved" | "error";

const SAVE_DEBOUNCE_MS = 2_000;

/**
 * BlockSuite ist eine Web-Component-Sammlung, die beim blossen Laden auf
 * `customElements`/`window` zugreift -- sie darf deshalb NIE im
 * Server-Rendering landen. `ssr: false` haelt sie draussen; der dynamische
 * Import haelt die rund zwei Megabyte Editor-Code zusaetzlich aus dem Bundle
 * jeder anderen Seite heraus.
 */
const BlockSuiteNoteEditor = dynamic(
  () => import("@/components/notes/BlockSuiteNoteEditor").then((m) => m.BlockSuiteNoteEditor),
  { ssr: false },
);

export function NoteEditor({
  noteId,
  editorKind,
  initialHtml,
  initialTitle,
  initialYdocState,
  canWrite,
  foreignFolderOwnerName,
  attachments,
  onOpenVersions,
  onMoveToTrash,
  trashPending = false,
  showHeaderLinkAction = true,
  omitEntityLink = null,
}: {
  noteId: string;
  /**
   * Welches Inhaltsformat in ydoc_state liegt (Migration 20260821100000).
   * `tiptap` ist Altbestand und wird nur noch angezeigt, nicht bearbeitet.
   */
  editorKind: NoteEditorKind;
  /**
   * Serverseitig abgeleitetes HTML. Fuer eine BlockSuite-Notiz nur ein
   * Nebenprodukt (Vorschauen, Suche); fuer eine TipTap-Notiz die EINZIGE
   * Anzeigequelle -- deren Yjs-Stand kann der heutige Editor nicht mehr
   * lesen.
   */
  initialHtml: string;
  initialTitle: string;
  /** Siehe Kommentar an NoteRow.ydoc_state in @/lib/notes/types. */
  initialYdocState: string | null;
  canWrite: boolean;
  /**
   * Anhaenge DIESER Notiz, bereits von NotesClient.tsx auf note_id gefiltert.
   * Kommt aus page.tsx wie folders/notes -- nicht aus einer eigenen
   * Client-Abfrage, damit RLS die einzige Autoritaet fuer "wer sieht welchen
   * Anhang" bleibt.
   */
  attachments: NoteAttachmentRow[];
  /**
   * Anzeigename des Ordner-Eigentuemers, wenn diese Notiz in einem Ordner
   * liegt, der NICHT der aktuellen Person gehoert -- sonst null.
   *
   * Design-Dokument, Abschnitt "Grundmodell": der Ordner regiert seinen
   * Inhalt, auch fremden. Wer seine Notiz in einen fremden Ordner legt, gibt
   * damit die Kontrolle ueber deren Sichtbarkeit an den Ordner-Eigentuemer
   * ab, der sie spaeter erweitern kann. Das ist eine ausdrueckliche
   * Oberflaechen-Pflicht ("Ohne diesen Hinweis ist das Modell eine Falle"),
   * kein Fehlerzustand -- deshalb ein ruhiger, dauerhafter Hinweistext statt
   * einer Warnfarbe oder eines Dialogs.
   */
  foreignFolderOwnerName: string | null;
  onOpenVersions?: () => void;
  onMoveToTrash?: () => void;
  trashPending?: boolean;
  /** Handy: Verknüpfen nur, wenn das Detail-Pane sichtbar ist. */
  showHeaderLinkAction?: boolean;
  /** Projekt-Wiki: Eigen-Verknüpfung in der Chip-Leiste ausblenden. */
  omitEntityLink?: ProjectWikiLinkScope | null;
}) {
  const { t } = useI18n();
  const { target, openFile, close } = useFilePreview();
  const isMobile = useIsMobile();
  const tapIcon = isMobile ? MOBILE_TAP_SECONDARY_TARGET_CLASS : undefined;
  const tapRow = isMobile ? MOBILE_TAP_SECONDARY_ROW_CLASS : undefined;
  const router = useRouter();
  const [converting, setConverting] = useState(false);
  const convertStartedRef = useRef(false);

  // Nur ausdruecklich 'tiptap' ist Altbestand. Fehlt editor_kind (alte
  // Antwort ohne die Spalte, oder eine frische Notiz), oeffnet der
  // BlockSuite-Editor -- sonst waere jede unbestimmte Notiz sofort
  // eingefroren und man koennte nichts mehr schreiben.
  const isLegacy = editorKind === "tiptap";
  const editable = canWrite && !isLegacy;

  const [noteLinkDialogOpen, setNoteLinkDialogOpen] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  // Eigene Transition fuer das Loeschen eines Anhangs -- unabhaengig von
  // isSavingRef/persist(), weil ein Anhang-Loeschen den Editor-Inhalt selbst
  // nicht beruehrt. deletingId sperrt gezielt NUR die Schaltflaeche der
  // Zeile, die gerade geloescht wird.
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [, startDeleteTransition] = useTransition();

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attachInputRef = useRef<HTMLInputElement | null>(null);
  // Nur nach einer TATSAECHLICHEN Aenderung des Titelfelds persistieren:
  // ohne diesen Merker schickte jedes Fokussieren und Verlassen des leeren
  // Titelfelds den lokalen Anfangszustand ("") explizit mit -- und
  // ueberschrieb damit einen Titel, den der Server inzwischen (z. B. per
  // deriveNoteTitle aus dem Text) selbst gesetzt hatte.
  const titleDirtyRef = useRef(false);
  const isSavingRef = useRef(false);
  const rerunNeededRef = useRef(false);
  const rerunTitleRef = useRef<string | undefined>(undefined);

  /**
   * Der Y.Doc gehoert jetzt der BlockSuite-Komponente (sie erzeugt ihn ueber
   * ihre DocCollection und hydriert ihn aus initialYdocState) und wird von
   * dort per onDocReady hereingereicht. Speichern, Entprellen und die
   * Zustandsvektor-Buchhaltung bleiben dagegen hier -- unveraendert aus der
   * TipTap-Fassung uebernommen, weil an dieser Mechanik nichts
   * editorspezifisch ist.
   */
  const ydocRef = useRef<Y.Doc | null>(null);
  /**
   * Zustandsvektor zum Zeitpunkt des letzten ERFOLGREICHEN Speicherns -- der
   * Server bekommt bei jedem persist() nur das Delta seitdem, nicht den
   * gesamten Y.Doc erneut.
   */
  const syncedVectorRef = useRef<Uint8Array | undefined>(undefined);

  const handleDocReady = useCallback((
    doc: Y.Doc | null,
    meta?: { hydratedFromServer: boolean },
  ) => {
    ydocRef.current = doc;
    // Nur wenn der Blockbaum schon auf dem Server lag, ist der lokale
    // Zustandsvektor der gespeicherte Stand -- persist() darf dann ein
    // Delta schicken. Ein lokal frisch angelegter Baum (neue Notiz, oder
    // Wiederherstellung nach einem Stand ohne Seitenwurzel) muss einmal
    // komplett hoch, sonst speichert applyNoteUpdate(null, delta) ein
    // Y.Doc ohne affine:page und der Editor bricht beim nächsten Öffnen ab.
    syncedVectorRef.current =
      doc && meta?.hydratedFromServer ? Y.encodeStateVector(doc) : undefined;
  }, []);

  const persist = useCallback(
    // `explicitTitle` bleibt undefined fuer jedes reine Inhalts-Speichern
    // (Debounce nach Tippen, "Jetzt speichern"). Nur der Titel-onBlur unten
    // ruft mit einem echten String auf: saveNoteUpdate() unterscheidet
    // ausdruecklich zwischen "kein title-Feld mitgeschickt" (Server behaelt
    // den vorhandenen Titel oder leitet ihn aus dem Text ab) und "title
    // explizit mitgeschickt" (wird uebernommen, auch wenn leer).
    async (explicitTitle?: string) => {
      const ydoc = ydocRef.current;
      if (!ydoc || !editable) return;

      if (isSavingRef.current) {
        // Serialisiert: Debounce-Timer, Titel-onBlur, "Jetzt speichern" und
        // attach()s abschliessendes persist() koennen alle unabhaengig
        // voneinander feuern, und ein Hin- und Zurueck zum Server dauert
        // leicht laenger als die Luecke zwischen zwei solchen Ausloesern.
        // Zwei GLEICHZEITIG laufende persist()-Aufrufe wuerden den
        // Zustandsvektor durcheinanderbringen -- deshalb hier nur vormerken
        // und nach Abschluss GENAU EINMAL nachholen.
        rerunNeededRef.current = true;
        if (explicitTitle !== undefined) rerunTitleRef.current = explicitTitle;
        return;
      }

      isSavingRef.current = true;
      setSaveState("saving");
      setSaveError(null);

      try {
        // Zustandsvektor SOFORT einfrieren, nicht nach dem Warten auf die
        // Serverantwort: `syncedVectorRef.current` muss exakt den Stand
        // markieren, der in DIESEM Aufruf verschickt wird -- nicht den Stand
        // von `ydoc`, wenn die (asynchrone) Antwort eintrifft. Andernfalls
        // wuerden zukuenftige Diffs Clock-Bereiche ueberspringen, die nie
        // beim Server ankamen: die Notiz waere ab dann fuer Yjs
        // unwiederbringlich eingefroren (der uebersprungene Teil landet in
        // Yjs' internem `pendingStructs` und faellt aus jedem weiteren
        // encodeStateAsUpdate() heraus), waehrend die Anzeige weiterhin
        // "Gespeichert" zeigt.
        const sentVector = Y.encodeStateVector(ydoc);
        const update = Y.encodeStateAsUpdate(ydoc, syncedVectorRef.current);
        const base64 = uint8ArrayToBase64(update);

        const result = await saveNoteUpdate(
          explicitTitle === undefined
            ? { noteId, updateBase64: base64 }
            : { noteId, updateBase64: base64, title: explicitTitle },
        );
        if (result.ok) {
          setSaveState("saved");
          syncedVectorRef.current = sentVector;
        } else {
          setSaveState("error");
          setSaveError(notesErrorMessage(t, result.error));
        }
      } catch {
        // Next.js Server Actions liefern bei einem Netzwerkfehler, einem
        // 500er oder wenn die Aktion selbst wirft keine {ok:false}-Antwort,
        // sondern lehnen das Promise ab. Ohne dieses catch waere das eine
        // unhandled rejection: die Anzeige bliebe fuer immer auf "Wird
        // gespeichert …" stehen, ohne jede Meldung.
        setSaveState("error");
        setSaveError(notesErrorMessage(t, "unknown"));
      } finally {
        isSavingRef.current = false;
        if (rerunNeededRef.current) {
          rerunNeededRef.current = false;
          const queuedTitle = rerunTitleRef.current;
          rerunTitleRef.current = undefined;
          void persist(queuedTitle);
        }
      }
    },
    [editable, noteId, t],
  );

  /** Debounce-Timer leeren UND das Ergebnis tatsaechlich verschicken, statt es nur zu verwerfen. */
  const flushPendingSave = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
      void persist();
    }
  }, [persist]);

  /**
   * Wird von der BlockSuite-Komponente bei jeder Dokumentaenderung gerufen.
   * Den Handle IM Callback wieder auf null setzen: sonst bliebe
   * `timer.current` nach einem normal abgelaufenen Speichern ein
   * "abgelaufener", aber weiterhin wahrer Handle -- beforeunload wuerde
   * danach bei jeder Navigation das native "Seite verlassen?"-Dialogfeld
   * zeigen, und jeder Notizwechsel ein ueberfluessiges Speichern ausloesen.
   */
  const scheduleSave = useCallback(() => {
    if (!editable) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void persist();
    }, SAVE_DEBOUNCE_MS);
  }, [editable, persist]);

  useEffect(() => {
    // Ein noch laufender Debounce-Timer darf beim Abhaengen nicht einfach
    // verworfen werden: NotesClient.tsx remountet diesen Editor ueber
    // `key={note.id}`, sobald eine andere Notiz angeklickt wird -- ohne
    // Flush waere jeder innerhalb der Debounce-Frist getippte Text
    // kommentarlos weg.
    return () => flushPendingSave();
  }, [flushPendingSave]);

  useEffect(() => {
    // Tab-Wechsel/-Schliessen und das Verlassen der Seite loesen KEIN
    // Unmount dieser Komponente aus -- dafuer zusaetzlich diese beiden
    // Ereignisse.
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushPendingSave();
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      flushPendingSave();
      // Eine Server Action kann waehrend eines echten Tab-Schliessens nicht
      // garantiert zu Ende laufen (kein sendBeacon-Pfad fuer Server
      // Actions) -- die einzige ehrliche Absicherung ist, die Person ueber
      // das native Dialogfeld selbst entscheiden zu lassen.
      if (timer.current || isSavingRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [flushPendingSave]);

  useEffect(() => {
    if (!isLegacy || !canWrite || convertStartedRef.current) return;
    convertStartedRef.current = true;
    setConverting(true);
    void convertLegacyNoteToBlockSuite({ noteId })
      .then((result) => {
        if (!result.ok) {
          setSaveState("error");
          setSaveError(notesErrorMessage(t, result.error));
          setConverting(false);
          convertStartedRef.current = false;
          return;
        }
        router.refresh();
      })
      .catch(() => {
        setSaveState("error");
        setSaveError(notesErrorMessage(t, "unknown"));
        setConverting(false);
        convertStartedRef.current = false;
      });
  }, [isLegacy, canWrite, noteId, router, t]);

  const attach = useCallback(
    async (file: File) => {
      setAttachError(null);
      const formData = new FormData();
      formData.set("noteId", noteId);
      formData.set("file", file);

      let result: Awaited<ReturnType<typeof uploadNoteAttachment>>;
      try {
        result = await uploadNoteAttachment(formData);
      } catch {
        setAttachError(notesErrorMessage(t, "unknown"));
        return;
      }
      if (!result.ok) {
        setAttachError(notesErrorMessage(t, result.error));
        return;
      }
      // Kein automatisches Einfuegen ins Dokument mehr (der TipTap-Editor
      // setzte hier ein <img> in den Text): im BlockSuite-Editor fuegt man
      // ein Bild direkt ein -- es landet dann ueber die Blob-Route bei der
      // Notiz. Der Anhang bleibt der Weg fuer Dateien, die als Datei
      // gemeint sind (PDF, Tabellen, Archive) und erscheint in der Liste
      // unten.
    },
    [noteId, t],
  );

  const handleDeleteAttachment = useCallback(
    (attachmentId: string) => {
      setAttachError(null);
      setDeletingId(attachmentId);
      startDeleteTransition(() => {
        void deleteNoteAttachment({ attachmentId })
          .then((result) => {
            // Kein optimistisches Entfernen: die Liste kommt als Prop aus
            // page.tsx, und deleteNoteAttachment ruft serverseitig
            // revalidatePath() auf -- der geloeschte Eintrag verschwindet,
            // sobald die neuen Props eintreffen.
            if (!result.ok) setAttachError(notesErrorMessage(t, result.error));
          })
          .catch(() => {
            setAttachError(notesErrorMessage(t, "unknown"));
          })
          .finally(() => setDeletingId(null));
      });
    },
    [t],
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      <div className="relative flex min-w-0 flex-wrap items-center gap-1.5 py-0.5">
        <Input
          type="text"
          value={title}
          maxLength={NOTES_TITLE_MAX_LENGTH}
          disabled={!editable}
          onChange={(e) => {
            setTitle(e.target.value);
            titleDirtyRef.current = true;
          }}
          onBlur={() => {
            if (!titleDirtyRef.current) return;
            titleDirtyRef.current = false;
            void persist(title);
          }}
          placeholder={t("notes.titlePlaceholder")}
          className={cn(
            "relative z-10 min-w-[6rem] flex-1 px-2 font-medium focus-visible:ring-inset",
            isMobile
              ? cn(
                  MOBILE_TAP_SECONDARY_CONTROL_CLASS,
                  "rounded-[5px] border-[var(--color-divider,var(--shell-border-subtle))] bg-transparent",
                )
              : "h-7 min-h-7",
          )}
        />
        <span
          aria-live="polite"
          className="hidden shrink-0 text-xs text-muted-foreground sm:inline"
        >
          {saveState === "saving"
            ? t("notes.saveState.saving")
            : saveState === "saved"
              ? t("notes.saveState.saved")
              : saveState === "error"
                ? t("notes.saveState.error")
                : ""}
        </span>
        {editable ? (
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            className={tapIcon}
            aria-label={t("notes.saveNow")}
            onClick={() => void persist()}
          >
            <Save />
          </Button>
        ) : null}
        {canWrite ? (
          <>
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              className={tapIcon}
              aria-label={t("notes.attachments.add")}
              onClick={() => attachInputRef.current?.click()}
            >
              <Paperclip />
            </Button>
            <input
              ref={attachInputRef}
              type="file"
              tabIndex={-1}
              aria-hidden="true"
              className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void attach(file);
                e.target.value = "";
              }}
            />
          </>
        ) : null}
        {canWrite && showHeaderLinkAction && isMobile ? (
          <NotesLinkToolbarButton
            label={t("notes.links.add")}
            onClick={() => setNoteLinkDialogOpen(true)}
          />
        ) : null}
        {onOpenVersions ? (
          <Button
            type="button"
            size={isMobile ? "icon-sm" : "sm"}
            variant="outline"
            className={cn("shrink-0", isMobile ? tapIcon : tapRow)}
            aria-label={isMobile ? t("notes.versions.open") : undefined}
            onClick={onOpenVersions}
          >
            {isMobile ? <History /> : t("notes.versions.open")}
          </Button>
        ) : null}
        {onMoveToTrash ? (
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            className={tapIcon}
            disabled={trashPending}
            aria-label={t("notes.trash.moveToTrash")}
            onClick={onMoveToTrash}
          >
            <Trash2 />
          </Button>
        ) : null}
      </div>
      {saveError ? (
        <p role="alert" className="text-xs text-destructive">
          {saveError}
        </p>
      ) : null}
      {attachError ? (
        <p role="alert" className="text-xs text-destructive">
          {attachError}
        </p>
      ) : null}
      {foreignFolderOwnerName ? (
        <p className="text-xs text-muted-foreground">
          {t("notes.editor.foreignFolderHint", { owner: foreignFolderOwnerName })}
        </p>
      ) : null}
      <NoteLinksBar
        noteId={noteId}
        canWrite={canWrite}
        showHeaderAction={showHeaderLinkAction}
        omitEntityLink={omitEntityLink}
        dialogOpen={isMobile && showHeaderLinkAction ? noteLinkDialogOpen : undefined}
        onDialogOpenChange={
          isMobile && showHeaderLinkAction ? setNoteLinkDialogOpen : undefined
        }
      />

      <PinchZoomPane className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[2px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] max-md:min-h-[12rem]">
        {isLegacy ? (
          converting ? (
            <p className="p-4 text-sm text-muted-foreground">{t("notes.editor.converting")}</p>
          ) : (
            <LegacyNoteContent html={initialHtml} />
          )
        ) : (
          <BlockSuiteNoteEditor
            noteId={noteId}
            initialYdocState={initialYdocState}
            canWrite={editable}
            onDocReady={handleDocReady}
            onChange={scheduleSave}
          />
        )}
      </PinchZoomPane>

      {/*
        Zeigt ALLE Anhaenge -- bewusst unabhaengig von canWrite sichtbar (auch
        eine Person mit blossem Leserecht soll sehen und oeffnen koennen, was
        an der Notiz haengt), nur die Loeschen-Schaltflaeche ist an canWrite
        gekoppelt, genau wie der "Anhang hinzufuegen"-Knopf oben.
      */}
      <details data-note-attachments className="group min-w-0 shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))]">
        <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
          {t("notes.attachments.title")}
          <span className="ml-1 font-normal">({attachments.length})</span>
        </summary>
        <div className="mt-1 flex min-w-0 flex-col gap-1">
          {attachments.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("notes.attachments.empty")}</p>
          ) : (
            <ul className="divide-y">
              {attachments.map((attachment) => (
                <li key={attachment.id} className="flex items-center gap-2 py-1.5 text-sm">
                  {/* Zeigt in jedem Fall auf die rechtepruefende
                      Auslieferungsroute, nie auf einen direkten oder
                      signierten Speicher-Link. */}
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left hover:underline"
                    onClick={() => {
                      const href = `/api/notes/attachments/${attachment.id}`;
                      openFile({
                        fileName: attachment.file_name,
                        sizeBytes: attachment.size_bytes,
                        previewHref: href,
                        downloadHref: href,
                      });
                    }}
                  >
                    {attachment.file_name}
                  </button>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatBytes(attachment.size_bytes)}
                  </span>
                  {canWrite ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={deletingId === attachment.id}
                      onClick={() => handleDeleteAttachment(attachment.id)}
                    >
                      {deletingId === attachment.id
                        ? t("notes.attachments.removing")
                        : t("notes.attachments.remove")}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>
      <FilesPreviewDialog
        fileName={target?.fileName ?? null}
        sizeBytes={target?.sizeBytes}
        previewHref={target?.previewHref ?? ""}
        downloadHref={target?.downloadHref ?? ""}
        onClose={close}
      />
    </div>
  );
}
