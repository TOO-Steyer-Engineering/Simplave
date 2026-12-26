"use client";

import { usePathname } from "next/navigation";
import { ShellHubHeaderBar } from "@/components/navigation/ShellHubHeaderBar";
import { ShellHubLastRouteTracker } from "@/components/navigation/ShellHubLastRouteTracker";
import type { ShellHubMenubarItem } from "@/components/navigation/ShellHubMenubar";
import { ShellHeaderInset } from "@/components/shell/ShellHeaderInset";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import type { ShellHubId } from "@/lib/navigation/shell-hub-definitions";
import { cn } from "@/lib/utils";

export type VerticalTreeItem = ShellHubMenubarItem;

type VerticalTreeNavProps = {
  /** Hub-Schlüssel für `lastOpenRoute` (pro User/Mandant). */
  hubId: ShellHubId;
  /** Einzige Hauptüberschrift für den Bereich (VTG-03) */
  title: string;
  /** Optionale Kontextzeile, nur bei echtem Mehrwert */
  subline?: string;
  /** Tree-Items; alle gleich groß (VTG-05, VTG-07) */
  items: VerticalTreeItem[];
  /** Zusätzliche Routen für lastOpenRoute (Detailseiten o. ä.) */
  memberRoutes?: readonly string[];
};

/**
 * Hub-Navigation: Menubar in MainShellHeader; Subline optional im Seiteninhalt.
 * Implementierungsleitfaden: docs/internal/SHELL_HUB_MENUBAR.md
 */
export function VerticalTreeNav({
  hubId,
  title,
  subline,
  items,
  memberRoutes,
}: VerticalTreeNavProps) {
  const pathname = usePathname();
  const trackedRoutes = memberRoutes ?? items.map(({ href }) => href);

  if (items.length === 0) {
    return (
      <div className="mb-6">
        <ShellPageTitle
          title={title}
          description={subline}
          descriptionClassName="mt-1 text-[var(--shell-text-muted)]"
        />
      </div>
    );
  }

  return (
    <>
      <ShellHubLastRouteTracker hubId={hubId} memberRoutes={trackedRoutes} />
      <ShellHeaderInset order={0}>
        <ShellHubHeaderBar title={title} items={items} pathname={pathname} />
      </ShellHeaderInset>
      {subline ? (
        <div className={cn("mb-6 text-sm text-[var(--shell-text-muted)]")}>{subline}</div>
      ) : null}
    </>
  );
}
