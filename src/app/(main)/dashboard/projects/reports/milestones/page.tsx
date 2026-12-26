import { redirect } from "next/navigation";
import { requireProjectsRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import {
  PROJECT_BROWSE_SELECT,
  loadProjectBrowseContext,
  type ProjectBrowseRow,
} from "../../_lib/load-project-browse-data";
import {
  ProjectMilestonesReportClient,
} from "./ProjectMilestonesReportClient";
import type { ProjectMilestonesReportRow } from "./project-milestones-report-filters";
import { parseProjectMilestonesSort } from "./project-milestones-report-filters";

export const dynamic = "force-dynamic";

function unwrapProject(
  projects: { name?: string; code?: string | null } | { name?: string; code?: string | null }[] | null,
): { name: string; code: string | null } {
  if (!projects) return { name: "—", code: null };
  const p = Array.isArray(projects) ? projects[0] : projects;
  return { name: p?.name ?? "—", code: p?.code ?? null };
}

export default async function ProjectMilestonesReportPage({
  searchParams,
}: {
  searchParams: Promise<{
    overdue?: string;
    sort?: string;
    order?: string;
    code?: string;
    milestone?: string;
  }>;
}) {
  const sp = (await searchParams) ?? {};
  const overdue = sp.overdue ?? "";
  const { field: sortField, order: sortOrder } = parseProjectMilestonesSort(sp.sort, sp.order);
  const code = sp.code ?? "";
  const milestone = sp.milestone ?? "";

  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  if (!tenantId) redirect("/auth/login");
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  const today = new Date().toISOString().slice(0, 10);

  let query = supabase
    .from("project_milestones")
    .select("id, title, due_date, completed_at, project_id, projects!inner(name, code)")
    .eq("tenant_id", tenantId)
    .is("completed_at", null);

  if (overdue === "yes") {
    query = query.not("due_date", "is", null).lt("due_date", today);
  } else if (overdue === "no") {
    query = query.or(`due_date.is.null,due_date.gte.${today}`);
  }
  if (code.trim()) {
    query = query.ilike("projects.code", `%${code.trim()}%`);
  }
  if (milestone.trim()) {
    query = query.ilike("title", `%${milestone.trim()}%`);
  }

  query = query.order("due_date", { ascending: sortOrder === "asc", nullsFirst: false });

  const { data: milestones, error } = await query;

  const rows: ProjectMilestonesReportRow[] = (milestones ?? []).map((m) => {
    const due = m.due_date ?? null;
    const overdueRow = due ? due < today : false;
    const proj = unwrapProject(
      m.projects as { name?: string; code?: string | null } | { name?: string; code?: string | null }[] | null,
    );
    return {
      id: m.id as string,
      project_id: m.project_id as string,
      project_name: proj.name,
      project_code: proj.code,
      title: m.title as string,
      due_date: due,
      overdue: overdueRow,
    };
  });

  const projectIds = [...new Set(rows.map((r) => r.project_id))];
  let projectList: ProjectBrowseRow[] = [];
  if (projectIds.length > 0) {
    const { data: projects } = await supabase
      .from("projects")
      .select(PROJECT_BROWSE_SELECT)
      .eq("tenant_id", tenantId)
      .in("id", projectIds);
    projectList = (projects ?? []) as ProjectBrowseRow[];
  }

  const browse = await loadProjectBrowseContext(supabase, tenantId, user.id, projectList);

  return (
    <ProjectMilestonesReportClient
      rows={rows}
      projectViewById={browse.projectViewById}
      canWrite={browse.canWrite}
      tenantId={tenantId}
      customers={browse.customers}
      offersForEdit={browse.offersForEdit}
      ordersForEdit={browse.ordersForEdit}
      canLinkFinance={browse.canLinkFinance}
      overdueParam={overdue}
      sortField={sortField}
      sortOrder={sortOrder}
      codeParam={code}
      milestoneParam={milestone}
      filterError={error?.message}
    />
  );
}
