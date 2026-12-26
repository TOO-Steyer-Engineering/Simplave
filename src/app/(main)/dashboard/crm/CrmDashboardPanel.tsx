import { redirect } from "next/navigation";
import { loadCrmDashboardData } from "@/lib/crm/load-crm-dashboard-data.server";
import { requireCrmRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { CrmDashboardClient } from "./CrmDashboardClient";

export async function CrmDashboardPanel() {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireCrmRead(supabase);

  const data = await loadCrmDashboardData(supabase, tenantId);
  return <CrmDashboardClient data={data} />;
}
