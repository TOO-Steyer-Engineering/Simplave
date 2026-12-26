import { redirect } from "next/navigation";
import {
  convertLeadToCustomerForm,
  convertLeadToOpportunityForm,
} from "@/app/(main)/dashboard/crm/actions";
import { createClient } from "@/lib/database/server";
import {
  ensureCrmPipelineStages,
  loadCrmLeadById,
  loadLeadActivities,
  loadLeadScoreEvents,
} from "@/lib/crm/crm-server";
import { hasAnyPermission, requireCrmRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { getServerTranslator } from "@/i18n/server";
import { LeadDetailClient } from "./LeadDetailClient";
import { leadNoticeMessageKey } from "./lead-notice";

export default async function LeadDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ leadId: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { leadId } = await params;
  const notice = leadNoticeMessageKey(await searchParams);
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireCrmRead(supabase);
  await ensureCrmPipelineStages(supabase, tenantId);
  const { t } = await getServerTranslator(tenantId);

  const lead = await loadCrmLeadById(supabase, leadId);
  if (!lead) redirect("/dashboard/crm/leads?error=not_found");

  const [activities, scoreEvents] = await Promise.all([
    loadLeadActivities(supabase, leadId),
    loadLeadScoreEvents(supabase, leadId),
  ]);

  const canWrite = await hasAnyPermission(supabase, ["crm.write", "crm.manage"]);

  const convertToCustomer = convertLeadToCustomerForm;
  const convertToOpportunity = convertLeadToOpportunityForm;

  return (
    <LeadDetailClient
      lead={lead}
      activities={activities}
      scoreEvents={scoreEvents}
      canWrite={canWrite}
      convertToCustomerAction={convertToCustomer}
      convertToOpportunityAction={convertToOpportunity}
      notice={notice ? { tone: notice.tone, message: t(notice.key) } : null}
    />
  );
}
