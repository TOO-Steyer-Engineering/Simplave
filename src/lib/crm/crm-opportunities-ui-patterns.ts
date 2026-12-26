/** Spaltenbreiten CRM-Opportunities-Liste. */
export const CRM_OPPORTUNITIES_COL_WIDTHS = {
  name: 220,
  lead: 160,
  stage: 148,
  value: 132,
  probability: 108,
  status: 120,
} as const;

export type CrmOpportunitiesColumnId = keyof typeof CRM_OPPORTUNITIES_COL_WIDTHS;

export const CRM_OPPORTUNITIES_COL_MIN_WIDTHS = {
  name: 120,
  lead: 96,
  stage: 100,
  value: 96,
  probability: 88,
  status: 100,
} as const;

export const CRM_OPPORTUNITIES_BROWSE_STORAGE_KEY = "easy-erp:crm-opportunities-browse-v1";
