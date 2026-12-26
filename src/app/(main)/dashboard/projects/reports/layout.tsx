import { createClient } from "@/lib/database/server";
import { requireProjectsRead } from "@/lib/permissions/requirePermission";
import { ProjectsReportsSectionTree } from "./ProjectsReportsSectionTree";

export default async function ProjectsReportsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");

  return <ProjectsReportsSectionTree>{children}</ProjectsReportsSectionTree>;
}
