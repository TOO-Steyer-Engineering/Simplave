import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { toCsv } from "@/lib/hr/employeeRegistry";
import { loadProjectMembersBrowseData } from "@/app/(main)/dashboard/projects/members/_lib/load-project-members-browse-data";
import { projectMembersExportTable } from "@/app/(main)/dashboard/projects/members/_lib/project-members-export";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const forbidden = await requireAnyPermissionOr403(supabase, [
    "projects.read",
    "projects.write",
    "projects.manage",
  ]);
  if (forbidden) return forbidden;

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return new Response("Forbidden", { status: 403 });

  const browse = await loadProjectMembersBrowseData(supabase, tenantId);
  const csv = toCsv(projectMembersExportTable(browse.rows), ";");
  return new Response("\ufeff" + csv + "\n", {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="members_export_excel.csv"',
    },
  });
}
