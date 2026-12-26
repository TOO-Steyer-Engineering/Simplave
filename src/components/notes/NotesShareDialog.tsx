"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";
import {
  deleteNoteShare,
  listNoteShareCandidates,
  listNoteShares,
  upsertNoteShare,
  type NoteShareListItem,
  type NoteSharePerson,
} from "@/app/(main)/dashboard/notes/actions";
import { notesErrorMessage } from "@/lib/notes/error-messages";

export type NotesShareSubject = { kind: "folder" | "note"; id: string };

export function NotesShareDialog({
  open,
  subject,
  onClose,
}: {
  open: boolean;
  subject: NotesShareSubject | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [people, setPeople] = useState<NoteSharePerson[]>([]);
  const [shares, setShares] = useState<NoteShareListItem[]>([]);
  const [granteeId, setGranteeId] = useState("");
  const [permission, setPermission] = useState<"read" | "write">("read");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !subject) return;
    let cancelled = false;
    setError(null);
    void Promise.all([
      listNoteShareCandidates(),
      listNoteShares({ targetType: subject.kind, targetId: subject.id }),
    ]).then(([cand, existing]) => {
      if (cancelled) return;
      if (cand.ok) setPeople(cand.people);
      else setError(notesErrorMessage(t, cand.error));
      if (existing.ok) setShares(existing.shares);
      else setError(notesErrorMessage(t, existing.error));
    });
    return () => {
      cancelled = true;
    };
  }, [open, subject, t]);

  async function addShare() {
    if (!subject || !granteeId) return;
    setBusy(true);
    setError(null);
    const result = await upsertNoteShare({
      targetType: subject.kind,
      targetId: subject.id,
      granteeUserId: granteeId,
      permission,
    });
    setBusy(false);
    if (!result.ok) {
      setError(notesErrorMessage(t, result.error));
      return;
    }
    const existing = await listNoteShares({ targetType: subject.kind, targetId: subject.id });
    if (existing.ok) setShares(existing.shares);
    setGranteeId("");
  }

  async function removeShare(shareId: string) {
    setBusy(true);
    setError(null);
    const result = await deleteNoteShare({ shareId });
    setBusy(false);
    if (!result.ok) {
      setError(notesErrorMessage(t, result.error));
      return;
    }
    setShares((prev) => prev.filter((s) => s.id !== shareId));
  }

  const sharedIds = new Set(shares.map((s) => s.granteeId).filter(Boolean));
  const available = people.filter((p) => !sharedIds.has(p.id));

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className={formDialogContentClass} open={open}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("notes.share.title")}</DialogTitle>
        </DialogHeader>
        <ModalDialogBody variant="form">
          <p className="text-sm text-muted-foreground">{t("notes.share.hint")}</p>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <NativeSelect value={granteeId} onChange={(e) => setGranteeId(e.target.value)}>
              <option value="">{t("notes.share.personPlaceholder")}</option>
              {available.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={permission}
              onChange={(e) => setPermission(e.target.value === "write" ? "write" : "read")}
            >
              <option value="read">{t("notes.share.permissionRead")}</option>
              <option value="write">{t("notes.share.permissionWrite")}</option>
            </NativeSelect>
            <Button type="button" size="sm" disabled={busy || !granteeId} onClick={() => void addShare()}>
              {t("notes.share.add")}
            </Button>
          </div>
          {shares.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("notes.share.empty")}</p>
          ) : (
            <ul className="divide-y rounded-lg border border-[var(--shell-border-subtle)]">
              {shares.map((share) => (
                <li key={share.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0 truncate">
                    {share.granteeLabel} ·{" "}
                    {share.permission === "write"
                      ? t("notes.share.permissionWrite")
                      : t("notes.share.permissionRead")}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => void removeShare(share.id)}
                  >
                    {t("notes.share.remove")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </ModalDialogBody>
        <DialogFooter className={formDialogFooterClass}>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("notes.cancel")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
