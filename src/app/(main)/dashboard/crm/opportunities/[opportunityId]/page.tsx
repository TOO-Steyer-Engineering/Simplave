import { redirect } from "next/navigation";
import {
  ensureCrmPipelineStages,
  loadCrmOpportunityById,
  loadCrmOwnerOptions,
  loadCrmPipelineStages,
} from "@/lib/crm/crm-server";
import { hasAnyPermission, requireCrmRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import type { CrmCompetitor } from "@/lib/crm/types";
import { OpportunityDetailClient } from "./OpportunityDetailClient";

export default async function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ opportunityId: string }>;
}) {
  const { opportunityId } = await params;
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireCrmRead(supabase);
  await ensureCrmPipelineStages(supabase, tenantId);

  const opportunity = await loadCrmOpportunityById(supabase, opportunityId);
  if (!opportunity) redirect("/dashboard/crm/opportunities?error=not_found");

  const [stages, ownerOptions, competitorsRes] = await Promise.all([
    loadCrmPipelineStages(supabase),
    loadCrmOwnerOptions(supabase, tenantId),
    supabase
      .schema("crm")
      .from("opportunity_competitors")
      .select("id, opportunity_id, name, notes")
      .eq("opportunity_id", opportunityId)
      .order("created_at", { ascending: true }),
  ]);

  const canWrite = await hasAnyPermission(supabase, ["crm.write", "crm.manage"]);

  return (
    <OpportunityDetailClient
      opportunity={opportunity}
      stages={stages}
      ownerOptions={ownerOptions}
      competitors={(competitorsRes.data ?? []) as CrmCompetitor[]}
      canWrite={canWrite}
    />
  );
}
