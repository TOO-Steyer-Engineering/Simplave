import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CrmLeadActivity,
  CrmLeadFormInitial,
  CrmLeadRow,
  CrmOpportunityRow,
  CrmOwnerOption,
  CrmPipelineStage,
  CrmScoreEvent,
} from "@/lib/crm/types";

function relationLabel<T extends { label: string }>(
  value: T | T[] | null | undefined
): string | null {
  if (!value) return null;
  const row = Array.isArray(value) ? value[0] : value;
  return row?.label ?? null;
}

function relationCompany(value: { company: string } | { company: string }[] | null | undefined): string | null {
  if (!value) return null;
  const row = Array.isArray(value) ? value[0] : value;
  return row?.company ?? null;
}

export async function ensureCrmPipelineStages(
  supabase: SupabaseClient,
  tenantId: string
): Promise<void> {
  await supabase.rpc("crm_seed_pipeline_stages_for_tenant", { p_tenant_id: tenantId });
}

export async function loadCrmPipelineStages(
  supabase: SupabaseClient
): Promise<CrmPipelineStage[]> {
  const { data } = await supabase
    .schema("crm")
    .from("pipeline_stages")
    .select("id, stage_key, label, sort_order, is_won, is_lost, default_probability")
    .order("sort_order", { ascending: true });
  return (data ?? []) as CrmPipelineStage[];
}

export async function loadCrmOwnerOptions(
  supabase: SupabaseClient,
  tenantId: string
): Promise<CrmOwnerOption[]> {
  const { data: roles } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId);
  const userIds = [...new Set((roles ?? []).map((r) => r.user_id as string))];
  if (userIds.length === 0) return [];

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, email")
    .in("id", userIds);

  return (profiles ?? []).map((p) => ({
    user_id: p.id as string,
    label: (p.display_name as string | null) || (p.email as string) || p.id,
  }));
}

export async function loadCrmLeads(
  supabase: SupabaseClient
): Promise<CrmLeadRow[]> {
  const { data, error } = await supabase
    .schema("crm")
    .from("leads")
    .select(
      "id, company, contact_name, email, phone, industry, location, owner_user_id, source, priority, stage_id, score, score_band, status, customer_id, notes, inquiry_date, created_at, updated_at, pipeline_stages(label)"
    )
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("[crm] loadCrmLeads failed:", error.message, error.code);
    return [];
  }

  return (data ?? []).map((row) => {
    const stageLabel = relationLabel(row.pipeline_stages as { label: string } | { label: string }[] | null);
    return {
      ...(row as Omit<CrmLeadRow, "stage_label">),
      stage_label: stageLabel,
    };
  });
}

export async function loadCrmLeadById(
  supabase: SupabaseClient,
  leadId: string
): Promise<CrmLeadRow | null> {
  const { data } = await supabase
    .schema("crm")
    .from("leads")
    .select(
      "id, company, contact_name, email, phone, industry, location, owner_user_id, source, priority, stage_id, score, score_band, status, customer_id, notes, inquiry_date, created_at, updated_at, pipeline_stages(label)"
    )
    .eq("id", leadId)
    .maybeSingle();
  if (!data) return null;
  return {
    ...(data as Omit<CrmLeadRow, "stage_label">),
    stage_label: relationLabel(data.pipeline_stages as { label: string } | { label: string }[] | null),
  };
}


export function crmLeadToFormInitial(lead: CrmLeadRow): CrmLeadFormInitial {
  return {
    id: lead.id,
    company: lead.company,
    contact_name: lead.contact_name ?? "",
    email: lead.email ?? "",
    phone: lead.phone ?? "",
    industry: lead.industry ?? "",
    location: lead.location ?? "",
    owner_user_id: lead.owner_user_id ?? "",
    source: lead.source,
    priority: lead.priority,
    stage_id: lead.stage_id,
    notes: lead.notes ?? "",
    inquiry_date: lead.inquiry_date ?? "",
  };
}

export async function loadLeadActivities(
  supabase: SupabaseClient,
  leadId: string
): Promise<CrmLeadActivity[]> {
  const { data } = await supabase
    .schema("crm")
    .from("lead_activities")
    .select("id, lead_id, activity_type, title, body, due_at, done_at, created_by, created_at")
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false });
  return (data ?? []) as CrmLeadActivity[];
}

export async function loadLeadScoreEvents(
  supabase: SupabaseClient,
  leadId: string
): Promise<CrmScoreEvent[]> {
  const { data } = await supabase
    .schema("crm")
    .from("lead_score_events")
    .select("id, lead_id, action_key, points, note, created_at")
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false });
  return (data ?? []) as CrmScoreEvent[];
}

export async function loadCrmOpportunities(
  supabase: SupabaseClient
): Promise<CrmOpportunityRow[]> {
  const { data } = await supabase
    .schema("crm")
    .from("opportunities")
    .select(
      "id, lead_id, customer_id, stage_id, name, value_minor, probability, expected_close, project_lead_user_id, owner_user_id, risk_notes, status, offer_id, order_id, project_id, created_at, updated_at, pipeline_stages(label), leads(company)"
    )
    .order("updated_at", { ascending: false });

  return (data ?? []).map((row) => ({
    ...(row as Omit<CrmOpportunityRow, "stage_label" | "lead_company">),
    stage_label: relationLabel(row.pipeline_stages as { label: string } | { label: string }[] | null),
    lead_company: relationCompany(row.leads as { company: string } | { company: string }[] | null),
  }));
}

export async function loadCrmOpportunityById(
  supabase: SupabaseClient,
  opportunityId: string
): Promise<CrmOpportunityRow | null> {
  const { data } = await supabase
    .schema("crm")
    .from("opportunities")
    .select(
      "id, lead_id, customer_id, stage_id, name, value_minor, probability, expected_close, project_lead_user_id, owner_user_id, risk_notes, status, offer_id, order_id, project_id, created_at, updated_at, pipeline_stages(label), leads(company)"
    )
    .eq("id", opportunityId)
    .maybeSingle();
  if (!data) return null;
  return {
    ...(data as Omit<CrmOpportunityRow, "stage_label" | "lead_company">),
    stage_label: relationLabel(data.pipeline_stages as { label: string } | { label: string }[] | null),
    lead_company: relationCompany(data.leads as { company: string } | { company: string }[] | null),
  };
}

export async function getDefaultLeadStageId(
  supabase: SupabaseClient
): Promise<string | null> {
  const { data } = await supabase
    .schema("crm")
    .from("pipeline_stages")
    .select("id")
    .eq("stage_key", "lead")
    .maybeSingle();
  return (data?.id as string) ?? null;
}
