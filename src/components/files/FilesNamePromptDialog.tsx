"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Input } from "@/components/ui/input";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useI18n } from "@/i18n/I18nProvider";
import { formDialogFooterClass, formDialogFormClass } from "@/lib/ui/dialog-form-patterns";

/** Einzeilige Namenseingabe -- fuer „Neuer Ordner" und fuer „Umbenennen". */
export function FilesNamePromptDialog({
  open,
  title,
  confirmLabel,
  initialValue,
  onSubmit,
  onClose,
}: {
  open: boolean;
  title: string;
  confirmLabel: string;
  initialValue: string;
  onSubmit: (value: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  const submit = () => {
    const trimmed = value.trim();
    if (trimmed === "") return;
    onSubmit(trimmed);
    onClose();
  };

  return (
    <CreateSideSheet open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{title}</SheetTitle>
      </SheetHeader>
      <div className={formDialogFormClass}>
        <ModalDialogBody variant="form" inset="sheet">
          <Input
            value={value}
            autoFocus
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") submit();
            }}
          />
        </ModalDialogBody>
        <SheetFooter className={formDialogFooterClass}>
          <Button variant="outline" size="sm" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" onClick={submit}>
            {confirmLabel}
          </Button>
        </SheetFooter>
      </div>
    </CreateSideSheet>
  );
}
