/** Spaltenbreiten AP-Verbindlichkeiten (Resize, localStorage). */
export const AP_BROWSE_COL_WIDTHS = {
  vendor: 180,
  invoiceNumber: 148,
  project: 148,
  dueDate: 108,
  remaining: 120,
  status: 108,
  action: 88,
} as const;

export type AccountsPayableBrowseColumnId = keyof typeof AP_BROWSE_COL_WIDTHS;

export const AP_BROWSE_COL_MIN_WIDTHS = {
  vendor: 120,
  invoiceNumber: 100,
  project: 96,
  dueDate: 88,
  remaining: 96,
  status: 88,
  action: 72,
} as const;

export const AP_BROWSE_STORAGE_KEY = "easy-erp:accounts-payable-browse-v1";
