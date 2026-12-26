import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { recordProjectOpened } from "../actions";
import { loadProjectsWorkspaceList } from "../_lib/load-projects-workspace-list.server";
import { ProjectsWorkspaceSplit } from "../ProjectsWorkspaceSplit";
import { ProjectDetailHeader } from "./ProjectDetailHeader";
import { ProjectDetailChrome } from "./ProjectDetailChrome";

export default async function ProjectLayout({
  params,
  children,
}: {
  params: Promise<{ projectId: string }>;
  children: ReactNode;
}) {
  const { projectId } = await params;
  const supabase = await createClient();
  const { data: project, error } = await supabase
    .from("projects")
    .select("id, is_active")
    .eq("id", projectId)
    .single();
  if (error || !project) notFound();
  await recordProjectOpened(projectId);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user?.id ?? "")
    .single();
  const tenantId = profile?.tenant_id as string | undefined;
  let isFavorite = false;
  if (user && tenantId) {
    const { data: fav } = await supabase
      .from("project_favorites")
      .select("project_id")
      .eq("user_id", user.id)
      .eq("project_id", projectId)
      .eq("tenant_id", tenantId)
      .single();
    isFavorite = !!fav;
  }
  const workspace = await loadProjectsWorkspaceList();
  return (
    <ProjectsWorkspaceSplit
      projects={workspace.projects}
      favoriteIds={workspace.favoriteIds}
      documentMenuCapabilities={workspace.documentMenuCapabilities}
      selectedId={projectId}
      initialListCollapsed={workspace.listCollapsed}
    >
      <ProjectDetailChrome
        projectId={projectId}
        header={
          <ProjectDetailHeader
            projectId={projectId}
            isActive={project.is_active}
            isFavorite={isFavorite}
          />
        }
      >
        {children}
      </ProjectDetailChrome>
    </ProjectsWorkspaceSplit>
  );
}
