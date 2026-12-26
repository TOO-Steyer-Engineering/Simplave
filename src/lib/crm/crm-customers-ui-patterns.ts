/** Spaltenbreiten CRM-Kunden-Liste. */
export const CRM_CUSTOMERS_COL_WIDTHS = {
  id: 96,
  name: 220,
  leads: 88,
  opportunities: 108,
  offers: 88,
  status: 120,
} as const;

export type CrmCustomersColumnId = keyof typeof CRM_CUSTOMERS_COL_WIDTHS;

export const CRM_CUSTOMERS_COL_MIN_WIDTHS = {
  id: 72,
  name: 120,
  leads: 72,
  opportunities: 88,
  offers: 72,
  status: 100,
} as const;

export const CRM_CUSTOMERS_BROWSE_STORAGE_KEY = "easy-erp:crm-customers-browse-v1";

export const CRM_CUSTOMER_STATUS_VALUES = ["active", "inactive", "blocked"] as const;
