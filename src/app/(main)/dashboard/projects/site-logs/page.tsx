import { redirect } from "next/navigation";
import { requireSiteLogRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import {
  PROJECT_BROWSE_SELECT,
  loadProjectBrowseContext,
  type ProjectBrowseRow,
} from "../_lib/load-project-browse-data";
import { SiteLogsOverviewClient } from "./SiteLogsOverviewClient";
import type { SiteLogOverviewRow } from "./site-logs-overview-types";

export const dynamic = "force-dynamic";

export default async function SiteLogsOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{
    filter?: string;
    sort?: string;
    order?: string;
    quality?: string;
    plan?: string;
    last_to?: string;
    entries_min?: string;
    filter_project_name?: string;
    project?: string;
  }>;
}) {
  const sp = (await searchParams) ?? {};
  const filter = sp.filter ?? "active";
  const sort = sp.sort ?? "name";
  const order = sp.order ?? "asc";
  const quality = sp.quality ?? "";
  const plan = sp.plan ?? "";
  const lastTo = sp.last_to ?? "";
  const entriesMin = sp.entries_min ?? "";
  const filterProjectName = sp.filter_project_name ?? "";

  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  await requireSiteLogRead(supabase, "/dashboard?error=forbidden");
  if (!tenantId || !user) redirect("/auth/login");

  const [{ data: overviewRows, error: overviewError }, { data: projects }] = await Promise.all([
    supabase.rpc("site_log_project_overview", { p_tenant_id: tenantId }),
    supabase
      .from("projects")
      .select(PROJECT_BROWSE_SELECT)
      .eq("tenant_id", tenantId)
      .order("name"),
  ]);

  if (overviewError) {
    throw new Error(overviewError.message);
  }

  const projectList = (projects ?? []) as ProjectBrowseRow[];
  const browse = await loadProjectBrowseContext(supabase, tenantId, user.id, projectList);

  return (
    <SiteLogsOverviewClient
      rows={(overviewRows ?? []) as SiteLogOverviewRow[]}
      projectViewById={browse.projectViewById}
      canSiteLogWrite={browse.canSiteLogWrite}
      canSiteLogManagePlan={browse.canSiteLogManagePlan}
      filter={filter}
      sort={sort}
      order={order}
      qualityParam={quality}
      planParam={plan}
      lastToParam={lastTo}
      entriesMinParam={entriesMin}
      filterProjectNameParam={filterProjectName}
      openProjectIdParam={sp.project ?? ""}
    />
  );
}
