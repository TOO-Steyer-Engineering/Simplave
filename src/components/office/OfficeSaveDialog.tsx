"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { useT } from "@/i18n/useT";
import {
  getDocumentLinkCandidates,
} from "@/app/(main)/dashboard/documents/actions";
import { DOCUMENT_REFERENCE_ENTITY_TYPES } from "@/lib/documents/platform-phase2";
import {
  formDialogContentClass,
  formDialogFooterClass,
  formDialogFormClass,
} from "@/lib/ui/dialog-form-patterns";

const SAVE_TARGETS = ["none", ...DOCUMENT_REFERENCE_ENTITY_TYPES] as const;

export type OfficeSavePayload = {
  entityType: string;
  entityId: string;
  fileName: string;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  initialFileName?: string;
  onSave: (payload: OfficeSavePayload) => void | Promise<void>;
};

export function OfficeSaveDialog({ open, onOpenChange, pending, initialFileName, onSave }: Props) {
  const t = useT();
  const [entityType, setEntityType] = useState("none");
  const [entityId, setEntityId] = useState("");
  const [fileName, setFileName] = useState(initialFileName ?? "");
  const [items, setItems] = useState<{ id: string; label: string }[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) setFileName(initialFileName ?? "");
  }, [open, initialFileName]);

  useEffect(() => {
    if (!open) return;
    if (entityType === "none") {
      setItems([]);
      setEntityId("");
      return;
    }
    let cancelled = false;
    setLoading(true);
    void getDocumentLinkCandidates(entityType).then((r) => {
      if (cancelled) return;
      setLoading(false);
      setItems(r.ok ? r.items : []);
    });
    return () => {
      cancelled = true;
    };
  }, [entityType, open]);

  const needsRecord = entityType !== "none";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={formDialogContentClass} open={open}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("office.saveDialogTitle")}</DialogTitle>
          <DialogDescription>{t("office.saveDialogHint")}</DialogDescription>
        </DialogHeader>
        <div className={formDialogFormClass}>
        <ModalDialogBody variant="form">
        <div className="grid gap-3">
          <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
            <span>{t("office.fileName")}</span>
            <Input
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              disabled={pending}
              required
              placeholder={t("office.untitled")}
            />
          </label>
          <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
            <span>{t("office.saveTo")}</span>
            <NativeSelect
              value={entityType}
              disabled={pending}
              onChange={(e) => {
                setEntityType(e.target.value);
                setEntityId("");
              }}
            >
              {SAVE_TARGETS.map((target) => (
                <option key={target} value={target}>
                  {target === "none"
                    ? t("office.targetDocuments")
                    : t(`documentsPlatform.entityTypes.${target}`)}
                </option>
              ))}
            </NativeSelect>
          </label>
          {needsRecord ? (
            <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
              <span>{t("documentsPlatform.detail.contextRecordLabel")}</span>
              <NativeSelect
                value={entityId}
                disabled={pending || loading}
                onChange={(e) => setEntityId(e.target.value)}
              >
                <option value="">
                  {loading
                    ? t("documentsPlatform.detail.candidatesLoading")
                    : t("documentsPlatform.detail.selectRecordPlaceholder")}
                </option>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
          ) : null}
        </div>
        </ModalDialogBody>
        <DialogFooter className={formDialogFooterClass}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            {t("office.close")}
          </Button>
          <Button
            type="button"
            disabled={pending || !fileName.trim() || (needsRecord && !entityId)}
            onClick={() => void onSave({ entityType, entityId, fileName: fileName.trim() })}
          >
            {pending ? t("office.saving") : t("office.save")}
          </Button>
        </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
