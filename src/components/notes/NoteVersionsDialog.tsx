"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { NotePromptDialog } from "@/components/notes/NotePromptDialog";
import { formDialogContentClass } from "@/lib/ui/dialog-form-patterns";
import type { NoteVersionRow } from "@/lib/notes/types";
import { notesErrorMessage } from "@/lib/notes/error-messages";
import {
  createNoteVersion,
  listNoteVersions,
  restoreNoteVersion,
} from "@/app/(main)/dashboard/notes/actions";

/**
 * Versionsgeschichte einer Notiz: ansehen, von Hand einen Stand sichern,
 * einen frueheren Stand wiederherstellen.
 *
 * canWrite steuert NUR die beiden schreibenden Aktionen (Version sichern,
 * Version wiederherstellen) -- die Liste selbst bleibt auch fuer eine Person
 * mit blossem Leserecht sichtbar, weil listNoteVersions() dieselbe
 * RLS-Schwelle wie das Lesen der Notiz selbst hat (siehe Kommentar an der
 * Aktion). Der Aufrufer (NotesClient.tsx) reicht ausserdem false durch,
 * solange die Notiz papierkorbiert ist -- Bearbeiten (und damit auch
 * Wiederherstellen einer Version) ist fuer eine papierkorbierte Notiz nicht
 * vorgesehen, siehe Hinweistext neben dem Editor.
 */
export function NoteVersionsDialog({
  noteId,
  open,
  canWrite,
  onClose,
  onRestored,
}: {
  noteId: string;
  open: boolean;
  canWrite: boolean;
  onClose: () => void;
  /**
   * Wird nach einem ERFOLGREICHEN Wiederherstellen aufgerufen, bevor der
   * Dialog schliesst. NotesClient.tsx nutzt das, um den Editor dieser Notiz
   * neu zu montieren (er haelt seinen Y.Doc sonst ueber die gesamte
   * Sitzung, siehe Kommentar in NoteEditor.tsx -- ohne einen erzwungenen
   * Remount wuerde der wiederhergestellte Inhalt im offenen Editor nicht
   * erscheinen).
   */
  onRestored: () => void;
}) {
  const { t } = useI18n();
  const [items, setItems] = useState<NoteVersionRow[]>([]);
  const [labelOpen, setLabelOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const reload = useCallback(() => {
    void listNoteVersions({ noteId }).then((result) => {
      if (result.ok) {
        setItems(result.items);
      } else {
        // Jeder Fehlschlag sichtbar und uebersetzt -- kein stiller
        // Leerzustand, der wie "keine Versionen vorhanden" aussieht, obwohl
        // die Abfrage eigentlich gescheitert ist (Auftragsvorgabe: dieselbe
        // Kategorie von Befund wie in Task 8/9/11/12).
        setErrorMessage(notesErrorMessage(t, result.error));
      }
    });
  }, [noteId, t]);

  useEffect(() => {
    if (open) {
      setErrorMessage(null);
      reload();
    }
  }, [open, reload]);

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("notes.versions.title")}</DialogTitle>
        </DialogHeader>

        <ModalDialogBody variant="form">
        {errorMessage ? (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage}
          </p>
        ) : null}

        {canWrite ? (
          <div className="flex flex-col gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => setLabelOpen(true)}
            >
              {t("notes.versions.saveCurrent")}
            </Button>
            {/* Auftragsvorgabe: die nicht-destruktive Natur des
                Wiederherstellens muss in der Oberflaeche stehen, damit
                niemand zoegert, es zu benutzen -- der aktuelle Stand wird vor
                jedem Ueberschreiben automatisch selbst zu einer Version. */}
            <p className="text-xs text-muted-foreground">{t("notes.versions.restoreHint")}</p>
          </div>
        ) : null}

        <NotePromptDialog
          open={labelOpen}
          title={t("notes.versions.labelTitle")}
          initialValue=""
          onSubmit={(label) =>
            startTransition(async () => {
              setErrorMessage(null);
              const result = await createNoteVersion({ noteId, label });
              if (result.ok) {
                reload();
              } else {
                setErrorMessage(notesErrorMessage(t, result.error));
              }
            })
          }
          onClose={() => setLabelOpen(false)}
        />

        <ul className="mt-1 max-h-80 divide-y overflow-y-auto">
          {items.map((version) => (
            <li key={version.id} className="flex items-center gap-2 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">
                {version.label ?? t("notes.versions.automatic")}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {new Date(version.created_at).toLocaleString()}
              </span>
              {canWrite ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      setErrorMessage(null);
                      const result = await restoreNoteVersion({ noteId, versionId: version.id });
                      if (result.ok) {
                        // Reihenfolge wichtig: der Aufrufer soll den Editor
                        // remounten koennen, BEVOR der Dialog verschwindet --
                        // sonst gibt es einen kurzen Moment, in dem der
                        // Dialog schon weg ist, der Editor aber noch den
                        // ueberschriebenen (alten) Stand zeigt.
                        onRestored();
                        onClose();
                      } else {
                        // Nicht schliessen -- die Person soll die Meldung
                        // sehen koennen, statt dass der Dialog kommentarlos
                        // zufaellt (Auftragsvorgabe: kein stiller Erfolg bei
                        // Fehlschlag).
                        setErrorMessage(notesErrorMessage(t, result.error));
                      }
                    })
                  }
                >
                  {t("notes.versions.restore")}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>

        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("notes.versions.empty")}</p>
        ) : null}
        </ModalDialogBody>
      </DialogContent>
    </Dialog>
  );
}
