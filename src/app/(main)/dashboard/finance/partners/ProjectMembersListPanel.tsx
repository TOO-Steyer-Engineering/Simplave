import { redirect } from "next/navigation";
import { loadProjectBrowseContext } from "@/app/(main)/dashboard/projects/_lib/load-project-browse-data";
import { loadProjectMembersBrowseData } from "@/app/(main)/dashboard/projects/members/_lib/load-project-members-browse-data";
import { parseProjectMembersBrowseQuery } from "@/app/(main)/dashboard/projects/members/_lib/project-members-client-query";
import { ProjectsMembersClient } from "@/app/(main)/dashboard/projects/members/ProjectsMembersClient";
import {
  parsePartnersMembersHubParams,
} from "@/lib/finance/partners-members-hub-url";
import { PARTNERS_HUB_PATH } from "@/lib/finance/partners-hub-selection";
import { loadMemberDetailPayload } from "@/lib/projects/load-member-detail.server";
import { requireProjectsRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";

export async function ProjectMembersListPanel({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    ok?: string;
    error?: string;
    project?: string;
    role?: string;
    filter_employee?: string;
    filter_note?: string;
    sort?: string;
    order?: string;
    employeeId?: string;
    /** Legacy membership selection — resolved to employeeId. */
    memberId?: string;
    detailTab?: string;
  }>;
}) {
  const sp = await searchParams;
  const browseQuery = parseProjectMembersBrowseQuery(sp ?? {});
  const hubParams = parsePartnersMembersHubParams(sp ?? {});
  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  if (!tenantId) redirect("/auth/login");

  const browse = await loadProjectMembersBrowseData(supabase, tenantId);
  const projectIds = [...new Set(browse.rows.map((row) => row.projectId))];
  const projectList = browse.projects
    .filter((project) => projectIds.includes(project.id))
    .map((project) => ({
      id: project.id,
      code: project.code,
      name: project.name,
      is_active: project.isActive,
      status: null,
      updated_at: "",
      description: null,
      start_date: null,
      end_date: null,
      actual_start_date: null,
      actual_end_date: null,
      budget_hours: null,
      is_billable: false,
      customer_name: null,
      legal_entity_id: null,
      finance_customer_id: null,
      photo_url: null,
    }));

  const { projectViewById } = await loadProjectBrowseContext(
    supabase,
    tenantId,
    user.id,
    projectList,
  );

  const legacyMemberId = (sp.memberId ?? "").trim();
  if (legacyMemberId && !hubParams.employeeId) {
    const legacyRow =
      browse.rows.find((row) => row.id === legacyMemberId) ??
      (await loadMemberDetailPayload(supabase, tenantId, legacyMemberId));
    if (legacyRow) {
      const next = new URLSearchParams();
      next.set("tab", "members");
      next.set("employeeId", legacyRow.employeeId);
      if (hubParams.detailTab !== "core") next.set("detailTab", hubParams.detailTab);
      if (browseQuery.project) next.set("project", browseQuery.project);
      if (browseQuery.role) next.set("role", browseQuery.role);
      if (browseQuery.filter_employee) {
        next.set("filter_employee", browseQuery.filter_employee);
      }
      if (browseQuery.filter_note) next.set("filter_note", browseQuery.filter_note);
      if (browseQuery.sort !== "employee") next.set("sort", browseQuery.sort);
      if (browseQuery.order !== "asc") next.set("order", browseQuery.order);
      redirect(`${PARTNERS_HUB_PATH}?${next.toString()}`);
    }
  }

  return (
    <ProjectsMembersClient
      rows={browse.rows}
      projects={browse.projects}
      employees={browse.employees}
      vendors={browse.vendors}
      projectViewById={projectViewById}
      canManage={browse.canManage}
      browseQuery={browseQuery}
      hubParams={hubParams}
    />
  );
}
