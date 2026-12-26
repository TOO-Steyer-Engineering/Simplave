"use client";

import * as React from "react";

import { useIsMobile } from "@/hooks/use-mobile";
import {
  LIST_BROWSE_PAGE_FRAME_CLASS,
  LIST_BROWSE_PAGE_FRAME_MOBILE_CLASS,
} from "@/lib/ui/list-table-patterns";
import { useLockShellScroll } from "@/lib/ui/use-lock-shell-scroll";
import { cn } from "@/lib/utils";

type Props = {
  children: React.ReactNode;
  className?: string;
  /** Standard: Shell-Scroll sperren. In eingebetteten Hubs aus, damit die Seite scrollt. */
  lockShellScroll?: boolean;
};

/** Browse-Listen: Viewport-Layout, Scroll nur in der Tabelle (via `ListBrowseTableSlot`). */
export function ListBrowsePageFrame({
  children,
  className,
  lockShellScroll = true,
}: Props) {
  const frameRef = React.useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  useLockShellScroll(lockShellScroll, frameRef);

  return (
    <div
      ref={frameRef}
      data-browse-page-frame
      className={cn(
        isMobile ? LIST_BROWSE_PAGE_FRAME_MOBILE_CLASS : LIST_BROWSE_PAGE_FRAME_CLASS,
        className,
      )}
    >
      {children}
    </div>
  );
}
