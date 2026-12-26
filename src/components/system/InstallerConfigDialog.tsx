"use client";

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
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
  formDialogContentClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";

/**
 * Footer-Slot per Portal — bewusst KEIN setState(children) in useLayoutEffect.
 * Der alte Slot-Ansatz hat React #185 ausgelöst: children ist bei jedem Render
 * eine neue Referenz → setFooter → Parent-Render → neue children → Endlosschleife.
 */
const InstallerConfigDialogFooterTargetContext = createContext<HTMLElement | null>(
  null,
);

type InstallerConfigDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  contentClassName?: string;
  bodyClassName?: string;
};

/** Fußleiste aus Kind-Komponente (z. B. SelfHostedConfigForm) in den Dialog-Shell-Footer heben. */
export function InstallerConfigDialogFooter({ children }: { children: ReactNode }) {
  const target = useContext(InstallerConfigDialogFooterTargetContext);
  if (!target) return null;
  return createPortal(children, target);
}

/** Einrichtungs-Assistent (DB/KI/n8n/Admin) — shadcn Dialog gemäß MODAL_DIALOG_PATTERN. */
export function InstallerConfigDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  contentClassName,
  bodyClassName,
}: InstallerConfigDialogProps) {
  const [portalTarget, setPortalTarget] = useState<HTMLDivElement | null>(null);
  const usePortalFooter = footer === undefined;

  return (
    <InstallerConfigDialogFooterTargetContext.Provider
      value={usePortalFooter ? portalTarget : null}
    >
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={cn(formDialogContentClass, contentClassName)} open={open}>
          <DialogHeader className="shrink-0">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <ModalDialogBody
            variant="form"
            centered={!footer && !portalTarget}
            className={cn(
              (footer || usePortalFooter) && "flex flex-col !overflow-hidden",
              bodyClassName,
            )}
          >
            {children}
          </ModalDialogBody>
          {footer ? (
            <DialogFooter className={formDialogFooterClass}>{footer}</DialogFooter>
          ) : usePortalFooter ? (
            <DialogFooter
              className={cn(
                formDialogFooterClass,
                // Leer, bis InstallerConfigDialogFooter per Portal Inhalt einfügt
                "[&:has([data-installer-footer-slot]:empty)]:hidden",
              )}
            >
              <div
                ref={setPortalTarget}
                data-installer-footer-slot
                className="flex w-full flex-wrap items-center justify-end gap-2"
              />
            </DialogFooter>
          ) : null}
        </DialogContent>
      </Dialog>
    </InstallerConfigDialogFooterTargetContext.Provider>
  );
}
