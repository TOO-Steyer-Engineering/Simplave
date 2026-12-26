import { redirect } from "next/navigation";
import { requireProjectsRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { ProjectsFavoritesClient } from "./ProjectsFavoritesClient";
import {
  PROJECT_BROWSE_SELECT,
  loadProjectBrowseContext,
  type ProjectBrowseRow,
} from "../_lib/load-project-browse-data";

function unwrapJoinedProject(
  row: { projects: ProjectBrowseRow | ProjectBrowseRow[] | null },
): ProjectBrowseRow | null {
  const project = row.projects;
  if (!project) return null;
  return Array.isArray(project) ? project[0] ?? null : project;
}

export default async function ProjectsFavoritesPage() {
  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  if (!tenantId) redirect("/auth/login");

  const { data: favRows } = await supabase
    .from("project_favorites")
    .select(`project_id, projects(${PROJECT_BROWSE_SELECT})`)
    .eq("user_id", user.id)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  const projects = (favRows ?? [])
    .map((row) => unwrapJoinedProject(row as { projects: ProjectBrowseRow | ProjectBrowseRow[] | null }))
    .filter((p): p is ProjectBrowseRow => p != null);

  const browse = await loadProjectBrowseContext(supabase, tenantId, user.id, projects);

  return (
    <ProjectsFavoritesClient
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
