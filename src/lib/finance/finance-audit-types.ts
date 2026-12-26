export const FINANCE_AUDIT_ENTITY_TYPES = [
  "finance.customers",
  "finance.vendors",
  "finance.offers",
  "finance.orders",
  "finance.invoices",
] as const;

export type FinanceAuditEntityType = (typeof FINANCE_AUDIT_ENTITY_TYPES)[number];

export const FINANCE_AUDIT_ACTION_VALUES = ["INSERT", "UPDATE", "DELETE", "STATUS_CHANGE"] as const;

export type FinanceAuditAction = (typeof FINANCE_AUDIT_ACTION_VALUES)[number];

export const FINANCE_AUDIT_SOURCE_VALUES = ["ui", "api", "system"] as const;

export type FinanceAuditSource = (typeof FINANCE_AUDIT_SOURCE_VALUES)[number];

export type FinanceAuditRow = {
  id: string;
  entityType: FinanceAuditEntityType | string;
  entityId: string;
  action: FinanceAuditAction | string;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  source: FinanceAuditSource | string;
  performedAt: string;
};
