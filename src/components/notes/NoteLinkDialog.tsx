"use client";

import { useEffect, useState, useTransition } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { notesErrorMessage } from "@/lib/notes/error-messages";
import { NOTE_LINK_ENTITY_TYPES_SELECT_ORDER, type NoteLinkEntityType } from "@/lib/notes/note-link-types";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFooterClass,
  formDialogFormClass,
} from "@/lib/ui/dialog-form-patterns";
import {
  createFolderLink,
  createNoteLink,
  searchNoteLinkCandidates,
} from "@/app/(main)/dashboard/notes/actions";

export type NoteLinkSubject = { kind: "note" | "folder"; id: string };

export function NoteLinkDialog({
  open,
  subject,
  onClose,
  onLinked,
}: {
  open: boolean;
  subject: NoteLinkSubject | null;
  onClose: () => void;
  onLinked: () => void;
}) {
  const { t } = useI18n();
  const [entityType, setEntityType] = useState<NoteLinkEntityType>("project");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Array<{ id: string; label: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setError(null);
    startTransition(() => {
      void searchNoteLinkCandidates({ entityType, query: "" }).then((result) => {
        if (!result.ok) {
          setError(notesErrorMessage(t, result.error));
          setItems([]);
          return;
        }
        setItems(result.items);
      });
    });
  }, [open, entityType, t]);

  const runSearch = () => {
    startTransition(() => {
      void searchNoteLinkCandidates({ entityType, query }).then((result) => {
        if (!result.ok) {
          setError(notesErrorMessage(t, result.error));
          return;
        }
        setError(null);
        setItems(result.items);
      });
    });
  };

  const linkTo = (entityId: string) => {
    if (!subject) return;
    startTransition(() => {
      const request =
        subject.kind === "folder"
          ? createFolderLink({ folderId: subject.id, entityType, entityId })
          : createNoteLink({ noteId: subject.id, entityType, entityId });
      void request.then((result) => {
        if (!result.ok) {
          setError(notesErrorMessage(t, result.error));
          return;
        }
        onLinked();
      });
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("notes.links.addTitle")}</DialogTitle>
        </DialogHeader>
        <div className={formDialogFormClass}>
        <ModalDialogBody variant="form">
        <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-[8rem] flex-1 flex-col gap-1 text-xs">
            <span className="text-muted-foreground">{t("notes.links.type")}</span>
            <select
              className="h-8 rounded-[2px] border border-[var(--shell-border-subtle)] bg-transparent px-2 text-sm text-[var(--shell-text-primary)]"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value as NoteLinkEntityType)}
            >
              {NOTE_LINK_ENTITY_TYPES_SELECT_ORDER.map((type) => (
                <option key={type} value={type}>
                  {t(`notes.links.types.${type}`)}
                </option>
              ))}
            </select>
          </label>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("notes.links.searchPlaceholder")}
            onKeyDown={(e) => {
              if (e.key === "Enter") runSearch();
            }}
            className="min-w-0 flex-1"
          />
          <Button size="sm" variant="outline" disabled={pending} onClick={runSearch}>
            {t("notes.links.search")}
          </Button>
        </div>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border border-[var(--shell-border-subtle)]">
            {items.length === 0 ? (
              <li className="px-3 py-2 text-xs text-muted-foreground">{t("notes.links.noResults")}</li>
            ) : (
              items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="w-full truncate px-3 py-2 text-left text-sm hover:bg-muted/60"
                    disabled={pending || !subject}
                    onClick={() => linkTo(item.id)}
                  >
                    {item.label}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
        </ModalDialogBody>
        <DialogFooter className={formDialogFooterClass}>
          <Button variant="outline" size="sm" onClick={onClose}>
            {t("notes.cancel")}
          </Button>
        </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
