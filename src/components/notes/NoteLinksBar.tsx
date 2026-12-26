"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { notesErrorMessage } from "@/lib/notes/error-messages";
import { noteLinkHref, isNoteLinkEntityType } from "@/lib/notes/note-link-types";
import { visibleNoteEntityLinks, type ProjectWikiLinkScope } from "@/lib/notes/project-wiki-scope";
import type { NoteLinkRow } from "@/lib/notes/types";
import { deleteNoteLink, listNoteLinks } from "@/app/(main)/dashboard/notes/actions";
import { NoteLinkDialog } from "@/components/notes/NoteLinkDialog";
import { NotesLinkToolbarButton } from "@/components/notes/NotesLinkToolbarButton";

export function NoteLinksBar({
  noteId,
  canWrite,
  showHeaderAction = true,
  omitEntityLink = null,
  dialogOpen: dialogOpenProp,
  onDialogOpenChange,
}: {
  noteId: string;
  canWrite: boolean;
  showHeaderAction?: boolean;
  /** Projekt-Wiki: diese Eigen-Verknüpfung nicht als Chip zeigen. */
  omitEntityLink?: ProjectWikiLinkScope | null;
  /** Optional von der Editor-Zeile gesteuert (Phone: nicht im Dock). */
  dialogOpen?: boolean;
  onDialogOpenChange?: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const [links, setLinks] = useState<NoteLinkRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [internalDialogOpen, setInternalDialogOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogOpen = dialogOpenProp ?? internalDialogOpen;
  const setDialogOpen = onDialogOpenChange ?? setInternalDialogOpen;

  const reload = () => {
    startTransition(() => {
      void listNoteLinks({ noteId }).then((result) => {
        if (!result.ok) {
          setError(notesErrorMessage(t, result.error));
          return;
        }
        setError(null);
        setLinks(result.items);
      });
    });
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- noteId only
  }, [noteId]);

  const visibleLinks = visibleNoteEntityLinks(links, omitEntityLink);
  const hideBar = !error && visibleLinks.length === 0 && (isMobile || Boolean(omitEntityLink));
  const addInBar = canWrite && !isMobile;
  const toolbarControlled = dialogOpenProp !== undefined || onDialogOpenChange !== undefined;
  const showMobileInlineAction =
    canWrite && showHeaderAction && isMobile && !toolbarControlled && hideBar;

  return (
    <>
      {showMobileInlineAction ? (
        <div className="mb-2 flex justify-end">
          <NotesLinkToolbarButton
            label={t("notes.links.add")}
            onClick={() => setDialogOpen(true)}
          />
        </div>
      ) : null}
      {hideBar ? null : (
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{t("notes.links.title")}</span>
            {visibleLinks.map((link) => {
              const type = isNoteLinkEntityType(link.entity_type) ? link.entity_type : null;
              const href = type ? noteLinkHref(type, link.entity_id) : null;
              const typeLabel = type ? t(`notes.links.types.${type}`) : link.entity_type;
              const label = link.label?.trim() || typeLabel;
              return (
                <span
                  key={link.id}
                  className="inline-flex max-w-full items-center gap-1 rounded-lg border border-[var(--shell-border-subtle)] bg-muted/40 px-2 py-0.5 text-xs"
                >
                  {href ? (
                    <Link href={href} className="min-w-0 truncate hover:underline">
                      <span className="text-muted-foreground">{typeLabel}: </span>
                      {label}
                    </Link>
                  ) : (
                    <span className="min-w-0 truncate">{label}</span>
                  )}
                  {canWrite ? (
                    <button
                      type="button"
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                      disabled={pending}
                      aria-label={t("notes.links.remove")}
                      onClick={() =>
                        startTransition(() => {
                          void deleteNoteLink({ linkId: link.id }).then((result) => {
                            if (!result.ok) setError(notesErrorMessage(t, result.error));
                            else reload();
                          });
                        })
                      }
                    >
                      <X className="size-3" />
                    </button>
                  ) : null}
                </span>
              );
            })}
            {addInBar ? (
              <Button size="sm" variant="outline" className="h-7" onClick={() => setDialogOpen(true)}>
                {t("notes.links.add")}
              </Button>
            ) : null}
          </div>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      )}
      <NoteLinkDialog
        open={dialogOpen}
        subject={{ kind: "note", id: noteId }}
        onClose={() => setDialogOpen(false)}
        onLinked={() => {
          setDialogOpen(false);
          reload();
        }}
      />
    </>
  );
}
