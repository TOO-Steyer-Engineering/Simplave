/** Spaltenbreiten CRM-Leads-Liste (Resize, kein Spalten-Picker). */
export const CRM_LEADS_COL_WIDTHS = {
  id: 72,
  company: 200,
  contact: 148,
  stage: 148,
  source: 128,
  score: 108,
  status: 120,
} as const;

export type CrmLeadsColumnId = keyof typeof CRM_LEADS_COL_WIDTHS;

export const CRM_LEADS_COL_MIN_WIDTHS = {
  id: 64,
  company: 120,
  contact: 96,
  stage: 100,
  source: 96,
  score: 88,
  status: 100,
} as const;

export const CRM_LEADS_BROWSE_STORAGE_KEY = "easy-erp:crm-leads-browse-v1";
