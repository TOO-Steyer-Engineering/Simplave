"use client";

import { useMemo, useState } from "react";

import { useT } from "@/i18n/useT";
import { flattenNavLinks, searchModules, visibleModuleAreas } from "@/lib/nav/module-areas";
import { moduleSubpageLinks } from "@/lib/nav/module-subpages";
import { readRecentPaths, resolveRecentDestinations } from "@/lib/nav/recent-destinations";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

/** Gemeinsamer Zustand des Modul-Menüs auf Rechner und Telefon: Bereiche, Suche, Zuletzt. */
export function useModuleMenu(sections: readonly SidebarSection[] | undefined, open: boolean) {
  const t = useT();
  const [query, setQuery] = useState("");
  const areas = useMemo(() => visibleModuleAreas(sections), [sections]);
  // Navigation des Nutzers plus Reiter der Modul-Hubs (Rechnungen, Angebote, Lohnexport …).
  const navLinks = useMemo(
    () => [...(sections ? flattenNavLinks(sections) : []), ...moduleSubpageLinks(t)],
    [sections, t],
  );
  // Zuletzt bei jedem Öffnen frisch lesen.
  const recent = useMemo(
    () => (open && typeof window !== "undefined" ? resolveRecentDestinations(readRecentPaths(), { areas, navLinks, t }) : []),
    [open, areas, navLinks, t],
  );
  const hits = useMemo(() => searchModules(query, { areas, navLinks, t }), [query, areas, navLinks, t]);
  return { t, areas, recent, query, setQuery, hits };
}
