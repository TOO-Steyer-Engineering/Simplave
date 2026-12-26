"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/database/browser";
import type { BuildArniSidebarProjectRef } from "@/lib/nav/build-arni-sidebar-sections";
import {
  formatArniSidebarProjectLabel,
} from "@/lib/nav/load-arni-sidebar-projects";
import { parseOpenProjectIdFromPath } from "@/lib/nav/parse-open-project-id-from-path";
import { patchArniSidebarCurrentProject } from "@/lib/nav/patch-arni-sidebar-current-project";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

type ProjectRow = {
  id: string;
  code: string | null;
  name: string;
  description?: string | null;
};

function toSidebarProjectRef(row: ProjectRow): BuildArniSidebarProjectRef {
  return {
    id: row.id,
    label: formatArniSidebarProjectLabel(row),
    code: row.code,
    description: row.description ?? null,
  };
}

/**
 * Sidebar openProject folgt der aktuellen Projekt-URL (nicht nur project_recent_views vom Layout-Render).
 */
export function useArniSidebarSectionsWithCurrentProject(
  sections: SidebarSection[],
  pathname: string,
): SidebarSection[] {
  const urlProjectId = parseOpenProjectIdFromPath(pathname);
  const [currentProject, setCurrentProject] = useState<BuildArniSidebarProjectRef | null>(null);

  useEffect(() => {
    if (!urlProjectId) {
      setCurrentProject(null);
      return;
    }

    let cancelled = false;
    const supabase = createClient();

    void (async () => {
      try {
        const { data } = await supabase
          .from("projects")
          .select("id, code, name, description")
          .eq("id", urlProjectId)
          .maybeSingle();
        if (cancelled) return;
        setCurrentProject(data ? toSidebarProjectRef(data as ProjectRow) : null);
      } catch {
        if (!cancelled) setCurrentProject(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [urlProjectId]);

  return useMemo(
    () => patchArniSidebarCurrentProject(sections, pathname, currentProject),
    [sections, pathname, currentProject],
  );
}
