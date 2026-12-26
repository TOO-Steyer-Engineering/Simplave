"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import {
  financeViewDialogBodyOuterClass,
  modalDialogBodyInnerClass,
  modalDialogBodyScrollClass,
} from "@/lib/ui/dialog-form-patterns";

type Props = {
  children: React.ReactNode;
  className?: string;
  scrollClassName?: string;
  innerClassName?: string;
  /** false = volle Höhe ohne extra Innen-Spalte (z. B. Tabs/Bautagebuch) */
  centered?: boolean;
  variant?: "view" | "form";
  /**
   * `dialog`: nur Ring-Puffer — DialogContent hat bereits p-4.
   * `sheet`: px-4 wie SheetHeader/Footer, pb-6 wie Kalender-Compose.
   */
  inset?: "dialog" | "sheet";
};

const bodyOuterLayoutClass = "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden";
/**
 * Form-Dialoge: DialogContent hat bereits p-4.
 * Puffer muss auf der Scroll-Schicht liegen (`overflow-y-auto` clippt sonst den
 * `focus-visible:ring-3` der ersten/letzten Felder). `p-1` (4px) deckt 3px-Ring.
 * Sheet: seitlich wie Header/Footer, oben `pt-1` für denselben Ring.
 */
const formDialogBodyPaddingClass = "p-1";
const formSheetBodyPaddingClass = "px-4 pt-1 pb-6";

/**
 * Einheitlicher Modal-Body: Inhalt oben ausgerichtet, Sektionen mit Abstand, langer Inhalt scrollbar.
 */
export function ModalDialogBody({
  children,
  className,
  scrollClassName,
  innerClassName,
  centered = true,
  variant = "view",
  inset = "dialog",
}: Props) {
  const outerClass =
    variant === "form" ? bodyOuterLayoutClass : financeViewDialogBodyOuterClass;
  const formScrollPad =
    variant === "form"
      ? inset === "sheet"
        ? formSheetBodyPaddingClass
        : formDialogBodyPaddingClass
      : undefined;

  if (!centered) {
    return (
      <div className={cn(outerClass, modalDialogBodyScrollClass, formScrollPad, className)}>
        {children}
      </div>
    );
  }

  return (
    <div className={cn(outerClass, className)}>
      <div className={cn(modalDialogBodyScrollClass, formScrollPad, scrollClassName)}>
        <div className={cn(modalDialogBodyInnerClass, innerClassName)}>
          {children}
        </div>
      </div>
    </div>
  );
}
