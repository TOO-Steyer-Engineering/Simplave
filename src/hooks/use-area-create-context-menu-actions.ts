"use client";

import { useMemo } from "react";

import { useAreaCreateOptional } from "@/components/shell/AreaCreateContext";
import { useT } from "@/i18n/useT";
import { areaCreateToMenuActions } from "@/lib/ui/area-create-context-menu-actions";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";

/** Kontextmenü-Einträge des bereichsbezogenen Erstellen-Menüs (ohne den globalen Button). */
export function useAreaCreateContextMenuActions(): AppContextMenuAction[] {
  const area = useAreaCreateOptional();
  const t = useT();
  return useMemo(() => {
    if (!area?.actions.length) return [];
    return areaCreateToMenuActions(area.actions, t, area.openAction);
  }, [area, t]);
}
