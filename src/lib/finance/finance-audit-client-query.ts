import type { FinanceAuditRow } from "@/lib/finance/finance-audit-types";

export const FINANCE_AUDIT_DEFAULT_SORT = "date";
export const FINANCE_AUDIT_DEFAULT_ORDER = "desc";

export type FinanceAuditQueryState = {
  sort: string;
  order: string;
  entityType: string;
  action: string;
  source: string;
};

export const FINANCE_AUDIT_DEFAULT_QUERY: FinanceAuditQueryState = {
  sort: FINANCE_AUDIT_DEFAULT_SORT,
  order: FINANCE_AUDIT_DEFAULT_ORDER,
  entityType: "",
  action: "",
  source: "",
};

export function financeAuditQueryActive(params: Partial<FinanceAuditQueryState>): boolean {
  const entityType = params.entityType ?? "";
  const action = params.action ?? "";
  const source = params.source ?? "";
  const sort = params.sort ?? FINANCE_AUDIT_DEFAULT_SORT;
  const order = params.order ?? FINANCE_AUDIT_DEFAULT_ORDER;
  return (
    entityType !== "" ||
    action !== "" ||
    source !== "" ||
    sort !== FINANCE_AUDIT_DEFAULT_SORT ||
    order !== FINANCE_AUDIT_DEFAULT_ORDER
  );
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function filterFinanceAuditRows(
  rows: FinanceAuditRow[],
  options: {
    query?: string;
    entityType?: string;
    action?: string;
    source?: string;
    entityTypeLabels?: Record<string, string>;
    actionLabels?: Record<string, string>;
    sourceLabels?: Record<string, string>;
  },
): FinanceAuditRow[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const entityTypeFilter = options.entityType?.trim() ?? "";
  const actionFilter = options.action?.trim() ?? "";
  const sourceFilter = options.source?.trim() ?? "";

  return rows.filter((row) => {
    if (entityTypeFilter && row.entityType !== entityTypeFilter) return false;
    if (actionFilter && row.action !== actionFilter) return false;
    if (sourceFilter && row.source !== sourceFilter) return false;

    if (!q) return true;

    const typeLabel = options.entityTypeLabels?.[row.entityType] ?? row.entityType;
    const actionLabel = options.actionLabels?.[row.action] ?? row.action;
    const sourceLabel = options.sourceLabels?.[row.source] ?? row.source;

    return (
      row.entityId.toLowerCase().includes(q) ||
      row.entityType.toLowerCase().includes(q) ||
      typeLabel.toLowerCase().includes(q) ||
      row.action.toLowerCase().includes(q) ||
      actionLabel.toLowerCase().includes(q) ||
      row.source.toLowerCase().includes(q) ||
      sourceLabel.toLowerCase().includes(q)
    );
  });
}

export function sortFinanceAuditRows(
  rows: FinanceAuditRow[],
  sort: string,
  order: string,
): FinanceAuditRow[] {
  const desc = order === "desc";
  const sorted = [...rows];

  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "type":
        cmp = compareStrings(a.entityType, b.entityType);
        break;
      case "action":
        cmp = compareStrings(a.action, b.action);
        break;
      case "source":
        cmp = compareStrings(a.source, b.source);
        break;
      case "entityId":
        cmp = compareStrings(a.entityId, b.entityId);
        break;
      case "date":
      default:
        cmp = new Date(a.performedAt).getTime() - new Date(b.performedAt).getTime();
        break;
    }
    return desc ? -cmp : cmp;
  });

  return sorted;
}
