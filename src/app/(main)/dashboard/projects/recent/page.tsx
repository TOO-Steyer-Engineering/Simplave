import { redirect } from "next/navigation";
import { requireProjectsRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { ProjectsRecentClient } from "./ProjectsRecentClient";
import {
  PROJECT_BROWSE_SELECT,
  loadProjectBrowseContext,
  type ProjectBrowseRow,
} from "../_lib/load-project-browse-data";

type RecentProjectRow = ProjectBrowseRow & { last_viewed_at: string };

function unwrapRecentRow(
  row: {
    last_viewed_at: string;
    projects: ProjectBrowseRow | ProjectBrowseRow[] | null;
  },
): RecentProjectRow | null {
  const project = row.projects;
  if (!project) return null;
  const base = Array.isArray(project) ? project[0] ?? null : project;
  if (!base || !row.last_viewed_at) return null;
  return { ...base, last_viewed_at: row.last_viewed_at };
}

export default async function ProjectsRecentPage() {
  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  if (!tenantId) redirect("/auth/login");

  const { data: recentRows } = await supabase
    .from("project_recent_views")
    .select(`project_id, last_viewed_at, projects(${PROJECT_BROWSE_SELECT})`)
    .eq("user_id", user.id)
    .eq("tenant_id", tenantId)
    .order("last_viewed_at", { ascending: false });

  const projects = (recentRows ?? [])
    .map((row) =>
      unwrapRecentRow(
        row as {
          last_viewed_at: string;
          projects: ProjectBrowseRow | ProjectBrowseRow[] | null;
        },
      ),
    )
    .filter((p): p is RecentProjectRow => p != null);

  const browse = await loadProjectBrowseContext(supabase, tenantId, user.id, projects);

  return (
    <ProjectsRecentClient
      projects={projects}
      projectViewById={browse.projectViewById}
      favoriteIds={browse.favoriteIds}
      canWrite={browse.canWrite}
      tenantId={tenantId}
      offersForEdit={browse.offersForEdit}
      ordersForEdit={browse.ordersForEdit}
      canLinkFinance={browse.canLinkFinance}
      documentMenuCapabilities={browse.documentMenuCapabilities}
      financeCreateOptions={browse.financeCreateOptions}
    />
  );
}
