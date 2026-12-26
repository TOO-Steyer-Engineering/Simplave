"use client";

import type { ReactNode } from "react";
import {
  ShellHubMenubar,
  type ShellHubMenubarItem,
} from "@/components/navigation/ShellHubMenubar";
import { cn } from "@/lib/utils";

type ShellHubHeaderBarProps = {
  title: ReactNode;
  items: ShellHubMenubarItem[];
  pathname: string | null;
  /** Rechts im Header (z. B. Filter, Aktionen) — optionaler Ausgleich für Zentrierung. */
  trailing?: ReactNode;
};

/**
 * Hub-Zeile in MainShellHeader: Menubar zentriert, optional trailing rechts.
 * Drei-Spalten-Grid hält die Menubar optisch in der Mitte der verfügbaren Breite.
 */
export function ShellHubHeaderBar({ items, pathname, trailing }: ShellHubHeaderBarProps) {
  return (
    <div
      className={cn(
        "grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2",
        trailing ? "gap-x-3" : "gap-x-2",
      )}
    >
      <div className="min-w-0" aria-hidden />
      <ShellHubMenubar items={items} pathname={pathname} className="justify-self-center" />
      <div
        className={cn(
          "flex min-w-0 items-center justify-end gap-2",
          !trailing && "pointer-events-none invisible min-h-px",
        )}
        aria-hidden={!trailing}
      >
        {trailing}
      </div>
    </div>
  );
}
