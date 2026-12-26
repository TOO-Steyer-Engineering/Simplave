import { cache } from "react";
import { redirect } from "next/navigation";
import { loadEntityDocumentMenuCapabilities } from "@/lib/documents/load-entity-document-menu-capabilities.server";
import { requireProjectsRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import {
  PROJECT_BROWSE_SELECT,
  type ProjectBrowseRow,
} from "./load-project-browse-data";
import { loadProjectsWorkspaceListCollapsed } from "./load-projects-workspace-prefs.server";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";

export type ProjectsWorkspaceListData = {
  projects: ProjectBrowseRow[];
  favoriteIds: string[];
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  listCollapsed: boolean;
};

export const loadProjectsWorkspaceList = cache(async (): Promise<ProjectsWorkspaceListData> => {
  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  if (!tenantId) redirect("/auth/login");

  const [{ data: projects }, { data: favorites }, documentMenuCapabilities, listCollapsed] =
    await Promise.all([
      supabase
        .from("projects")
        .select(PROJECT_BROWSE_SELECT)
        .eq("tenant_id", tenantId)
        .order("name", { ascending: true, nullsFirst: false }),
      supabase
        .from("project_favorites")
        .select("project_id")
        .eq("user_id", user.id)
        .eq("tenant_id", tenantId),
      loadEntityDocumentMenuCapabilities(supabase),
      loadProjectsWorkspaceListCollapsed(supabase, user.id, tenantId),
    ]);

  return {
    projects: (projects ?? []) as ProjectBrowseRow[],
    favoriteIds: (favorites ?? []).map((row) => row.project_id as string),
    documentMenuCapabilities,
    listCollapsed,
  };
});
