"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { CRM_ACTIVITY_SCORE_MAP, CRM_SCORE_ACTIONS } from "@/lib/crm/lead-scoring";
import {
  ensureCrmPipelineStages,
  getDefaultLeadStageId,
  loadCrmLeadById,
  loadCrmOpportunityById,
} from "@/lib/crm/crm-server";
import type { CrmActivityType, CrmLeadSource } from "@/lib/crm/types";
import { notifyCrmLeadAssigned } from "@/lib/notifications/notify-crm-lead-assigned";
import { convertLeadToCustomerRedirectHref } from "@/lib/crm/convert-lead-to-customer-redirect";
import { hasAnyPermission, requireCrmWrite } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { resolveInvoiceLegalEntityAssignment } from "@/lib/company/legal-entity-assignment";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function resolveCrmActionTenantId(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<string | null> {
  const { data, error } = await supabase.rpc("current_tenant_id");
  if (!error && typeof data === "string" && data.trim()) return data.trim();
  return resolveEffectiveTenantId();
}

function normalizeOwnerUserId(raw: string | null | undefined, fallback: string): string {
  const trimmed = raw?.trim();
  if (trimmed && UUID_RE.test(trimmed)) return trimmed;
  return fallback;
}

async function requireCrmContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(Routes.auth.login);
  await requireCrmWrite(supabase);
  const tenantId = await resolveCrmActionTenantId(supabase);
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await ensureCrmPipelineStages(supabase, tenantId);
  return { supabase, user, tenantId };
}

function crmInsertError(error: { message?: string; code?: string; details?: string } | null): never {
  const detail = [error?.message, error?.details].filter(Boolean).join(" — ");
  throw new Error(detail ? `CREATE_FAILED:${detail}` : "CREATE_FAILED");
}

export async function createLeadFromDialog(input: {
  company: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  industry?: string | null;
  location?: string | null;
  owner_user_id?: string | null;
  source?: CrmLeadSource;
  priority?: string;
  stage_id?: string | null;
  notes?: string | null;
  inquiry_date?: string | null;
}): Promise<{ id: string }> {
  const { supabase, user, tenantId } = await requireCrmContext();

  const company = input.company.trim();
  if (!company) throw new Error("COMPANY_REQUIRED");

  let stageId = input.stage_id?.trim() ?? "";
  if (!stageId) {
    stageId = (await getDefaultLeadStageId(supabase)) ?? "";
  }
  if (!stageId) throw new Error("NO_STAGE");

  const { data: stageRow } = await supabase
    .schema("crm")
    .from("pipeline_stages")
    .select("id")
    .eq("id", stageId)
    .maybeSingle();
  if (!stageRow) throw new Error("NO_STAGE");

  const source = input.source ?? "website";
  const inquiryDate = input.inquiry_date?.trim() || null;
  const ownerUserId = normalizeOwnerUserId(input.owner_user_id, user.id);

  const { data, error } = await supabase
    .schema("crm")
    .from("leads")
    .insert({
      company,
      contact_name: input.contact_name?.trim() || null,
      email: input.email?.trim() || null,
      phone: input.phone?.trim() || null,
      industry: input.industry?.trim() || null,
      location: input.location?.trim() || null,
      owner_user_id: ownerUserId,
      source,
      priority: input.priority ?? "normal",
      stage_id: stageId,
      notes: input.notes?.trim() || null,
      inquiry_date: inquiryDate,
      created_by: user.id,
    })
    .select("id, tenant_id")
    .single();

  if (error || !data) crmInsertError(error);

  const leadTenantId = (data.tenant_id as string) || tenantId;

  const initialScoreKey =
    source === "website" ? "website_inquiry" : source === "phone" ? "phone_contact" : null;
  if (initialScoreKey && CRM_SCORE_ACTIONS[initialScoreKey]) {
    await supabase.schema("crm").from("lead_score_events").insert({
      tenant_id: leadTenantId,
      lead_id: data.id,
      action_key: initialScoreKey,
      points: CRM_SCORE_ACTIONS[initialScoreKey],
      created_by: user.id,
    });
  }

  await notifyCrmLeadAssigned({
    tenantId: leadTenantId,
    actorUserId: user.id,
    leadId: data.id as string,
    company,
    nextOwnerUserId: ownerUserId,
  });

  revalidatePath(Routes.crm.leads);
  revalidatePath(Routes.crm.pipeline);
  revalidatePath(Routes.finance.sales);
  return { id: data.id as string };
}

