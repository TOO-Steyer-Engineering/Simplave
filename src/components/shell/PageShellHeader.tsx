"use client";

import type { ReactNode } from "react";
import { ShellHeaderInset } from "@/components/shell/ShellHeaderInset";
import { MOBILE_ICON_ONLY_ACTIONS_CLASS } from "@/lib/ui/mobile-tap";
import { cn } from "@/lib/utils";

type PageShellHeaderProps = {
  /** @deprecated Seitentitel werden nicht mehr gerendert — Sidebar/Tabs benennen die Seite. */
  title?: ReactNode;
  /** Optional trailing actions (filters, buttons) in the same header row */
  trailing?: ReactNode;
  /**
   * Handy (max-sm): Kopfzeile einzeilig halten. Icon-Buttons werden auf reines Icon
   * reduziert. Standard: an. Zum Deaktivieren `compact={false}`.
   */
  compact?: boolean;
};

/** Trailing actions via ShellHeaderInset → sticky MainShell page subheader. Kein Seiten-H1. */
export function PageShellHeader({ trailing, compact = true }: PageShellHeaderProps) {
  const hasTrailing = trailing != null && trailing !== false;
  if (!hasTrailing) return null;

  return (
    <ShellHeaderInset order={0}>
      <div
        className={cn(
          "relative z-[1] flex min-w-0 shrink-0 flex-nowrap items-center gap-2 overflow-visible",
        )}
      >
        <div
          className={cn(
            "flex min-w-0 shrink-0 flex-nowrap items-center gap-2 overflow-visible",
            compact ? "max-sm:justify-end sm:ml-auto sm:justify-end" : "ml-auto justify-end",
            compact && MOBILE_ICON_ONLY_ACTIONS_CLASS,
          )}
        >
          {trailing}
        </div>
      </div>
    </ShellHeaderInset>
  );
}
