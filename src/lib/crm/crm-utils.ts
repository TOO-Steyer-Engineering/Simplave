import type { CrmLeadFormInitial, CrmLeadRow } from "@/lib/crm/types";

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
