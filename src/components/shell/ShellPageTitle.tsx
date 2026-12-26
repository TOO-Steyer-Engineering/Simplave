"use client";

import type { ReactNode } from "react";
import { PageShellHeader } from "@/components/shell/PageShellHeader";
import { useShellHubSectionActive } from "@/components/shell/ShellHubSectionContext";

type ShellPageTitleProps = {
  /** @deprecated Seitentitel werden nicht mehr gerendert — Sidebar/Tabs benennen die Seite. */
  title?: ReactNode;
  /** @deprecated Kontext steht in Sidebar-Hover — wird nicht mehr gerendert. */
  description?: ReactNode;
  trailing?: ReactNode;
  /** @deprecated */
  descriptionClassName?: string;
  /** false = nur Beschreibung im Inhalt (z. B. wenn VerticalTreeNav den Hub-Titel setzt). */
  header?: boolean;
  /** Browse-Tabellen: auf dem Handy Titel ausblenden + Kopfzeile einzeilig halten. */
  compact?: boolean;
};

/** Aktionen via ShellHeaderInset → sticky Page-Subheader. Kein Seiten-H1. */
export function ShellPageTitle({
  trailing,
  header = true,
  compact = true,
}: ShellPageTitleProps) {
  const hubSectionActive = useShellHubSectionActive();
  const hasTrailing = trailing != null && trailing !== false;
  const showHeader = header && !hubSectionActive && hasTrailing;

  return showHeader ? <PageShellHeader trailing={trailing} compact={compact} /> : null;
}
