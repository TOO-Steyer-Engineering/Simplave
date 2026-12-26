"use client";

import type { ReactNode } from "react";
import { PageShellHeader } from "@/components/shell/PageShellHeader";

/**
 * Einheitlicher Seitenkopf unter dem Sidebar-Tree (PG-03).
 * Titel in MainShellHeader; Navigation über den Vertical Tree.
 * Beschreibungen nur in Sidebar-Hover — nicht im Seiteninhalt.
 */
export function TreePageHeader({
  title,
  /** @deprecated Kontext steht in Sidebar-Hover */
  description: _description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return <PageShellHeader title={title} trailing={actions} />;
}