export async function createLead(formData: FormData) {
  try {
    const result = await createLeadFromDialog({
      company: String(formData.get("company") ?? ""),
      contact_name: String(formData.get("contact_name") ?? ""),
      email: String(formData.get("email") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      industry: String(formData.get("industry") ?? ""),
      location: String(formData.get("location") ?? ""),
      owner_user_id: String(formData.get("owner_user_id") ?? ""),
      source: String(formData.get("source") ?? "website") as CrmLeadSource,
      priority: String(formData.get("priority") ?? "normal"),
      stage_id: String(formData.get("stage_id") ?? ""),
      notes: String(formData.get("notes") ?? ""),
      inquiry_date: String(formData.get("inquiry_date") ?? ""),
    });
    redirect(`${Routes.crm.lead(result.id)}?ok=created`);
  } catch {
    redirect(`${Routes.crm.leadsNew}?error=create_failed`);
  }
}

export async function updateLead(formData: FormData) {
  const { supabase, user, tenantId } = await requireCrmContext();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) redirect(`${Routes.crm.leads}?error=missing_id`);

  const company = String(formData.get("company") ?? "").trim();
  if (!company) redirect(`${Routes.crm.lead(id)}?error=company_required`);

  const nextOwnerUserId = String(formData.get("owner_user_id") ?? "").trim() || null;
  const { data: existing } = await supabase
    .schema("crm")
    .from("leads")
    .select("owner_user_id")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabase
    .schema("crm")
    .from("leads")
    .update({
      company,
      contact_name: String(formData.get("contact_name") ?? "").trim() || null,
      email: String(formData.get("email") ?? "").trim() || null,
      phone: String(formData.get("phone") ?? "").trim() || null,
      industry: String(formData.get("industry") ?? "").trim() || null,
      location: String(formData.get("location") ?? "").trim() || null,
      owner_user_id: nextOwnerUserId,
      source: String(formData.get("source") ?? "website"),
      priority: String(formData.get("priority") ?? "normal"),
      stage_id: String(formData.get("stage_id") ?? ""),
      notes: String(formData.get("notes") ?? "").trim() || null,
      inquiry_date: String(formData.get("inquiry_date") ?? "").trim() || null,
    })
    .eq("id", id);

  if (error) redirect(`${Routes.crm.lead(id)}?error=update_failed`);

  await notifyCrmLeadAssigned({
    tenantId,
    actorUserId: user.id,
    leadId: id,
    company,
    previousOwnerUserId: (existing?.owner_user_id as string | null) ?? null,
    nextOwnerUserId,
  });

  revalidatePath(Routes.crm.leads);
  revalidatePath(Routes.crm.pipeline);
  revalidatePath(Routes.finance.sales);
  revalidatePath(Routes.crm.lead(id));
  redirect(`${Routes.crm.lead(id)}?ok=updated`);
}

export async function moveLeadStage(leadId: string, stageId: string) {
  const { supabase } = await requireCrmContext();
  if (!leadId || !stageId) return { ok: false as const, error: "invalid" };

  const { data: stage } = await supabase
    .schema("crm")
    .from("pipeline_stages")
    .select("is_won, is_lost")
    .eq("id", stageId)
    .maybeSingle();

  const status = stage?.is_won ? "won" : stage?.is_lost ? "lost" : "open";

  const { error } = await supabase
    .schema("crm")
    .from("leads")
    .update({ stage_id: stageId, status })
    .eq("id", leadId);

  if (error) return { ok: false as const, error: error.message };

  revalidatePath(Routes.crm.pipeline);
  revalidatePath(Routes.crm.leads);
  revalidatePath(Routes.finance.sales);
  return { ok: true as const };
}

