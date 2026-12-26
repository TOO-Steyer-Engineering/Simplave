"use client";

import type { ReactNode } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

/** Rechte Create-Leiste — gleiches Hug-Muster wie Aufgabe anlegen. */
export function CreateSideSheet({ open, onOpenChange, children }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" fit="hug" className="sm:max-w-xl">
        {children}
      </SheetContent>
    </Sheet>
  );
}
