import { redirect } from "next/navigation";
import { requireProjectsRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { loadOrgChartContext } from "./_lib/load-org-chart-context";
import { OrgChartClient } from "./OrgChartClient";

export default async function OrgChartPage() {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, roles } = ctx;
  const tenantId = ctx.tenantId;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  await requireProjectsRead(supabase, "/dashboard?error=forbidden");

  const context = await loadOrgChartContext(supabase, tenantId, roles);

  return (
    <OrgChartClient
      departments={context.departments}
      people={context.people}
      projects={context.projects}
      canEdit={context.canEdit}
      canOpenHr={context.canOpenHr}
    />
  );
}