/** Besitzerwechsel per Kontextmenü. Vollformular-Update über `updateLead` wäre hier zu grob. */
export async function setLeadOwner(leadId: string, ownerUserId: string | null) {
  const { supabase, user, tenantId } = await requireCrmContext();
  if (!leadId) return { ok: false as const, error: "invalid" };

  const { data: existing } = await supabase
    .schema("crm")
    .from("leads")
    .select("owner_user_id, company")
    .eq("id", leadId)
    .maybeSingle();

  const { error } = await supabase
    .schema("crm")
    .from("leads")
    .update({ owner_user_id: ownerUserId })
    .eq("id", leadId);

  if (error) return { ok: false as const, error: error.message };

  await notifyCrmLeadAssigned({
    tenantId,
    actorUserId: user.id,
    leadId,
    company: (existing?.company as string | null) ?? null,
    previousOwnerUserId: (existing?.owner_user_id as string | null) ?? null,
    nextOwnerUserId: ownerUserId,
  });

  revalidatePath(Routes.crm.pipeline);
  revalidatePath(Routes.crm.leads);
  revalidatePath(Routes.finance.sales);
  return { ok: true as const };
}

export async function addLeadActivity(formData: FormData) {
  const { supabase, user, tenantId } = await requireCrmContext();
  const leadId = String(formData.get("lead_id") ?? "").trim();
  const activityType = String(formData.get("activity_type") ?? "note") as CrmActivityType;
  if (!leadId) redirect(`${Routes.crm.leads}?error=missing_lead`);

  const { error } = await supabase.schema("crm").from("lead_activities").insert({
    tenant_id: tenantId,
    lead_id: leadId,
    activity_type: activityType,
    title: String(formData.get("title") ?? "").trim() || null,
    body: String(formData.get("body") ?? "").trim() || null,
    due_at: String(formData.get("due_at") ?? "").trim() || null,
    created_by: user.id,
  });

  if (error) redirect(`${Routes.crm.lead(leadId)}?error=activity_failed`);

  const scoreKey = CRM_ACTIVITY_SCORE_MAP[activityType];
  if (scoreKey && CRM_SCORE_ACTIONS[scoreKey]) {
    await supabase.schema("crm").from("lead_score_events").insert({
      tenant_id: tenantId,
      lead_id: leadId,
      action_key: scoreKey,
      points: CRM_SCORE_ACTIONS[scoreKey],
      created_by: user.id,
    });
  }

  revalidatePath(Routes.crm.lead(leadId));
  redirect(`${Routes.crm.lead(leadId)}?ok=activity_added`);
}

export async function convertLeadToCustomer(leadId: string) {
  const { supabase, tenantId } = await requireCrmContext();
  const lead = await loadCrmLeadById(supabase, leadId);
  if (!lead) redirect(`${Routes.crm.leads}?error=not_found`);

  const canFinanceRead = await hasAnyPermission(supabase, [
    "finance.read",
    "finance.write",
    "finance.manage",
  ]);

  if (lead.customer_id) {
    redirect(
      convertLeadToCustomerRedirectHref({
        leadId,
        customerId: lead.customer_id,
        alreadyLinked: true,
        canFinanceRead,
      }),
    );
  }

  const { data: customer, error } = await supabase
    .schema("finance")
    .from("customers")
    .insert({
      tenant_id: tenantId,
      name: lead.company,
      status: "active",
      email: lead.email,
      phone: lead.phone,
    })
    .select("id")
    .single();

  if (error || !customer) redirect(`${Routes.crm.lead(leadId)}?error=customer_failed`);

  if (lead.contact_name || lead.email || lead.phone) {
    await supabase.schema("finance").from("customer_contacts").insert({
      tenant_id: tenantId,
      customer_id: customer.id,
      name: lead.contact_name || lead.company,
      email: lead.email,
      phone: lead.phone,
      is_primary: true,
    });
  }

  await supabase
    .schema("crm")
    .from("leads")
    .update({ customer_id: customer.id })
    .eq("id", leadId);

  revalidatePath(Routes.crm.lead(leadId));
  revalidatePath(Routes.finance.customers);
  revalidatePath(Routes.finance.partners);
  revalidatePath(Routes.finance.sales);
  redirect(
    convertLeadToCustomerRedirectHref({
      leadId,
      customerId: customer.id,
      alreadyLinked: false,
      canFinanceRead,
    }),
  );
}

