/** Spaltenbreiten Finance-Audit (Resize, localStorage). */
export const FINANCE_AUDIT_COL_WIDTHS = {
  date: 148,
  type: 108,
  action: 108,
  source: 88,
  entityId: 100,
  details: 96,
} as const;

export type FinanceAuditColumnId = keyof typeof FINANCE_AUDIT_COL_WIDTHS;

export const FINANCE_AUDIT_COL_MIN_WIDTHS = {
  date: 120,
  type: 88,
  action: 88,
  source: 72,
  entityId: 88,
  details: 72,
} as const;

export const FINANCE_AUDIT_BROWSE_STORAGE_KEY = "easy-erp:finance-audit-browse-v1";

/** Server lädt maximal diese Anzahl Einträge (kein Anwenden-Button in der Toolbar). */
export const FINANCE_AUDIT_FETCH_LIMIT = 500;
