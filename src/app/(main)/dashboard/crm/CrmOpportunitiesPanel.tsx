import { redirect } from "next/navigation";
import {
  ensureCrmPipelineStages,
  loadCrmOpportunities,
  loadCrmPipelineStages,
} from "@/lib/crm/crm-server";
import { requireCrmRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { OpportunitiesListClient } from "./opportunities/OpportunitiesListClient";

export async function CrmOpportunitiesPanel() {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireCrmRead(supabase);
  await ensureCrmPipelineStages(supabase, tenantId);

  const [opportunities, stages] = await Promise.all([
    loadCrmOpportunities(supabase),
    loadCrmPipelineStages(supabase),
  ]);

  return <OpportunitiesListClient opportunities={opportunities} stages={stages} />;
}
