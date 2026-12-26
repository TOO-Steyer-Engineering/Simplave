/** Domain Query-Keys — immer mit tenantId. Persist nur Allowlist-Segmente. */

export const projectsKeys = {
  all: (tenantId: string) => ["projects", tenantId] as const,
  list: (tenantId: string, params: Record<string, string> = {}) =>
    [...projectsKeys.all(tenantId), "list", params] as const,
  recent: (tenantId: string) => [...projectsKeys.all(tenantId), "recent"] as const,
  favorites: (tenantId: string) => [...projectsKeys.all(tenantId), "favorites"] as const,
  members: (tenantId: string, params: Record<string, string> = {}) =>
    [...projectsKeys.all(tenantId), "members", params] as const,
  detail: (tenantId: string, projectId: string) =>
    [...projectsKeys.all(tenantId), "detail", projectId] as const,
};

export const tasksKeys = {
  all: (tenantId: string) => ["tasks", tenantId] as const,
  list: (
    tenantId: string,
    scope?: { linkedEntityType?: string; linkedEntityId?: string; collectionId?: string } | null,
  ) => [...tasksKeys.all(tenantId), "list", scope ?? null] as const,
  assignees: (tenantId: string) => [...tasksKeys.all(tenantId), "assignees"] as const,
  linkOptions: (tenantId: string) => [...tasksKeys.all(tenantId), "linkOptions"] as const,
};

export const notesKeys = {
  all: (tenantId: string) => ["notes", tenantId] as const,
  folders: (tenantId: string) => [...notesKeys.all(tenantId), "folders"] as const,
  /** Listen-Metadaten ohne Editor-Bodies — Bodies bleiben Session-only über "note". */
  list: (tenantId: string) => [...notesKeys.all(tenantId), "list"] as const,
  note: (tenantId: string, noteId: string) =>
    [...notesKeys.all(tenantId), "note", noteId] as const,
  attachments: (tenantId: string) => [...notesKeys.all(tenantId), "attachments"] as const,
};

export const collectionsKeys = {
  all: (tenantId: string) => ["collections", tenantId] as const,
  list: (tenantId: string) => [...collectionsKeys.all(tenantId), "list"] as const,
  favorites: (tenantId: string) => [...collectionsKeys.all(tenantId), "favorites"] as const,
  detail: (tenantId: string, collectionId: string) =>
    [...collectionsKeys.all(tenantId), "detail", collectionId] as const,
};

export const financeKeys = {
  all: (tenantId: string) => ["finance", tenantId] as const,
  invoices: (tenantId: string) => [...financeKeys.all(tenantId), "invoices"] as const,
  customers: (tenantId: string) => [...financeKeys.all(tenantId), "customers"] as const,
  vendors: (tenantId: string) => [...financeKeys.all(tenantId), "vendors"] as const,
  contacts: (tenantId: string) => [...financeKeys.all(tenantId), "contacts"] as const,
  payments: (tenantId: string, params: Record<string, string> = {}) =>
    [...financeKeys.all(tenantId), "payments", params] as const,
  openItems: (tenantId: string, params: Record<string, string> = {}) =>
    [...financeKeys.all(tenantId), "open-items", params] as const,
  orders: (tenantId: string) => [...financeKeys.all(tenantId), "orders"] as const,
  offers: (tenantId: string) => [...financeKeys.all(tenantId), "offers"] as const,
  creditNotes: (tenantId: string) => [...financeKeys.all(tenantId), "credit-notes"] as const,
  deliveryNotes: (tenantId: string) => [...financeKeys.all(tenantId), "delivery-notes"] as const,
  expenseReceipts: (tenantId: string) =>
    [...financeKeys.all(tenantId), "expense-receipts"] as const,
  receipts: (tenantId: string) => [...financeKeys.all(tenantId), "receipts"] as const,
  dunning: (tenantId: string) => [...financeKeys.all(tenantId), "dunning"] as const,
  proforma: (tenantId: string) => [...financeKeys.all(tenantId), "proforma"] as const,
  paymentConfirmations: (tenantId: string) =>
    [...financeKeys.all(tenantId), "payment-confirmations"] as const,
};

export const hrKeys = {
  all: (tenantId: string) => ["hr", tenantId] as const,
  employees: (tenantId: string, params: Record<string, string> = {}) =>
    [...hrKeys.all(tenantId), "employees", params] as const,
  documents: (tenantId: string, params: Record<string, string> = {}) =>
    [...hrKeys.all(tenantId), "documents", params] as const,
  contractTypes: (tenantId: string) => [...hrKeys.all(tenantId), "contract-types"] as const,
  timetracking: (tenantId: string, params: Record<string, string> = {}) =>
    [...hrKeys.all(tenantId), "timetracking", params] as const,
};
