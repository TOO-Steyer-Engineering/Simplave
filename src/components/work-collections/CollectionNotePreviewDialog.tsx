"use client";

import { useEffect, useState } from "react";
import { loadNotePreview } from "@/app/(main)/dashboard/notes/actions";
import { NoteEditor } from "@/components/notes/NoteEditor";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  financeViewDialogContentClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
} from "@/components/finance/FinanceViewDialogParts";
import { useI18n } from "@/i18n/I18nProvider";
import { notesErrorMessage } from "@/lib/notes/error-messages";
import type { NoteAttachmentRow, NoteRow } from "@/lib/notes/types";

export function CollectionNotePreviewDialog({
  noteId,
  href,
  onClose,
}: {
  noteId: string | null;
  href: string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [note, setNote] = useState<NoteRow | null>(null);
  const [attachments, setAttachments] = useState<NoteAttachmentRow[]>([]);
  const [canWrite, setCanWrite] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!noteId) {
      setNote(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setNote(null);
    setError(null);
    void loadNotePreview({ noteId }).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setError(notesErrorMessage(t, result.error));
        return;
      }
      setNote(result.note);
      setAttachments(result.attachments);
      setCanWrite(result.canWrite);
    });
    return () => {
      cancelled = true;
    };
  }, [noteId, t]);

  const open = noteId !== null;
  const title = note?.title.trim() || t("notes.untitled");

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className={financeViewDialogContentClass} showFullscreenButton open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">{title}</DialogDescription>
        </DialogHeader>
        <ModalDialogBody>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : !note ? (
            <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
          ) : (
            <NoteEditor
              key={note.id}
              noteId={note.id}
              editorKind={note.editor_kind}
              initialHtml={note.content_html}
              initialTitle={note.title}
              initialYdocState={note.ydoc_state}
              canWrite={canWrite && note.deleted_at === null}
              foreignFolderOwnerName={null}
              attachments={attachments}
              showHeaderLinkAction={false}
            />
          )}
        </ModalDialogBody>
        <DialogFooter className={financeViewDialogFooterClass} bleed={false}>
          <Button size="sm" nativeButton={false} render={<a href={href} />}>
            {t("notes.links.openNote")}
          </Button>
          <Button variant="outline" size="sm" onClick={onClose}>
            {t("common.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
