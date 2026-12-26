import { redirect } from "next/navigation";
import {
  ensureCrmPipelineStages,
  getDefaultLeadStageId,
  loadCrmLeads,
  loadCrmOwnerOptions,
  loadCrmPipelineStages,
} from "@/lib/crm/crm-server";
import { hasAnyPermission, requireCrmRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { PipelineBoardClient } from "./pipeline/PipelineBoardClient";

export async function CrmPipelinePanel() {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId, user } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireCrmRead(supabase);
  await ensureCrmPipelineStages(supabase, tenantId);

  const [stages, leads, ownerOptions, defaultStageId] = await Promise.all([
    loadCrmPipelineStages(supabase),
    loadCrmLeads(supabase),
    loadCrmOwnerOptions(supabase, tenantId),
    getDefaultLeadStageId(supabase),
  ]);

  const canWrite = await hasAnyPermission(supabase, ["crm.write", "crm.manage"]);

  return (
    <PipelineBoardClient
      stages={stages}
      leads={leads}
      canWrite={canWrite}
      ownerOptions={ownerOptions}
      defaultStageId={defaultStageId ?? stages[0]?.id ?? ""}
      defaultOwnerUserId={user.id}
    />
  );
}
