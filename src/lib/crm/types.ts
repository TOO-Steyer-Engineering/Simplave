export type CrmLeadSource =
  | "phone"
  | "email"
  | "website"
  | "fair"
  | "referral"
  | "linkedin"
  | "existing_customer";

export type CrmLeadPriority = "low" | "normal" | "high";

export type CrmLeadStatus = "open" | "won" | "lost";

export type CrmScoreBand = "cold" | "interesting" | "hot" | "high_close";

export type CrmActivityType =
  | "call"
  | "email"
  | "meeting"
  | "video"
  | "note"
  | "file"
  | "reminder"
  | "followup";

export type CrmPipelineStage = {
  id: string;
  stage_key: string;
  label: string;
  sort_order: number;
  is_won: boolean;
  is_lost: boolean;
  default_probability: number;
};

export type CrmLeadRow = {
  id: string;
  company: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  industry: string | null;
  location: string | null;
  owner_user_id: string | null;
  source: CrmLeadSource;
  priority: CrmLeadPriority;
  stage_id: string;
  stage_label?: string | null;
  score: number;
  score_band: CrmScoreBand;
  status: CrmLeadStatus;
  customer_id: string | null;
  notes: string | null;
  inquiry_date: string | null;
  created_at: string;
  updated_at: string;
};

export type CrmLeadFormInitial = {
  id?: string;
  company: string;
  contact_name: string;
  email: string;
  phone: string;
  industry: string;
  location: string;
  owner_user_id: string;
  source: CrmLeadSource;
  priority: CrmLeadPriority;
  stage_id: string;
  notes: string;
  inquiry_date: string;
};

export type CrmLeadActivity = {
  id: string;
  lead_id: string;
  activity_type: CrmActivityType;
  title: string | null;
  body: string | null;
  due_at: string | null;
  done_at: string | null;
  created_by: string;
  created_at: string;
};

export type CrmScoreEvent = {
  id: string;
  lead_id: string;
  action_key: string;
  points: number;
  note: string | null;
  created_at: string;
};

export type CrmOpportunityRow = {
  id: string;
  lead_id: string | null;
  customer_id: string | null;
  stage_id: string;
  stage_label?: string | null;
  name: string;
  value_minor: number;
  probability: number;
  expected_close: string | null;
  project_lead_user_id: string | null;
  owner_user_id: string | null;
  risk_notes: string | null;
  status: CrmLeadStatus;
  offer_id: string | null;
  order_id: string | null;
  project_id: string | null;
  created_at: string;
  updated_at: string;
  lead_company?: string | null;
  customer_name?: string | null;
};

export type CrmOpportunityFormInitial = {
  id?: string;
  lead_id: string;
  customer_id: string;
  stage_id: string;
  name: string;
  value_minor: string;
  probability: string;
  expected_close: string;
  project_lead_user_id: string;
  owner_user_id: string;
  risk_notes: string;
};

export type CrmCompetitor = {
  id: string;
  opportunity_id: string;
  name: string;
  notes: string | null;
};

export type CrmOwnerOption = {
  user_id: string;
  label: string;
};
