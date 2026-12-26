"use client";

import type { FormEvent, ReactNode } from "react";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  formDialogContentClass,
  formDialogFillBodyClass,
  formDialogFillGridScrollClass,
  formDialogFillSlotClass,
  formDialogFooterClass,
  formDialogFormClass,
  formDialogGridClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
  footer: ReactNode;
  chrome?: "dialog" | "sheet";
  /** Wächst in der Rest-Höhe unter dem Feld-Raster (z. B. Beschreibung). */
  fillAfter?: ReactNode;
};

/** Form-Dialog-Shell gemäß MODAL_DIALOG_PATTERN (Referenz: ProjectCreateDialog). */
export function InventoryFormDialogShell({
  open,
  onOpenChange,
  title,
  description,
  onSubmit,
  children,
  footer,
  chrome = "dialog",
  fillAfter,
}: Props) {
  if (chrome === "sheet") {
    return (
      <CreateSideSheet open={open} onOpenChange={onOpenChange}>
        <SheetHeader className="shrink-0">
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <ModalDialogBody variant="form" inset="sheet" innerClassName="gap-4">
            {children}
          </ModalDialogBody>
          <SheetFooter className={formDialogFooterClass}>{footer}</SheetFooter>
        </form>
      </CreateSideSheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form onSubmit={onSubmit} className={formDialogFormClass}>
          {fillAfter ? (
            <div className={formDialogFillBodyClass}>
              <div className={formDialogFillGridScrollClass}>
                <div className={formDialogGridClass}>{children}</div>
              </div>
              <div className={formDialogFillSlotClass}>{fillAfter}</div>
            </div>
          ) : (
            <ModalDialogBody variant="form">{children}</ModalDialogBody>
          )}
          <DialogFooter className={formDialogFooterClass}>{footer}</DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
