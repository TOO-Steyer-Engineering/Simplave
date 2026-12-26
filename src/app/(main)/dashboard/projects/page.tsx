import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireProjectsRead } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { ProjectsHubClient } from "./ProjectsHubClient";
import { loadProjectsHubDashboardKpis } from "@/lib/projects/projects-dashboard-hub-kpis";
import { AiProjectRiskPanel } from "@/components/ai/AiProjectRiskPanel";
import { getAiDraftViews, isAiAssistantAvailable } from "@/lib/ai/ai-ui-data";
import { loadProjectsWorkspaceList } from "./_lib/load-projects-workspace-list.server";
import { PROJECTS_WORKSPACE_DASHBOARD_ID } from "./_lib/projects-workspace-list";
import { ProjectsWorkspaceSplit } from "./ProjectsWorkspaceSplit";

type ProjectItem = { id: string; code: string | null; name: string; is_active: boolean };

export default async function ProjectsRootPage({
  searchParams,
}: {
  searchParams?: Promise<{ view?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) redirect("/auth/login");
  const [activeRes, archivedRes, recentRows, favRows, hubKpis, workspace] = await Promise.all([
    supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("is_active", true),
    supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("is_active", false),
    supabase
      .from("project_recent_views")
      .select("project_id, projects(id, code, name, is_active)")
      .eq("user_id", user.id)
      .eq("tenant_id", tenantId)
      .order("last_viewed_at", { ascending: false })
      .limit(8),
    supabase
      .from("project_favorites")
      .select("project_id, projects(id, code, name, is_active)")
      .eq("user_id", user.id)
      .eq("tenant_id", tenantId)
      .limit(8),
    loadProjectsHubDashboardKpis(supabase, tenantId),
    loadProjectsWorkspaceList(),
  ]);
  const toProjectItem = (r: { projects: unknown }): ProjectItem | null => {
    const p = (r as { projects: ProjectItem | ProjectItem[] | null }).projects;
    const item = Array.isArray(p) ? p[0] ?? null : p;
    return item && typeof item === "object" && item.id ? item : null;
  };
  const recentProjects = (recentRows?.data ?? [])
    .map(toProjectItem)
    .filter((p): p is ProjectItem => p != null);
  const favoriteProjects = (favRows?.data ?? [])
    .map(toProjectItem)
    .filter((p): p is ProjectItem => p != null);
  const activeCount = activeRes?.count ?? 0;
  const archivedCount = archivedRes?.count ?? 0;
  const aiAvailable = await isAiAssistantAvailable(supabase, tenantId);
  const aiDrafts = aiAvailable ? await getAiDraftViews(supabase, tenantId, "project_risk") : [];
  return (
    <ProjectsWorkspaceSplit
      projects={workspace.projects}
      favoriteIds={workspace.favoriteIds}
      documentMenuCapabilities={workspace.documentMenuCapabilities}
      selectedId={PROJECTS_WORKSPACE_DASHBOARD_ID}
      mobileOverview={sp.view === "dashboard"}
      initialListCollapsed={workspace.listCollapsed}
    >
      <div className="h-full min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4">
        <ProjectsHubClient
          activeCount={activeCount ?? 0}
          archivedCount={archivedCount ?? 0}
          recentProjects={recentProjects}
          favoriteProjects={favoriteProjects}
          hubKpis={hubKpis}
        />
        {aiAvailable ? (
          <div className="ui-section p-4">
            <AiProjectRiskPanel drafts={aiDrafts} />
          </div>
        ) : null}
      </div>
    </ProjectsWorkspaceSplit>
  );
}
