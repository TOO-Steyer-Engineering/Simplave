import { redirect } from "next/navigation";
import { requireProjectsRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import {
  PROJECT_BROWSE_SELECT,
  loadProjectBrowseContext,
  type ProjectBrowseRow,
} from "../../_lib/load-project-browse-data";
import {
  ProjectStatusReportClient,
} from "./ProjectStatusReportClient";
import type { ProjectStatusReportRow } from "./project-status-report-types";

export const dynamic = "force-dynamic";

export default async function ProjectStatusReportPage({
  searchParams,
}: {
  searchParams: Promise<{
    filter?: string;
    sort?: string;
    order?: string;
    status?: string;
    code?: string;
    filter_name?: string;
    date_to?: string;
    last_status?: string;
  }>;
}) {
  const sp = (await searchParams) ?? {};
  const filter = sp.filter ?? "active";
  const sort = sp.sort ?? "name";
  const order = sp.order === "desc" ? "desc" : "asc";
  const status = sp.status ?? "";
  const code = sp.code ?? "";
  const filterName = sp.filter_name ?? "";
  const dateTo = sp.date_to ?? "";
  const lastStatus = sp.last_status ?? "";

  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  if (!tenantId) redirect("/auth/login");
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");

  let query = supabase
    .from("projects")
    .select(PROJECT_BROWSE_SELECT)
    .eq("tenant_id", tenantId)
    .order("name", { ascending: true, nullsFirst: false });
  if (filter === "active") query = query.eq("is_active", true);
  else if (filter === "archived") query = query.eq("is_active", false);
  if (dateTo) query = query.lte("end_date", dateTo);

  const { data: projects, error } = await query;

  const projectList = (projects ?? []) as ProjectBrowseRow[];
  const browse = await loadProjectBrowseContext(supabase, tenantId, user.id, projectList);

  const rows: ProjectStatusReportRow[] = [];
  for (const p of projectList) {
    const { data: upd } = await supabase
      .from("project_status_updates")
      .select("reported_at, status, note")
      .eq("project_id", p.id)
      .order("reported_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    rows.push({
      project_id: p.id,
      project_name: p.name,
      project_code: p.code ?? null,
      project_status: p.status ?? null,
      last_reported_at: upd?.reported_at ?? null,
      last_status: upd?.status ?? null,
      last_note: upd?.note ?? null,
    });
  }

  return (
    <ProjectStatusReportClient
      rows={rows}
      projectViewById={browse.projectViewById}
      canWrite={browse.canWrite}
      tenantId={tenantId}
      customers={browse.customers}
      offersForEdit={browse.offersForEdit}
      ordersForEdit={browse.ordersForEdit}
      canLinkFinance={browse.canLinkFinance}
      filter={filter}
      sort={sort}
      order={order}
      statusParam={status}
      codeParam={code}
      filterNameParam={filterName}
      dateToParam={dateTo}
      lastStatusParam={lastStatus}
      filterError={error?.message}
    />
  );
}