export async function convertLeadToOpportunity(leadId: string) {
  const { supabase, user, tenantId } = await requireCrmContext();
  const lead = await loadCrmLeadById(supabase, leadId);
  if (!lead) redirect(`${Routes.crm.leads}?error=not_found`);

  const { data: stage } = await supabase
    .schema("crm")
    .from("pipeline_stages")
    .select("id, default_probability")
    .eq("stage_key", "qualification")
    .maybeSingle();

  const stageId = stage?.id ?? lead.stage_id;

  const { data, error } = await supabase
    .schema("crm")
    .from("opportunities")
    .insert({
      tenant_id: tenantId,
      lead_id: leadId,
      customer_id: lead.customer_id,
      stage_id: stageId,
      name: `${lead.company} – Opportunity`,
      probability: stage?.default_probability ?? 10,
      owner_user_id: lead.owner_user_id ?? user.id,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !data) redirect(`${Routes.crm.lead(leadId)}?error=opportunity_failed`);

  revalidatePath(Routes.crm.opportunities);
  revalidatePath(Routes.crm.lead(leadId));
  redirect(`${Routes.crm.opportunity(data.id)}?ok=created`);
}

export async function createOpportunityFromLead(formData: FormData) {
  const { supabase, user, tenantId } = await requireCrmContext();
  const leadId = String(formData.get("lead_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const stageId = String(formData.get("stage_id") ?? "").trim();
  if (!leadId || !name || !stageId) redirect(`${Routes.crm.leads}?error=invalid`);

  const lead = await loadCrmLeadById(supabase, leadId);
  if (!lead) redirect(`${Routes.crm.leads}?error=not_found`);

  const valueRaw = String(formData.get("value_minor") ?? "0").trim();
  const valueMinor = Math.round(parseFloat(valueRaw.replace(",", ".")) * 100) || 0;

  const { data, error } = await supabase
    .schema("crm")
    .from("opportunities")
    .insert({
      tenant_id: tenantId,
      lead_id: leadId,
      customer_id: lead.customer_id,
      stage_id: stageId,
      name,
      value_minor: valueMinor,
      probability: Number(formData.get("probability") ?? 0) || 0,
      expected_close: String(formData.get("expected_close") ?? "").trim() || null,
      project_lead_user_id: String(formData.get("project_lead_user_id") ?? "").trim() || null,
      owner_user_id: String(formData.get("owner_user_id") ?? "").trim() || user.id,
      risk_notes: String(formData.get("risk_notes") ?? "").trim() || null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !data) redirect(`${Routes.crm.lead(leadId)}?error=opportunity_failed`);

  revalidatePath(Routes.crm.opportunities);
  redirect(`${Routes.crm.opportunity(data.id)}?ok=created`);
}

export async function updateOpportunity(formData: FormData) {
  const { supabase } = await requireCrmContext();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) redirect(`${Routes.crm.opportunities}?error=missing_id`);

  const valueRaw = String(formData.get("value_minor") ?? "0").trim();
  const valueMinor = Math.round(parseFloat(valueRaw.replace(",", ".")) * 100) || 0;

  const { error } = await supabase
    .schema("crm")
    .from("opportunities")
    .update({
      name: String(formData.get("name") ?? "").trim(),
      stage_id: String(formData.get("stage_id") ?? ""),
      value_minor: valueMinor,
      probability: Number(formData.get("probability") ?? 0) || 0,
      expected_close: String(formData.get("expected_close") ?? "").trim() || null,
      project_lead_user_id: String(formData.get("project_lead_user_id") ?? "").trim() || null,
      owner_user_id: String(formData.get("owner_user_id") ?? "").trim() || null,
      risk_notes: String(formData.get("risk_notes") ?? "").trim() || null,
    })
    .eq("id", id);

  if (error) redirect(`${Routes.crm.opportunity(id)}?error=update_failed`);

  revalidatePath(Routes.crm.opportunities);
  revalidatePath(Routes.crm.opportunity(id));
  redirect(`${Routes.crm.opportunity(id)}?ok=updated`);
}

export async function addOpportunityCompetitor(formData: FormData) {
  const { supabase, tenantId } = await requireCrmContext();
  const opportunityId = String(formData.get("opportunity_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!opportunityId || !name) redirect(`${Routes.crm.opportunities}?error=invalid`);

  const { error } = await supabase.schema("crm").from("opportunity_competitors").insert({
    tenant_id: tenantId,
    opportunity_id: opportunityId,
    name,
    notes: String(formData.get("notes") ?? "").trim() || null,
  });

  if (error) redirect(`${Routes.crm.opportunity(opportunityId)}?error=competitor_failed`);

  revalidatePath(Routes.crm.opportunity(opportunityId));
  redirect(`${Routes.crm.opportunity(opportunityId)}?ok=competitor_added`);
}

export async function createOfferFromOpportunity(opportunityId: string) {
  const { supabase, tenantId, user } = await requireCrmContext();
  const opp = await loadCrmOpportunityById(supabase, opportunityId);
  if (!opp) redirect(`${Routes.crm.opportunities}?error=not_found`);

  let customerId = opp.customer_id;
  if (!customerId && opp.lead_id) {
    const lead = await loadCrmLeadById(supabase, opp.lead_id);
    if (lead && !lead.customer_id) {
      const { data: customer } = await supabase
        .schema("finance")
        .from("customers")
        .insert({
          tenant_id: tenantId,
          name: lead.company,
          status: "active",
          email: lead.email,
          phone: lead.phone,
        })
        .select("id")
        .single();
      if (customer) {
        customerId = customer.id as string;
        await supabase.schema("crm").from("leads").update({ customer_id: customerId }).eq("id", lead.id);
        await supabase
          .schema("crm")
          .from("opportunities")
          .update({ customer_id: customerId })
          .eq("id", opportunityId);
      }
    } else if (lead?.customer_id) {
      customerId = lead.customer_id;
    }
  }

  if (!customerId) redirect(`${Routes.crm.opportunity(opportunityId)}?error=no_customer`);

  const offerNumber = `ANG-${Date.now().toString(36).toUpperCase()}`;
  const assignment = await resolveInvoiceLegalEntityAssignment({ tenantId });

  const { data: offer, error } = await supabase
    .schema("finance")
    .from("offers")
    .insert({
      tenant_id: tenantId,
      offer_number: offerNumber,
      customer_id: customerId,
      status: "draft",
      responsible_user_id: user.id,
      legal_entity_id: assignment.legalEntityId,
    })
    .select("id")
    .single();

  if (error || !offer) redirect(`${Routes.crm.opportunity(opportunityId)}?error=offer_failed`);

  await supabase
    .schema("crm")
    .from("opportunities")
    .update({ offer_id: offer.id })
    .eq("id", opportunityId);

  if (opp.lead_id) {
    await supabase.schema("crm").from("lead_score_events").insert({
      tenant_id: tenantId,
      lead_id: opp.lead_id,
      action_key: "offer_request",
      points: CRM_SCORE_ACTIONS.offer_request,
      created_by: user.id,
      note: `Angebot ${offerNumber}`,
    });
  }

  revalidatePath(Routes.crm.opportunity(opportunityId));
  redirect(`${Routes.finance.offers}/${offer.id}?ok=created_from_crm`);
}

export async function convertLeadToCustomerForm(formData: FormData) {
  const leadId = String(formData.get("lead_id") ?? "").trim();
  if (!leadId) redirect(`${Routes.crm.leads}?error=missing_id`);
  await convertLeadToCustomer(leadId);
}

export async function convertLeadToOpportunityForm(formData: FormData) {
  const leadId = String(formData.get("lead_id") ?? "").trim();
  if (!leadId) redirect(`${Routes.crm.leads}?error=missing_id`);
  await convertLeadToOpportunity(leadId);
}

export async function createOfferFromOpportunityForm(formData: FormData) {
  const opportunityId = String(formData.get("opportunity_id") ?? "").trim();
  if (!opportunityId) redirect(`${Routes.crm.opportunities}?error=missing_id`);
  await createOfferFromOpportunity(opportunityId);
}
