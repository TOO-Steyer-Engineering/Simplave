"use client";

import * as React from "react";

import { useIsMobile } from "@/hooks/use-mobile";
import {
  LIST_BROWSE_TABLE_SLOT_CLASS,
  LIST_BROWSE_TABLE_SLOT_MOBILE_CLASS,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

export const BrowseTableLayoutContext = React.createContext(false);

export const BrowseTableSlotRefContext =
  React.createContext<React.RefObject<HTMLDivElement | null> | null>(null);

/** Wenn wahr, füllt die Browse-Tabelle die Slot-Höhe statt sich an den Inhalt zu klemmen. */
export const BrowseTableFillContext = React.createContext(false);

export function useBrowseTableLayout(): boolean {
  return React.useContext(BrowseTableLayoutContext);
}

export function useBrowseTableSlotRef(): React.RefObject<HTMLDivElement | null> | null {
  return React.useContext(BrowseTableSlotRefContext);
}

export function useBrowseTableFill(): boolean {
  return React.useContext(BrowseTableFillContext);
}

/** Flex-Slot für Browse-`AppTable`: Resthöhe im Viewport, adaptive Tabellenhöhe. */
export function ListBrowseTableSlot({
  children,
  className,
  fillAvailable = false,
}: {
  children: React.ReactNode;
  className?: string;
  /** Tabelle und Kante gehen bis an den Slot-Boden, auch bei wenigen Zeilen. */
  fillAvailable?: boolean;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  return (
    <BrowseTableLayoutContext.Provider value={true}>
      <BrowseTableSlotRefContext.Provider value={ref}>
        <BrowseTableFillContext.Provider value={fillAvailable}>
          <div
            ref={ref}
            className={cn(
              isMobile ? LIST_BROWSE_TABLE_SLOT_MOBILE_CLASS : LIST_BROWSE_TABLE_SLOT_CLASS,
              className,
            )}
          >
            {children}
          </div>
        </BrowseTableFillContext.Provider>
      </BrowseTableSlotRefContext.Provider>
    </BrowseTableLayoutContext.Provider>
  );
}
