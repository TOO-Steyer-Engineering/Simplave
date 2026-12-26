import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  ensureCrmPipelineStages,
  getDefaultLeadStageId,
  loadCrmLeads,
  loadCrmOwnerOptions,
  loadCrmPipelineStages,
} from "@/lib/crm/crm-server";
import { crmLeadToFormInitial } from "@/lib/crm/crm-utils";
import { hasAnyPermission, requireCrmRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { LeadsListClient } from "./leads/LeadsListClient";

export async function CrmLeadsPanel() {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId, user } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireCrmRead(supabase);
  await ensureCrmPipelineStages(supabase, tenantId);

  const [leads, stages, ownerOptions, defaultStageId] = await Promise.all([
    loadCrmLeads(supabase),
    loadCrmPipelineStages(supabase),
    loadCrmOwnerOptions(supabase, tenantId),
    getDefaultLeadStageId(supabase),
  ]);

  const canWrite = await hasAnyPermission(supabase, ["crm.write", "crm.manage"]);
  const leadViewById = Object.fromEntries(leads.map((l) => [l.id, crmLeadToFormInitial(l)]));
  const resolvedDefaultStageId = defaultStageId ?? stages[0]?.id ?? "";

  return (
    <Suspense fallback={null}>
      <LeadsListClient
        leads={leads}
        leadViewById={leadViewById}
        stages={stages}
        ownerOptions={ownerOptions}
        canWrite={canWrite}
        defaultStageId={resolvedDefaultStageId}
        defaultOwnerUserId={user.id}
      />
    </Suspense>
  );
}
